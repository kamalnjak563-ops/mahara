-- Mahara (مهارة) — AI job aggregator, additive schema.
-- New tables only. Nothing here changes an existing table or column.
-- Safe to re-run: every object uses IF NOT EXISTS / CREATE OR REPLACE, policies are dropped and recreated.

-- ---------------------------------------------------------------- sources
create table if not exists public.job_sources (
  id            text primary key,
  label         text not null,
  kind          text not null check (kind in ('remote_api', 'ats', 'partner_api')),
  terms_url     text,
  attribution   text not null,
  enabled       boolean not null default true,
  -- runtime knobs per source: board tokens, daily caps, keywords, locale
  config        jsonb not null default '{}'::jsonb,
  last_run_at   timestamptz,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------- ingest runs
create table if not exists public.job_ingest_runs (
  id            uuid primary key default gen_random_uuid(),
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  status        text not null default 'running' check (status in ('running', 'ok', 'error')),
  trigger       text not null default 'cron' check (trigger in ('cron', 'manual')),
  fetched       integer not null default 0,
  inserted      integer not null default 0,
  duplicates    integer not null default 0,
  needs_review  integer not null default 0,
  expired       integer not null default 0,
  failed_sources integer not null default 0,
  per_source    jsonb not null default '{}'::jsonb,
  error         text
);

-- ---------------------------------------------------------------- the ledger
-- One row per job we have seen from an external source. This is the provenance and
-- lifecycle record: what we collected, where it came from, whether it is still open.
create table if not exists public.aggregated_jobs (
  id                uuid primary key default gen_random_uuid(),
  source_id         text not null references public.job_sources(id) on delete cascade,
  external_id       text not null,
  fingerprint       text not null unique,          -- source_id + ':' + external_id
  sim_key           text,                          -- normalised title|company|city for cross-source dupes
  source_url        text not null,                 -- the page we credit (source listing / employer posting)
  apply_url         text,                          -- where the applicant is actually sent
  title             text not null,
  company           text not null,
  city              text,
  governorate       text,
  country           text not null default 'EG',
  is_remote         boolean not null default false,
  remote_scope      text,                          -- e.g. 'open to Egypt (remote)'
  job_type          text,
  work_mode         text,
  salary_min        numeric,
  salary_max        numeric,
  currency          text,
  salary_period     text,
  experience_min_years integer,
  experience_level  text,
  field             text,                          -- classified domain
  skills            text[] not null default '{}',
  description       text,
  raw               jsonb,
  status            text not null default 'review' check (status in ('published', 'review', 'expired', 'duplicate', 'rejected')),
  status_reason     text,
  confidence        numeric,
  job_id            uuid references public.jobs(id) on delete set null,
  first_seen_at     timestamptz not null default now(),
  last_seen_at      timestamptz not null default now(),
  last_checked_at   timestamptz,
  check_result      text,                          -- listed_in_board | ok | unverified | http_404 | http_410 | redirect_home | closed_notice
  missing_runs      integer not null default 0,    -- consecutive runs the source feed no longer listed it
  published_at      timestamptz
);

create index if not exists aggregated_jobs_status_idx on public.aggregated_jobs (status, first_seen_at desc);
create index if not exists aggregated_jobs_source_idx on public.aggregated_jobs (source_id, last_seen_at desc);
create index if not exists aggregated_jobs_sim_idx on public.aggregated_jobs (sim_key);

-- ---------------------------------------------------------------- seed the sources
insert into public.job_sources (id, label, kind, terms_url, attribution, enabled, config) values
  ('himalayas', 'Himalayas', 'remote_api', 'https://himalayas.app/api',
   'Himalayas (himalayas.app) — linked back to the original listing',
   true,
   '{"country":"EG","daily_new_cap":40,"prefer_employment":["Full Time"]}'::jsonb),
  ('ats_greenhouse', 'Greenhouse job boards', 'ats', 'https://docs.greenhouse.io/job-board.html',
   'the employer''s own careers page', true, '{"boards":["tamara","jumia"]}'::jsonb),
  ('ats_lever', 'Lever job boards', 'ats', 'https://github.com/lever/postings-api',
   'the employer''s own careers page', true, '{"boards":["soum"]}'::jsonb),
  ('ats_ashby', 'Ashby job boards', 'ats', 'https://developers.ashbyhq.com/docs/public-job-posting-api',
   'the employer''s own careers page', true, '{"boards":["thndr"]}'::jsonb),
  ('ats_workable', 'Workable job boards', 'ats', 'https://help.workable.com/hc/en-us/articles/115012771647',
   'the employer''s own careers page', true, '{"boards":["tamatem"]}'::jsonb),
  ('ats_smartrecruiters', 'SmartRecruiters job boards', 'ats', 'https://developers.smartrecruiters.com/',
   'the employer''s own careers page', true, '{"boards":["homzmart","deliveryhero"]}'::jsonb),
  ('jooble', 'Jooble Egypt', 'partner_api', 'https://jooble.org/api/about',
   'Jooble (eg.jooble.org)', false, '{"locale":"Egypt","queries":["وظائف","jobs"]}'::jsonb),
  ('careerjet', 'Careerjet Egypt', 'partner_api', 'https://www.careerjet.com.eg/partners/api',
   'Careerjet (careerjet.com.eg)', false, '{"locale":"en_EG","keywords":[""]}'::jsonb),
  ('reliefweb', 'ReliefWeb (UN/NGO)', 'partner_api', 'https://apidoc.reliefweb.int/',
   'ReliefWeb (reliefweb.int)', false, '{"country":"Egypt"}'::jsonb)
on conflict (id) do nothing;

-- ---------------------------------------------------------------- RLS
alter table public.job_sources      enable row level security;
alter table public.job_ingest_runs  enable row level security;
alter table public.aggregated_jobs  enable row level security;

-- Public may read published aggregated jobs (the jobs page and the source credits are public).
drop policy if exists aggregated_jobs_public_read on public.aggregated_jobs;
create policy aggregated_jobs_public_read on public.aggregated_jobs
  for select using (status = 'published');

-- Admins read and write everything.
drop policy if exists aggregated_jobs_admin_all on public.aggregated_jobs;
create policy aggregated_jobs_admin_all on public.aggregated_jobs
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists job_sources_admin_all on public.job_sources;
create policy job_sources_admin_all on public.job_sources
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists job_ingest_runs_admin_all on public.job_ingest_runs;
create policy job_ingest_runs_admin_all on public.job_ingest_runs
  for all using (public.is_admin()) with check (public.is_admin());

-- Source list is harmless to expose to admins only; nothing public reads it directly.
grant select on public.aggregated_jobs to anon, authenticated;
grant all on public.aggregated_jobs, public.job_sources, public.job_ingest_runs to authenticated, service_role;

-- ---------------------------------------------------------------- daily background run
-- pg_cron + pg_net call the edge function once a day, with nobody clicking anything.
-- The shared token lives in Supabase Vault so it never appears in this file.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.aggregator_daily_call()
returns void
language plpgsql
security definer
as $$
declare
  tok text;
begin
  select decrypted_secret into tok from vault.decrypted_secrets where name = 'aggregator_token' limit 1;
  if tok is null then
    raise notice 'aggregator_token missing from vault; skipping run';
    return;
  end if;
  perform net.http_post(
    url     := 'https://nwhlxlbcsupynpishlbx.supabase.co/functions/v1/job-aggregator',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || tok),
    body    := '{"trigger":"cron"}'::jsonb,
    timeout_milliseconds := 150000
  );
end;
$$;

select cron.unschedule('mahara-job-aggregator-daily')
where exists (select 1 from cron.job where jobname = 'mahara-job-aggregator-daily');

select cron.schedule('mahara-job-aggregator-daily', '20 2 * * *', $$select public.aggregator_daily_call();$$);
