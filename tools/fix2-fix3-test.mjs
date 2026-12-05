// Fix 2 (skills with a basis) and fix 3 (real posting dates) — local tests.
// No network, no database: adapters run against fixture feeds, and the AI pass runs
// against a canned model reply, including one that tries to invent skills.
//
//   node tools/fix2-fix3-test.mjs
//
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const fnDir = join(here, '..', 'supabase', 'functions', 'job-aggregator');
writeFileSync('/tmp/agg-under-test.mjs', readFileSync(join(fnDir, 'index.ts'), 'utf8'));
const agg = await import('/tmp/agg-under-test.mjs?' + Date.now());

let pass = 0;
let fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name}${detail === undefined ? '' : '  -> ' + JSON.stringify(detail)}`); }
}
const eq = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), { got, want });

// ---------------------------------------------------------------- fix 3: feed dates
console.log('\n=== fix 3: feedDate (only a real date survives) ===');
eq('ISO string', agg.feedDate('2026-11-20T10:00:00Z'), '2026-11-20T10:00:00.000Z');
eq('epoch milliseconds', agg.feedDate(1763632800000), new Date(1763632800000).toISOString());
eq('epoch seconds', agg.feedDate(1763632800), new Date(1763632800 * 1000).toISOString());
eq('missing field (null)', agg.feedDate(null), null);
eq('missing field (undefined)', agg.feedDate(undefined), null);
eq('empty string', agg.feedDate(''), null);
eq('1970 placeholder', agg.feedDate('1970-01-01T00:00:00Z'), null);
eq('epoch 0', agg.feedDate(0), null);
eq('future date', agg.feedDate('2099-01-01T00:00:00Z'), null);
eq('garbage', agg.feedDate('not a date'), null);
eq('object', agg.feedDate({ x: 1 }), null);

// A stub fetch that answers by URL, so the real adapters run end to end.
function stub(routes) {
  return async (url) => {
    const hit = Object.keys(routes).find((k) => String(url).includes(k));
    if (!hit) return { ok: false, status: 404, text: async () => 'no route' };
    const body = routes[hit];
    return { ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body };
  };
}
const ctxOf = (routes) => ({ fetch: stub(routes), env: {}, warn: () => {} });
const long = 'We build products for customers in Egypt. '.repeat(4);

console.log('\n=== fix 3: each source maps its own date field ===');
{
  const rows = await agg.ats.fetch(
    { id: 'ats_greenhouse', config: { boards: ['acme'] } },
    ctxOf({
      'boards/acme/jobs': {
        jobs: [
          { id: 1, title: 'Frontend Engineer', company_name: 'Acme', absolute_url: 'https://x/1', content: long,
            location: { name: 'Cairo, Egypt' }, first_published: '2026-11-01T09:00:00Z', updated_at: '2026-11-05T09:00:00Z' },
          { id: 2, title: 'Backend Engineer', company_name: 'Acme', absolute_url: 'https://x/2', content: long,
            location: { name: 'Cairo, Egypt' } }
        ]
      }
    })
  );
  eq('greenhouse: first_published wins', rows[0].posted_at, '2026-11-01T09:00:00.000Z');
  eq('greenhouse: provenance stored', rows[0].posted_at_source, 'greenhouse:first_published');
  eq('greenhouse: no date in feed -> null', rows[1].posted_at, null);
  eq('greenhouse: no date -> no provenance', rows[1].posted_at_source, null);
}
{
  const rows = await agg.ats.fetch(
    { id: 'ats_lever', config: { boards: ['acme'] } },
    ctxOf({ 'postings/acme': [{ id: 'l1', text: 'Designer', hostedUrl: 'https://x/l1', descriptionPlain: long,
      categories: { location: 'Cairo, Egypt', commitment: 'Full-time' }, createdAt: 1763632800000 }] })
  );
  eq('lever: createdAt (epoch ms)', rows[0].posted_at, new Date(1763632800000).toISOString());
}
{
  const rows = await agg.ats.fetch(
    { id: 'ats_ashby', config: { boards: ['acme'] } },
    ctxOf({ 'job-board/acme': { jobs: [
      { id: 'a1', title: 'Analyst', jobUrl: 'https://x/a1', descriptionPlain: long, location: 'Cairo, Egypt', publishedAt: '2026-10-15T12:00:00.000Z' },
      { id: 'a2', title: 'Analyst 2', jobUrl: 'https://x/a2', descriptionPlain: long, location: 'Cairo, Egypt' }
    ] } })
  );
  eq('ashby: publishedAt', rows[0].posted_at, '2026-10-15T12:00:00.000Z');
  eq('ashby: missing -> null', rows[1].posted_at, null);
}
{
  const rows = await agg.ats.fetch(
    { id: 'ats_smartrecruiters', config: { boards: ['acme'] } },
    ctxOf({ 'companies/acme/postings': { content: [
      { id: 's1', name: 'QA', ref: 'https://x/s1', releasedDate: '2026-09-30T08:00:00.000Z',
        location: { city: 'Cairo', country: 'Egypt' },
        jobAd: { sections: { jobDescription: { text: long } } } }
    ] } })
  );
  eq('smartrecruiters: releasedDate', rows[0].posted_at, '2026-09-30T08:00:00.000Z');
}
{
  const rows = await agg.himalayas.fetch(
    { config: { country: 'EG', pages: 1 } },
    ctxOf({ 'jobs/api/search': { jobs: [
      { guid: 'h1', title: 'Remote Dev', companyName: 'Globex', applicationLink: 'https://x/h1', pubDate: '2026-11-18T00:00:00.000Z', description: long },
      { guid: 'h2', title: 'Remote PM', companyName: 'Globex', applicationLink: 'https://x/h2', description: long }
    ] } })
  );
  eq('himalayas: pubDate', rows[0].posted_at, '2026-11-18T00:00:00.000Z');
  eq('himalayas: missing -> null', rows[1].posted_at, null);
}

// ---------------------------------------------------------------- fix 2: skills
console.log('\n=== fix 2: a skill the posting does not support is dropped ===');
const EN = 'Senior Frontend Engineer. You will build and consume REST APIs with the team. ' +
  'Strong React and TypeScript experience required. Five years of experience.';
{
  const v = agg.verifySkillClaims(EN, [
    { name: 'React', basis: 'explicit', quote: 'Strong React' },
    { name: 'Kubernetes', basis: 'explicit', quote: 'Kubernetes' },                    // invented
    { name: 'REST', basis: 'inferred', quote: 'build and consume REST APIs' },          // implied, quoted
    { name: 'GraphQL', basis: 'inferred', quote: 'GraphQL schema design' },             // invented quote
    { name: 'TypeScript', basis: 'explicit', quote: 'TypeScript' },
    { name: 'Go', basis: 'inferred', quote: 'write Go' }                               // invented quote
  ]);
  eq('explicit kept', v.explicit, ['React', 'TypeScript']);
  eq('inferred kept', v.inferred, ['REST']);
  eq('invented skills dropped (count)', v.dropped, 3);
  ok('every kept skill has evidence', v.evidence.length === 3 && v.evidence.every((e) => e.skill && e.basis));
}
{
  const AR = 'مطلوب مطور واجهات أمامية لديه خبرة في React و TypeScript. بناء واجهات متجاوبة مع فريق التصميم.';
  const v = agg.verifySkillClaims(AR, [
    { name: 'React', basis: 'explicit', quote: 'خبرة في React' },
    { name: 'TypeScript', basis: 'explicit', quote: 'TypeScript' },
    { name: 'تصميم واجهات', basis: 'inferred', quote: 'بناء واجهات متجاوبة' },
    { name: 'Figma', basis: 'inferred', quote: 'استخدام Figma' }                       // invented
  ]);
  eq('arabic explicit', v.explicit, ['React', 'TypeScript']);
  eq('arabic inferred', v.inferred, ['تصميم واجهات']);
  eq('arabic invented dropped', v.dropped, 1);
}
{
  const thin = 'مطلوب موظف للعمل.';
  const v = agg.verifySkillClaims(thin, [
    { name: 'Excel', basis: 'explicit', quote: 'Excel' },
    { name: 'تحليل بيانات', basis: 'inferred', quote: 'تحليل بيانات العملاء' }
  ], { allowInferred: false });
  eq('near-empty description: nothing kept', v.explicit.concat(v.inferred), []);
  eq('near-empty description: both dropped', v.dropped, 2);
}

// The AI pass itself, against a canned model reply that tries to invent a skill.
function geminiStub(claimsByIndex) {
  return async () => ({
    ok: true, status: 200,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ jobs: claimsByIndex }) }] } }]
    })
  });
}
const aiCtx = (claimsByIndex) => ({ fetch: geminiStub(claimsByIndex), env: { GEMINI_API_KEY: 'test' }, warn: () => {} });

console.log('\n=== fix 2: the AI pass keeps only what the posting says ===');
{
  const batch = [{ title: 'Senior Frontend Engineer', company: 'Acme', description: EN, skills: [] }];
  const out = await agg.aiEnrich(batch, aiCtx([{ i: 0, field: 'it', skills: [
    { name: 'React', basis: 'explicit', quote: 'Strong React' },
    { name: 'Kubernetes', basis: 'explicit', quote: 'Kubernetes' },
    { name: 'REST', basis: 'inferred', quote: 'build and consume REST APIs' }
  ] }]));
  eq('english: stored skills', out[0].skills, ['React', 'REST']);
  eq('english: explicit list', out[0].skills_explicit, ['React']);
  eq('english: inferred list', out[0].skills_inferred, ['REST']);
  ok('english: evidence quotes stored', out[0].skills_evidence.some((e) => e.skill === 'REST' && e.quote.includes('REST APIs')));
  ok('english: invented skill absent', !JSON.stringify(out[0]).includes('Kubernetes'));
}
{
  const AR = 'مطلوب مطور واجهات أمامية لديه خبرة في React و TypeScript. بناء واجهات متجاوبة مع فريق التصميم.';
  const batch = [{ title: 'مطور واجهات أمامية', company: 'شركة', description: AR, skills: [] }];
  const out = await agg.aiEnrich(batch, aiCtx([{ i: 0, field: 'it', skills: [
    { name: 'React', basis: 'explicit', quote: 'خبرة في React' },
    { name: 'تصميم واجهات', basis: 'inferred', quote: 'بناء واجهات متجاوبة' },
    { name: 'Figma', basis: 'inferred', quote: 'استخدام Figma' }
  ] }]));
  eq('arabic: stored skills', out[0].skills, ['React', 'تصميم واجهات']);
  eq('arabic: inferred list', out[0].skills_inferred, ['تصميم واجهات']);
  ok('arabic: Figma absent', !JSON.stringify(out[0]).includes('Figma'));
}
{
  const batch = [{ title: 'مطلوب موظف', company: 'شركة', description: 'مطلوب موظف للعمل.', skills: [] }];
  const out = await agg.aiEnrich(batch, aiCtx([{ i: 0, field: 'other', skills: [
    { name: 'Excel', basis: 'explicit', quote: 'Excel' },
    { name: 'تحليل بيانات', basis: 'inferred', quote: 'تحليل بيانات العملاء' }
  ] }]));
  eq('near-empty description: no skills stored', out[0].skills, []);
  eq('near-empty description: nothing inferred', out[0].skills_inferred, []);
}
{
  // feed tags are kept as explicit and are not renamed or duplicated by the AI
  const batch = [{ title: 'Data Analyst', company: 'Acme', description: 'Excel and SQL dashboards for the finance team. ' + long, skills: ['Excel'] }];
  const out = await agg.aiEnrich(batch, aiCtx([{ i: 0, field: 'it', skills: [
    { name: 'excel', basis: 'explicit', quote: 'Excel' },
    { name: 'SQL', basis: 'explicit', quote: 'SQL dashboards' }
  ] }]));
  eq('no duplicate skills', out[0].skills, ['Excel', 'SQL']);
  eq('feed tag stays explicit', out[0].skills_explicit, ['Excel', 'SQL']);
}

// ---------------------------------------------------------------- combined
console.log('\n=== combined: a dated feed row through the AI pass ===');
{
  const rows = await agg.ats.fetch(
    { id: 'ats_greenhouse', config: { boards: ['acme'] } },
    ctxOf({ 'boards/acme/jobs': { jobs: [
      { id: 9, title: 'Frontend Engineer', company_name: 'Acme', absolute_url: 'https://x/9', content: EN,
        location: { name: 'Cairo, Egypt' }, first_published: '2026-11-01T09:00:00Z' }
    ] } })
  );
  const out = await agg.aiEnrich(rows, aiCtx([{ i: 0, field: 'it', skills: [
    { name: 'React', basis: 'explicit', quote: 'React' },
    { name: 'Kubernetes', basis: 'explicit', quote: 'Kubernetes' }
  ] }]));
  eq('combined: date from feed', out[0].posted_at, '2026-11-01T09:00:00.000Z');
  eq('combined: skills', out[0].skills, ['React']);
  eq('combined: explicit', out[0].skills_explicit, ['React']);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
