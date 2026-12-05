-- Mahara (مهارة) — fix 2 and fix 3, the data side.
--
-- Fix 3 (real posting date): a posting date is only stored when the source itself stated
-- one. jobs.posted_at becomes nullable, and aggregator_publish stops filling it with
-- now(). The time we ingested a row is not the time it was posted, so it is never written
-- there. A job with an unknown date keeps null, and the app shows تاريخ الإضافة for it.
--
-- Fix 2 (skills with a basis): every skill now says how it was obtained. "explicit" means
-- the posting names it, "inferred" means the posting implies it. The quote the model used
-- is stored next to the skill, so anyone can check it against the posting text.
--
-- Nothing is dropped, renamed or retyped. Both columns are additive and nullable.

alter table public.jobs alter column posted_at drop not null;

alter table public.aggregated_jobs
  add column if not exists posted_at_source text,                              -- which feed field the date came from
  add column if not exists skills_explicit text[] not null default '{}',       -- named in the posting
  add column if not exists skills_inferred text[] not null default '{}',       -- implied by the posting
  add column if not exists skills_evidence  jsonb,                             -- [{skill,basis,quote}]
  add column if not exists ai_error text;                                      -- why the model call failed on this row, null when it did not

alter table public.jobs
  add column if not exists skills_explicit text[] not null default '{}',
  add column if not exists skills_inferred text[] not null default '{}';

-- Rows ingested before this migration got their skills from the same model pass, which
-- already refused anything that was not in the text. They are explicit by that definition.
update public.aggregated_jobs
   set skills_explicit = skills
 where coalesce(array_length(skills_explicit, 1), 0) = 0
   and coalesce(array_length(skills, 1), 0) > 0;

update public.jobs
   set skills_explicit = skills
 where coalesce(array_length(skills_explicit, 1), 0) = 0
   and coalesce(array_length(skills, 1), 0) > 0
   and aggregated_job_id is not null;

-- Publish one verified aggregated job into the normal jobs table.
-- Same as before, with three changes: posted_at is carried exactly as given (null stays
-- null), and the two skills lists are carried with it.
create or replace function public.aggregator_publish(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  cid uuid;
  jid uuid;
  t   jsonb;
  d   jsonb;
  sk  text[];
  ske text[];
  ski text[];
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
  select coalesce(array_agg(x), '{}') into ske
    from jsonb_array_elements_text(coalesce(p->'skills_explicit', '[]'::jsonb)) x;
  select coalesce(array_agg(x), '{}') into ski
    from jsonb_array_elements_text(coalesce(p->'skills_inferred', '[]'::jsonb)) x;

  insert into public.jobs (
    company_id, title, description, city, mode, type, min_years,
    salary_min, salary_max, skills, skills_explicit, skills_inferred, status, posted_at, is_sample,
    source_name, source_url, source_kind, external_id, apply_url, is_remote, remote_scope, aggregated_job_id
  ) values (
    cid, t, d,
    coalesce(nullif(p->>'city',''), 'Remote'),
    case when coalesce(p->>'work_mode','onsite') in ('remote','onsite','hybrid') then p->>'work_mode' else 'onsite' end,
    case when coalesce(p->>'job_type','full') in ('full','part','contract','intern') then p->>'job_type' else 'full' end,
    greatest(0, least(60, coalesce((p->>'experience_min_years')::int, 0))),
    greatest(0, coalesce((p->>'salary_min')::int, 0)),
    greatest(0, coalesce((p->>'salary_max')::int, 0)),
    sk, ske, ski, 'open', nullif(p->>'posted_at', '')::timestamptz, false,
    p->>'source_label', p->>'source_url', p->>'source_kind', p->>'external_id', p->>'apply_url',
    coalesce((p->>'is_remote')::boolean, false), p->>'remote_scope', (p->>'aggregated_job_id')::uuid
  )
  returning id into jid;

  return jid;
end $$;

revoke all on function public.aggregator_publish(jsonb) from anon, authenticated;
grant execute on function public.aggregator_publish(jsonb) to service_role;
grant select, insert, update on public.aggregated_jobs to service_role;
grant select, insert, update on public.jobs to service_role;

-- Two objects the production project has but no migration created, added here so a fresh
-- environment (like staging) can run the aggregator at all.
alter table public.aggregated_jobs add column if not exists posted_at timestamptz;

create table if not exists public.job_aggregator_secret (
  id text primary key,
  token text not null,
  created_at timestamptz not null default now()
);
alter table public.job_aggregator_secret enable row level security;
revoke all on public.job_aggregator_secret from anon, authenticated;
grant select on public.job_aggregator_secret to service_role;
