import { readFileSync, writeFileSync } from 'node:fs';
writeFileSync('/tmp/agg2.mjs', readFileSync('/tmp/mahara/supabase/functions/job-aggregator/index.ts','utf8'));
const { stripHtml } = await import('/tmp/agg2.mjs');
let pass=0, fail=0;
const eq=(name, got, want)=>{ if(got===want){pass++;} else {fail++; console.log('FAIL',name,'\n got:',JSON.stringify(got),'\nwant:',JSON.stringify(want));} };
const has=(name, got, frag)=>{ if(got.includes(frag)){pass++;} else {fail++; console.log('FAIL',name,'missing',JSON.stringify(frag),'\n got:',JSON.stringify(got.slice(0,300)));} };
const hasNot=(name, got, frag)=>{ if(!got.includes(frag)){pass++;} else {fail++; console.log('FAIL',name,'still has',JSON.stringify(frag),'\n got:',JSON.stringify(got.slice(0,300)));} };

// 1. plain text keeps its s characters (regression for the false alarm)
const plain = 'Key Responsibilities: create and schedule content for Instagram, TikTok';
eq('plain unchanged', stripHtml(plain), plain);

// 2. single-escaped greenhouse style content
const once = '<div class="content-intro"><p><strong>About Jumia</strong>:</p>\n<p>Jumia&nbsp;is a leading platform.</p></div>';
const a = stripHtml(once);
hasNot('single: no tags', a, '<p>'); hasNot('single: no entity', a, '&nbsp;');
has('single: text kept', a, 'About Jumia');

// 3. double-escaped content, the real greenhouse payload shape
const twice = '&lt;div class="content-intro"&gt;&lt;p&gt;&lt;strong&gt;About Jumia&lt;/strong&gt;:&lt;/p&gt;\n&lt;p&gt;Jumia&amp;nbsp;is a leading platform &amp;amp; more.&lt;/p&gt;&lt;/div&gt;';
const b = stripHtml(twice);
hasNot('double: no tag text', b, '&lt;'); hasNot('double: no div text', b, '<div');
hasNot('double: no nbsp', b, '&nbsp;'); hasNot('double: no amp entity', b, '&amp;');
has('double: words kept', b, 'About Jumia');
has('double: amp resolved', b, 'leading platform & more.');

// 4. numeric entities
eq('numeric nbsp', stripHtml('Reconcile with&#xa0;customers'), 'Reconcile with customers');
eq('numeric apostrophe', stripHtml('company&#39;s customers'), "company's customers");
eq('numeric arabic', stripHtml('&#1605;&#1585;&#1581;&#1576;&#1575;'), 'مرحبا');

// 5. Arabic posting survives untouched
const ar = 'مطلوب مسؤول الحصة التجريبية عن بُعد. المهام: تقديم حصص مباشرة عبر الإنترنت.';
eq('arabic unchanged', stripHtml(ar), ar);

// 6. real comparison operators are not eaten as tags
eq('math kept', stripHtml('salary > 5000 and < 9000'), 'salary > 5000 and < 9000');

// 7. three layers of escaping still resolve
const thrice = '&amp;lt;p&amp;gt;Deep &amp;amp; clean&amp;lt;/p&amp;gt;';
const c = stripHtml(thrice);
hasNot('triple: no tags', c, '<p>'); has('triple: text', c, 'Deep & clean');

// 8. no infinite growth / idempotent
eq('idempotent', stripHtml(stripHtml(twice)), stripHtml(twice));

// 9. empty and null
eq('null', stripHtml(null), ''); eq('empty', stripHtml(''), '');

// 10. the real greenhouse payload from the live feed
try {
  const raw = JSON.parse(readFileSync('/tmp/gh.json','utf8')).jobs[0].content;
  const out = stripHtml(raw);
  hasNot('live greenhouse: no tag text', out, '<div');
  hasNot('live greenhouse: no entity', out, '&nbsp;');
  has('live greenhouse: real words', out, 'Jumia');
  console.log('live greenhouse sample:', JSON.stringify(out.slice(0, 200)));
} catch (e) { console.log('live sample skipped:', e.message); }

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
