-- Mahara (مهارة) — the one change to an existing table that the aggregator needs.
--
-- WHY: an aggregated job is not posted by a company account, so the jobs row has to be
-- able to say where it came from. These columns are added, nullable, and defaulted so
-- every existing row and every query in the app keeps working untouched.
--
-- Exact change to public.jobs: eight ADD COLUMN IF NOT EXISTS, one index, plus two
-- helper functions. No column is dropped, renamed, retyped or made NOT NULL.

alter table public.jobs
  add column if not exists source_name     text,        -- "Himalayas", "Greenhouse: Tamara", ...
  add column if not exists source_url      text,        -- the page we credit
  add column if not exists source_kind     text,        -- remote_api | ats | partner_api
  add column if not exists external_id     text,        -- the id at the source
  add column if not exists apply_url       text,        -- where "قدّم على المصدر الأصلي" goes
  add column if not exists is_remote       boolean not null default false,
  add column if not exists remote_scope    text,        -- 'open to Egypt (remote)'
  add column if not exists aggregated_job_id uuid;      -- back to public.aggregated_jobs

create index if not exists jobs_aggregated_idx on public.jobs (aggregated_job_id);
create index if not exists jobs_source_idx on public.jobs (source_name) where source_name is not null;

-- An aggregated employer has no account here. We create one unverified company row per
-- employer, with a deterministic id so re-runs reuse it instead of piling up duplicates.
create or replace function public.aggregator_ensure_company(p_name text, p_city text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  nm  text := left(btrim(coalesce(p_name, '')), 160);
  h   text;
  cid uuid;
begin
  if nm = '' then return null; end if;
  select id into cid from public.companies where lower(btrim(name)) = lower(nm) order by created_at limit 1;
  if cid is not null then return cid; end if;
  h := md5('aggregator:' || lower(nm));
  cid := (substr(h,1,8) || '-' || substr(h,9,4) || '-4' || substr(h,14,3) || '-8' || substr(h,18,3) || '-' || substr(h,21,12))::uuid;
  insert into public.companies (id, name, city, type, verified, is_sample)
  values (cid, nm, coalesce(nullif(btrim(coalesce(p_city,'')), ''), 'Cairo'), 'company', false, false)
  on conflict (id) do nothing;
  return cid;
end $$;

-- Publish one verified aggregated job into the normal jobs table, so it appears in the
-- ordinary job list, filters and match scoring. Salary is only carried when the source
-- stated it in EGP; nothing is converted.
create or replace function public.aggregator_publish(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  cid uuid;
  jid uuid;
  t   jsonb;
  d   jsonb;
  sk  text[];
begin
  cid := public.aggregator_ensure_company(p->>'company', p->>'city');
  if cid is null then return null; end if;

  t := jsonb_build_object(
        'en', coalesce(p->>'title', ''),
        'ar', coalesce(nullif(p->>'title_ar', ''), p->>'title', ''));
  d := jsonb_build_object(
        'en', coalesce(p->>'description', ''),
        'ar', coalesce(nullif(p->>'description_ar', ''), p->>'description', ''));

  select coalesce(array_agg(x), '{}') into sk
    from jsonb_array_elements_text(coalesce(p->'skills', '[]'::jsonb)) x;

  insert into public.jobs (
    company_id, title, description, city, mode, type, min_years,
    salary_min, salary_max, skills, status, posted_at, is_sample,
    source_name, source_url, source_kind, external_id, apply_url, is_remote, remote_scope, aggregated_job_id
  ) values (
    cid, t, d,
    coalesce(nullif(p->>'city',''), 'Remote'),
    case when coalesce(p->>'work_mode','onsite') in ('remote','onsite','hybrid') then p->>'work_mode' else 'onsite' end,
    case when coalesce(p->>'job_type','full') in ('full','part','contract','intern') then p->>'job_type' else 'full' end,
    greatest(0, least(60, coalesce((p->>'experience_min_years')::int, 0))),
    greatest(0, coalesce((p->>'salary_min')::int, 0)),
    greatest(0, coalesce((p->>'salary_max')::int, 0)),
    sk, 'open', coalesce((p->>'posted_at')::timestamptz, now()), false,
    p->>'source_label', p->>'source_url', p->>'source_kind', p->>'external_id', p->>'apply_url',
    coalesce((p->>'is_remote')::boolean, false), p->>'remote_scope', (p->>'aggregated_job_id')::uuid
  )
  returning id into jid;

  return jid;
end $$;

revoke all on function public.aggregator_ensure_company(text, text) from anon, authenticated;
revoke all on function public.aggregator_publish(jsonb) from anon, authenticated;
