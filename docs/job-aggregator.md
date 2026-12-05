# Job aggregator (AI Job Aggregator)

Collects jobs for Egypt automatically, structures them, checks them, and publishes the
verified ones onto the normal jobs board with the original source credited.

## The rule that decides everything

Only sources that permit automated collection, and never a login bypass. A source is used
only if it offers an API or a public feed that is meant to be read by other sites. Nothing
here scrapes a board that forbids it, and no scraper-as-an-API service is used, because the
prohibition travels with the data.

## Sources

| Source | Type | Egypt coverage | Terms | State |
| --- | --- | --- | --- | --- |
| Himalayas (`himalayas.app/jobs/api`) | remote API, no key | country filter `EG`: jobs open to applicants in Egypt | free including commercial use; credit Himalayas and link back to the listing; don't resubmit to other aggregators | **on** |
| Employer ATS boards: Greenhouse, Lever, Ashby, Workable, SmartRecruiters | public job-board API, no key | only postings whose location names Egypt | the employer's own published postings, documented for display; we credit the employer and link to their posting | **on** |
| Jooble (`eg.jooble.org`) | partner REST API, key by application | ~2,400+ vacancies across Egypt | partner API for publishers | adapter ready, **off** until the key exists |
| Careerjet (`careerjet.com.eg`) | publisher API, free key | Egypt locale `en_EG` | publisher API for publishers | adapter ready, **off** until the key exists |
| ReliefWeb (`api.reliefweb.int`) | free API, approved appname | UN/NGO jobs in Egypt | free with an approved appname | adapter ready, **off** until the appname exists |

Not used, on purpose: LinkedIn (robots and user agreement prohibit automated access),
Indeed, Wuzzuf, Bayt (no public jobs API; terms forbid automated collection), Tanqeeb (no
API), and RapidAPI/Apify "job APIs" that resell scraped Indeed/LinkedIn data.

## Egypt jobs and remote jobs are two different things

* An **Egypt job** is one whose own location says Egypt or an Egyptian city. Stored with
  `is_remote = false`, city and governorate.
* A **remote job open to Egypt** is one whose source says Egypt may apply: Himalayas'
  country filter, plus a check that the listing's country restrictions are empty
  (worldwide) or include Egypt. Stored with `is_remote = true` and
  `remote_scope = 'open to Egypt (remote)'`.

A remote listing is never shown as an Egypt job, and a job is never marked available in
Egypt just because it is remote.

## What one run does

1. Reads the enabled sources from `job_sources` and calls each adapter.
2. Normalises: Egypt location, city to governorate, job type, work mode, salary (only when
   the source states it, never converted between currencies), experience.
3. Drops anything whose source expiry date has passed.
4. AI pass (Gemini, batched, capped): field, level, years, skills. It reads only the text
   the source gave us, a returned number has to appear in that text, and it never returns
   a salary.
5. Dedupe:
   * same source id (`source_id:external_id` fingerprint) → duplicate;
   * same title + company + city → duplicate;
   * same company with a near-identical title (token overlap ≥ 0.85) → duplicate.
6. Verification, by source type:
   * ATS: the board feed we just read is the employer's live list. In the feed = open.
   * Remote/partner APIs: in the feed = open; a listing past its own expiry date is
     dropped; a published job that drops out of its feed **twice in a row** is closed and
     hidden.
   * HTTP check on the apply link for partner sources: 404, 410, a redirect to the site
     home, or a closed-job notice means expired. A 403, 429, 5xx or timeout means *we
     could not verify*, which is recorded as `unverified` and is not treated as closed.
7. Writes `aggregated_jobs` (the ledger: source, links, status, reason, check result).
8. Publishes the verified ones into `jobs` through `aggregator_publish()`, so they appear
   in the normal list, filters and match scoring. Expired ones are closed on the jobs
   board (`status = 'closed'`), which hides them from the public list.
9. Writes the run row into `job_ingest_runs` with the counts.

## Attribution

Every aggregated job carries, in `jobs` and in `aggregated_jobs`:

* `source_name` — the source or the employer, shown on the card;
* `source_url` — the page we credit;
* `apply_url` — the original posting, where the applicant is sent.

The same credit is appended to the end of the job description, so it is visible even
before the app renders the badge.

## Schedule

`pg_cron` + `pg_net` call the `job-aggregator` function once a day at 02:20 UTC
(`mahara-job-aggregator-daily`), with nobody clicking anything. The token used by the cron
call lives in Supabase Vault as `aggregator_token`, and the function accepts only that
token, the service role key, or a signed-in admin's JWT.

Manual run: the "تشغيل الآن" button on `aggregator.html`, or

```bash
curl -X POST "$SUPABASE_URL/functions/v1/job-aggregator" \
  -H "Authorization: Bearer $AGGREGATOR_TOKEN" -H 'Content-Type: application/json' \
  -d '{"trigger":"manual"}'
```

## Admin dashboard

`aggregator.html` (not linked from the public site, `noindex`): counts overall, by source
and by verification status, the last runs, the review queue (publish / reject / open the
source), and the latest published jobs with their source.

## Enabling Jooble / Careerjet / ReliefWeb

1. Get the credential: Jooble key (form at `jooble.org/api/about`), Careerjet publisher key
   (`careerjet.com.eg/partners/api`), ReliefWeb appname (`apidoc.reliefweb.int`).
2. Set the function secret: `JOOBLE_API_KEY`, `CAREERJET_API_KEY` or `RELIEFWEB_APPNAME`.
3. `update job_sources set enabled = true where id = 'jooble';`

The adapters are already written and stay switched off until both steps are done.

## Adding an employer board

```sql
update job_sources
   set config = jsonb_set(config, '{boards}', (config->'boards') || '"company-slug"')
 where id = 'ats_greenhouse';
```

## Files

```
supabase/migrations/20261205130000_job_aggregator.sql   new tables, seeds, RLS, cron
supabase/migrations/20261205130100_jobs_source_columns.sql  attribution columns on jobs + helpers
supabase/functions/job-aggregator/index.ts             adapters, normalise, dedupe, verify, publish
supabase/functions/job-aggregator/db.mjs               Supabase access (service role)
aggregator.html                                        admin dashboard + review queue
tools/aggregator-local-test.mjs                        runs the real code against the real sources locally
```
