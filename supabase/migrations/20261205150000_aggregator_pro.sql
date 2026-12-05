-- Professional pass on the job aggregator: audit trail, content-level duplicate blocking,
-- honest "unknown" job attributes, and tighter read access.
-- Additive only: no existing row is rewritten, no column is dropped.

-- ---------------------------------------------------------------- audit log
create table if not exists public.job_audit_log (
  id                bigserial primary key,
  at                timestamptz not null default now(),
  actor_id          uuid,
  actor_email       text,
  action            text not null check (action in ('publish','reject','recheck','edit','expire','unpublish','reopen')),
  aggregated_job_id uuid,
  job_id            uuid,
  title             text,
  company           text,
  source_id         text,
  note              text,
  details           jsonb
);

create index if not exists job_audit_log_at_idx on public.job_audit_log (at desc);
create index if not exists job_audit_log_agg_idx on public.job_audit_log (aggregated_job_id);

alter table public.job_audit_log enable row level security;
drop policy if exists job_audit_admin_read on public.job_audit_log;
create policy job_audit_admin_read on public.job_audit_log for select using (public.is_admin());

revoke all on public.job_audit_log from anon;
grant select on public.job_audit_log to authenticated;
grant all on public.job_audit_log to service_role;
grant usage, select on sequence public.job_audit_log_id_seq to service_role;

-- ---------------------------------------------------------------- content key
-- Same job from two sources = same title + company after normalisation, whatever the URL.
create or replace function public.aggregator_content_key(p_title text, p_company text)
returns text language sql immutable as $$
  select nullif(trim(both ' ' from regexp_replace(
    lower(coalesce(p_title, '') || ' | ' || coalesce(p_company, '')),
    '[^a-z0-9\u0621-\u064a]+', ' ', 'g')), '');
$$;

alter table public.aggregated_jobs add column if not exists content_key text;
update public.aggregated_jobs
   set content_key = public.aggregator_content_key(title, company)
 where content_key is null;
create index if not exists aggregated_jobs_content_key_idx on public.aggregated_jobs (content_key);

-- Blocked at the database, not only in the function: a second published row with the
-- same content key cannot reach the public jobs table.
create or replace function public.aggregator_block_duplicate()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  mine text;
  other uuid;
begin
  if new.aggregated_job_id is null then return new; end if;
  select content_key into mine from public.aggregated_jobs where id = new.aggregated_job_id;
  if mine is null then return new; end if;
  select a.id into other
    from public.aggregated_jobs a
   where a.content_key = mine
     and a.id <> new.aggregated_job_id
     and a.status = 'published'
     and a.job_id is not null
   limit 1;
  if other is not null then
    raise exception 'duplicate content: the same job is already published as aggregated job %', other
      using errcode = '23505';
  end if;
  return new;
end $$;

drop trigger if exists jobs_block_duplicate on public.jobs;
create trigger jobs_block_duplicate before insert on public.jobs
  for each row when (new.aggregated_job_id is not null)
  execute function public.aggregator_block_duplicate();

-- ---------------------------------------------------------------- honest unknowns
-- The feed often does not say the work mode or job type. Storing NULL keeps "unspecified"
-- distinguishable from a real answer; the public board treats a missing value as blank.
alter table public.jobs alter column mode drop not null;
alter table public.jobs alter column type drop not null;

-- ---------------------------------------------------------------- tighter read access
-- Only the admin panel reads the ledger; the public site reads public.jobs.
revoke select on public.aggregated_jobs from anon;

-- ---------------------------------------------------------------- service role grants
-- The ingest path talks to PostgREST as service_role, so it must keep table privileges
-- even after a hardening pass elsewhere revokes them.
grant select, insert, update, delete on public.jobs to service_role;
grant select, insert, update, delete on public.aggregated_jobs, public.job_sources, public.job_ingest_runs to service_role;
grant select, insert on public.job_audit_log to service_role;
grant usage, select on sequence public.job_audit_log_id_seq to service_role;
grant select on public.job_aggregator_secret to service_role;
