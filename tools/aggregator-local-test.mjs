// Local test harness: runs the real aggregator code against the real public sources,
// with an in-memory stand-in for Supabase. Prints the numbers the daily run would report.
//
//   node tools/aggregator-local-test.mjs
//
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const fnDir = join(here, '..', 'supabase', 'functions', 'job-aggregator');

// The edge function is plain JS, so Node can load the very same file.
const src = readFileSync(join(fnDir, 'index.ts'), 'utf8');
writeFileSync('/tmp/agg-under-test.mjs', src);
const agg = await import('/tmp/agg-under-test.mjs');

const SOURCES = [
  { id: 'himalayas', label: 'Himalayas', kind: 'remote_api', attribution: 'Himalayas (himalayas.app)', enabled: true, config: { country: 'EG', pages: 3 } },
  { id: 'ats_greenhouse', label: 'Greenhouse job boards', kind: 'ats', attribution: 'the employer\'s own careers page', enabled: true, config: { boards: ['tamara', 'jumia'] } },
  { id: 'ats_lever', label: 'Lever job boards', kind: 'ats', attribution: 'the employer\'s own careers page', enabled: true, config: { boards: ['soum'] } },
  { id: 'ats_ashby', label: 'Ashby job boards', kind: 'ats', attribution: 'the employer\'s own careers page', enabled: true, config: { boards: ['thndr'] } },
  { id: 'ats_workable', label: 'Workable job boards', kind: 'ats', attribution: 'the employer\'s own careers page', enabled: true, config: { boards: ['tamatem'] } },
  { id: 'ats_smartrecruiters', label: 'SmartRecruiters job boards', kind: 'ats', attribution: 'the employer\'s own careers page', enabled: true, config: { boards: ['homzmart', 'deliveryhero'] } },
  { id: 'jooble', label: 'Jooble Egypt', kind: 'partner_api', attribution: 'Jooble', enabled: true, config: { locale: 'Egypt', queries: ['jobs'] } },
  { id: 'careerjet', label: 'Careerjet Egypt', kind: 'partner_api', attribution: 'Careerjet', enabled: true, config: { locale: 'en_EG', keywords: [''] } },
  { id: 'reliefweb', label: 'ReliefWeb', kind: 'partner_api', attribution: 'ReliefWeb', enabled: true, config: { country: 'Egypt' } }
];

function memoryDb() {
  const rows = [];
  const runs = [];
  return {
    rows, runs,
    async listSources() { return SOURCES; },
    async touchSource() {},
    async startRun(trigger) { const id = 'run-' + (runs.length + 1); runs.push({ id, trigger }); return id; },
    async finishRun(id, patch) { const r = runs.find((x) => x.id === id); Object.assign(r, patch); },
    async findExisting(fps) { return rows.filter((r) => fps.includes(r.fingerprint)); },
    async insertAggregated(row) {
      if (rows.some((r) => r.fingerprint === row.fingerprint)) return null;
      const stored = { ...row, id: 'agg-' + (rows.length + 1) };
      rows.push(stored);
      return stored;
    },
    async updateAggregated(id, patch) { Object.assign(rows.find((r) => r.id === id) || {}, patch); },
    async touchAggregated() {},
    async stalePublished() { return []; },
    async closeJob() {},
    async publishReady() { return true; },
    async publishJob(row) { return 'job-' + row.id; }
  };
}

const db = memoryDb();
const env = { NEW_PER_SOURCE_MAX: '80', LINK_CHECK_MAX: '60' };

console.log('--- run 1 (first ever run)');
const run1 = await agg.runPipeline({ fetch: globalThis.fetch, env, db, trigger: 'manual' });
console.log(JSON.stringify({
  fetched: run1.fetched, inserted: run1.inserted, published: run1.published,
  duplicates: run1.duplicates, needs_review: run1.needs_review, expired: run1.expired,
  failed_sources: run1.failed_sources, links_checked: run1.links_checked,
  link_results: run1.link_results, per_source: run1.per_source, warnings: run1.warnings
}, null, 2));

console.log('\n--- run 2 (same sources again: everything should be a duplicate)');
const run2 = await agg.runPipeline({ fetch: globalThis.fetch, env, db, trigger: 'cron' });
console.log(JSON.stringify({
  fetched: run2.fetched, inserted: run2.inserted, duplicates: run2.duplicates,
  published: run2.published, needs_review: run2.needs_review
}, null, 2));

const published = db.rows.filter((r) => r.status === 'published');
const remote = published.filter((r) => r.is_remote);
const egypt = published.filter((r) => !r.is_remote);
console.log('\n--- published split');
console.log(JSON.stringify({
  published_total: published.length,
  egypt_onsite: egypt.length,
  remote_open_to_egypt: remote.length,
  by_source: published.reduce((a, r) => (a[r.source_id] = (a[r.source_id] || 0) + 1, a), {}),
  by_field: published.reduce((a, r) => (a[r.field] = (a[r.field] || 0) + 1, a), {}),
  review_reasons: db.rows.filter((r) => r.status === 'review').reduce((a, r) => (a[r.status_reason] = (a[r.status_reason] || 0) + 1, a), {})
}, null, 2));

console.log('\n--- sample published rows');
for (const r of published.slice(0, 6)) {
  console.log(JSON.stringify({
    title: r.title, company: r.company, city: r.city, gov: r.governorate,
    remote: r.is_remote, scope: r.remote_scope, field: r.field, level: r.experience_level,
    years: r.experience_min_years, salary: r.salary_min != null ? `${r.salary_min}-${r.salary_max} ${r.currency}` : null,
    source: r.source_label, source_url: r.source_url, apply: r.apply_url, confidence: r.confidence
  }));
}

console.log('\n--- sample egypt onsite rows');
for (const r of egypt.slice(0, 6)) {
  console.log(JSON.stringify({ title: r.title, company: r.company, city: r.city, source: r.source_label, apply: r.apply_url }));
}

writeFileSync('/tmp/agg-local-rows.json', JSON.stringify(db.rows, null, 2));
console.log('\nrows written to /tmp/agg-local-rows.json:', db.rows.length);
