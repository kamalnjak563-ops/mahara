// Matching + CV analysis + assistant. All RULE-BASED and runs in the browser (demo).
// Replace the three exported functions' bodies with calls to an AI API later; the UI only depends on their return shapes.
import { Bi, CITIES, SKILLS } from './data';
import { AR_SKILLS, arSkillsInText } from './arskills';

export type Match = { score: number; parts: { skills: number; exp: number; title: number; place: number; pay: number }; matched: string[]; missing: string[]; why: Bi[]; tips: Bi[]; skillsAssessed?: boolean };
const norm = (s: string) => s.toLowerCase().trim();
const words = (s: string) => norm(s).split(/[^a-z0-9\u0600-\u06ff+#.]+/).filter((w) => w.length > 2);
const text = (b: any) => (typeof b === 'string' ? b : b ? `${b.en || ''} ${b.ar || ''}` : '');

// --- skill normalisation (conservative on purpose: an unmapped pair stays unmatched) ---
const prep = (s: string): string => String(s || '')
  .toLowerCase()
  .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/[\u0649\u064A]/g, '\u064A').replace(/\u0629/g, '\u0647')
  .replace(/\+/g, ' plus ').replace(/#/g, ' sharp ')
  .replace(/[^a-z0-9\u0621-\u064a\u0660-\u0669]+/g, ' ')
  .trim();
const stemTok = (w: string): string => {
  let t = w;
  if (t.length > 4 && t.startsWith('\u0627\u0644')) t = t.slice(2);              // Arabic definite article
  if (t.length > 4 && t.endsWith('\u0627\u062A')) t = t.slice(0, -2);            // Arabic sound plural
  if (t.length > 4 && t.endsWith('s') && !t.endsWith('ss')) t = t.slice(0, -1);   // English plural
  return t;
};
// Only pairs we are confident about. Add nothing here on a guess.
const SYN: Record<string, string> = {
  'excel': 'excel', 'ms excel': 'excel', 'microsoft excel': 'excel', '\u0627\u0643\u0633\u0644': 'excel',
  'word': 'word', 'ms word': 'word', 'microsoft word': 'word', '\u0648\u0648\u0631\u062F': 'word',
  'powerpoint': 'powerpoint', 'ppt': 'powerpoint', '\u0628\u0648\u0631\u0628\u0648\u064A\u0646\u062A': 'powerpoint',
  'python': 'python', '\u0628\u0627\u064A\u062B\u0648\u0646': 'python',
  'java': 'java', '\u062C\u0627\u0641\u0627': 'java',
  'javascript': 'javascript', '\u062C\u0627\u0641\u0627 \u0633\u0643\u0631\u064A\u0628\u062A': 'javascript',
  'react': 'react', '\u0631\u064A\u0627\u0643\u062A': 'react',
  'accounting': 'accounting', '\u0645\u062D\u0627\u0633\u0628\u0647': 'accounting',
  'marketing': 'marketing', '\u062A\u0633\u0648\u064A\u0642': 'marketing',
  'sales': 'sales', '\u0645\u0628\u064A\u0639\u0627\u062A': 'sales', '\u0628\u064A\u0639': 'sales', '\u0633\u064A\u0644\u0632': 'sales',
  'communication': 'communication', '\u062A\u0648\u0627\u0635\u0644': 'communication', '\u0627\u062A\u0635\u0627\u0644': 'communication', '\u0645\u0647\u0627\u0631\u0627\u062A \u062A\u0648\u0627\u0635\u0644': 'communication',
  'negotiation': 'negotiation', '\u062A\u0641\u0627\u0648\u0636': 'negotiation',
  'customer service': 'customer service', 'customer support': 'customer service', '\u062E\u062F\u0645\u0647 \u0627\u0644\u0639\u0645\u0644\u0627\u0621': 'customer service',
  'teamwork': 'teamwork', '\u0639\u0645\u0644 \u062C\u0645\u0627\u0639\u064A': 'teamwork',
  'leadership': 'leadership', '\u0642\u064A\u0627\u062F\u0647': 'leadership',
  'project management': 'project management', '\u0627\u062F\u0627\u0631\u0647 \u0645\u0634\u0627\u0631\u064A\u0639': 'project management',
  'data analysis': 'data analysis', '\u062A\u062D\u0644\u064A\u0644 \u0628\u064A\u0627\u0646\u0627\u062A': 'data analysis',
  'human resources': 'human resources', '\u0645\u0648\u0627\u0631\u062F \u0628\u0634\u0631\u064A\u0647': 'human resources',
  'english': 'english', '\u0627\u0646\u062C\u0644\u064A\u0632\u064A': 'english',
  'arabic': 'arabic', '\u0639\u0631\u0628\u064A': 'arabic',
  'photoshop': 'photoshop', '\u0641\u0648\u062A\u0648\u0634\u0648\u0628': 'photoshop',
  'figma': 'figma', '\u0641\u064A\u062C\u0645\u0627': 'figma',
};
// Arabic surface forms (arskills.ts) feed the same map, so an Arabic CV skill and its
// English name land on one canonical key. Only confident pairs are in that table.
for (const [name, forms] of Object.entries(AR_SKILLS)) {
  const canon = SYN[name.toLowerCase()] || name.toLowerCase();
  SYN[canon] = canon;
  for (const f of forms) { const p = prep(f); if (p) SYN[p] = canon; }
}
const tok = (w: string): string => {
  let w2 = w;
  if (w2.length > 2 && w2.endsWith('js')) w2 = w2.slice(0, -2);          // reactjs / nodejs / vuejs
  const bare = w2.length > 4 && w2.startsWith('\u0627\u0644') ? w2.slice(2) : w2;   // Arabic article, before plural stripping
  const s1 = stemTok(w2);
  return SYN[s1] || SYN[w2] || SYN[bare] || s1;
};
export const normSkill = (s: string): string => {
  const p = prep(s);
  if (!p) return '';
  if (SYN[p]) return SYN[p];
  const raw = p.split(' ').filter(Boolean);
  const words2 = raw.length > 1 ? raw.filter((w) => w !== 'js') : raw;
  return words2.map(tok).join(' ');
};
const toksOf = (s: string): string[] => normSkill(s).split(' ').filter(Boolean);
// Words that add no meaning to a skill name. They are dropped before comparing, so
// "Advanced Excel" equals "Excel" and "Communication Skills" equals "التواصل الفعال",
// while "React Native" stays different from "React".
const GENERIC = new Set(['ms', 'microsoft', 'advanced', 'basic', 'beginner', 'intermediate', 'expert', 'professional', 'proficient', 'skill', 'skills', 'effective', 'practical', 'field',
  'فعال', 'فعاله', 'ممتاز', 'ممتازه', 'جيد', 'جيده', 'قوي', 'قويه', 'متقدم', 'اساسي', 'استخدام', 'برنامج', 'تطبيقات', 'خبره', 'عملي', 'ميداني', 'ميدانيه', 'مهارات', 'مهاره']);
const core = (s: string): string[] => toksOf(s).filter((t) => !GENERIC.has(t));
export function skillMatch(a: string, b: string): boolean {
  const na = normSkill(a), nb = normSkill(b);
  if (!na || !nb) return false;
  if (na === nb) return true;                       // phrase-level synonyms land here
  const ca = core(a), cb = core(b);
  if (!ca.length || !cb.length) return false;       // nothing meaningful left to compare
  if (ca.length !== cb.length) return false;        // one side carries a distinguishing word
  return ca.every((t, i) => cb.includes(t));
}
// --- location ---
const CITY_SYN: Record<string, string> = {
  'cairo': 'cairo', '\u0627\u0644\u0642\u0627\u0647\u0631\u0647': 'cairo',
  'giza': 'giza', '\u0627\u0644\u062C\u064A\u0632\u0647': 'giza',
  'alexandria': 'alexandria', '\u0627\u0644\u0627\u0633\u0643\u0646\u062F\u0631\u064A\u0647': 'alexandria',
  'riyadh': 'riyadh', '\u0627\u0644\u0631\u064A\u0627\u0636': 'riyadh',
  'dubai': 'dubai', '\u062F\u0628\u064A': 'dubai',
  'remote': 'remote', '\u0639\u0646 \u0628\u0639\u062F': 'remote',
  'egypt': 'egypt', '\u0645\u0635\u0631': 'egypt',
  // Cairo / Giza districts that appear in real postings
  'maadi': 'cairo', '\u0627\u0644\u0645\u0639\u0627\u062F\u064A': 'cairo',
  'nasr city': 'cairo', '\u0645\u062F\u064A\u0646\u0647 \u0646\u0635\u0631': 'cairo',
  'new cairo': 'cairo', 'heliopolis': 'cairo', 'zamalek': 'cairo', '\u0627\u0644\u0632\u0645\u0627\u0644\u0643': 'cairo',
  'sheikh zayed': 'giza', '6th of october': 'giza',
  // Egyptian cities and districts in Arabic, mapped to the Latin form used in job feeds
  '\u0627\u0644\u0645\u0646\u0635\u0648\u0631\u0647': 'mansoura', '\u0637\u0646\u0637\u0627': 'tanta', '\u0627\u0633\u0648\u0627\u0646': 'aswan',
  '\u0627\u0644\u0641\u064A\u0648\u0645': 'fayoum', '\u0627\u0644\u0645\u0646\u064A\u0627': 'minya', '\u0627\u0633\u064A\u0648\u0637': 'assiut',
  '\u0633\u0648\u0647\u0627\u062C': 'sohag', '\u0627\u0644\u0627\u0642\u0635\u0631': 'luxor', '\u062F\u0645\u064A\u0627\u0637': 'damietta',
  '\u0627\u0644\u0632\u0642\u0627\u0632\u064A\u0642': 'zagazig', '\u0628\u0646\u0647\u0627': 'banha', '\u0643\u0641\u0631 \u0627\u0644\u0634\u064A\u062E': 'kafr el sheikh',
  '\u0627\u0644\u0627\u0633\u0645\u0627\u0639\u064A\u0644\u064A\u0647': 'ismailia', '\u0628\u0648\u0631\u0633\u0639\u064A\u062F': 'port said', '\u0627\u0644\u0633\u0648\u064A\u0633': 'suez',
  '\u0627\u0644\u063A\u0631\u062F\u0642\u0647': 'hurghada', '\u0634\u0631\u0645 \u0627\u0644\u0634\u064A\u062E': 'sharm el sheikh', '\u0645\u0631\u0633\u0649 \u0645\u0637\u0631\u0648\u062D': 'marsa matrouh',
  '\u0627\u0644\u0639\u0627\u0634\u0631 \u0645\u0646 \u0631\u0645\u0636\u0627\u0646': '10th of ramadan', '\u062D\u0644\u0648\u0627\u0646': 'cairo', '\u0628\u0631\u062C \u0627\u0644\u0639\u0631\u0628': 'alexandria',
  'mansoura': 'mansoura', 'tanta': 'tanta', 'aswan': 'aswan', 'fayoum': 'fayoum', 'minya': 'minya', 'assiut': 'assiut',
  'sohag': 'sohag', 'luxor': 'luxor', 'damietta': 'damietta', 'zagazig': 'zagazig', 'banha': 'banha', 'kafr el sheikh': 'kafr el sheikh',
  'ismailia': 'ismailia', 'port said': 'port said', 'suez': 'suez', 'hurghada': 'hurghada', 'sharm el sheikh': 'sharm el sheikh', 'marsa matrouh': 'marsa matrouh',
};
export const normCity = (c: string): string => { const n = prep(String(c || '')); return CITY_SYN[n] || n; };


export function matchScoreV1(c: any, j: any): Match {
  if (!c || !j) return { score: 0, parts: { skills: 0, exp: 0, title: 0, place: 0, pay: 0 }, matched: [], missing: [], why: [], tips: [] };
  if (!j.skills) j = { ...j, skills: [] };
  if (!j.title) j = { ...j, title: { en: '', ar: '' } };
  const cs = (c.skills || []).map((x: string) => normSkill(x));
  const has = (s: string) => cs.some((cand: string) => cand === normSkill(s)) || (c.skills || []).some((cand: string) => skillMatch(cand, s));
  const matched = j.skills.filter((s: string) => has(s));
  const missing = j.skills.filter((s: string) => !has(s));
  const skills = j.skills.length ? matched.length / j.skills.length : 1;
  const exp = j.minYears === 0 ? 1 : Math.min(1, (c.years || 0) / j.minYears);
  // Title similarity reads both language versions of the job title, so an Arabic profile is not punished for an English posting.
  const titleToks = (v: string) => String(v || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter((w) => w.length > 2).map(tok);
  const tw = titleToks(text(c.title)); const jw = Array.from(new Set([...titleToks(text(j.title)), ...titleToks(text(j.title?.ar ? { en: '', ar: j.title.ar } : j.title))]));
  const title = tw.length ? Math.min(1, tw.filter((w) => jw.includes(w)).length / Math.max(1, Math.min(tw.length, jw.length)) * 1.4) : 0.3;
  const remoteOk = j.mode === 'remote' || c.mode === 'remote';
  const jc = normCity(j.city), cc = normCity(c.city);
  // Compare against the job's own city field, normalised the same way, so jobs in other cities are not penalised.
  const place = remoteOk || (jc && cc && jc === cc) ? 1 : (!jc || !cc ? 0.7 : (jc === 'egypt' || cc === 'egypt' ? 0.8 : 0.35));
  const pay = !c.salary ? 0.7 : c.salary <= j.salaryMax ? 1 : Math.max(0, j.salaryMax / c.salary);
  let score = Math.round(100 * (skills * 0.5 + exp * 0.2 + title * 0.1 + place * 0.1 + pay * 0.1));
  // Three things can make a high weighted sum misleading, so they cap the result instead of only shaving a few points.
  const otherCity = !remoteOk && !!jc && !!cc && jc !== cc && jc !== 'egypt' && cc !== 'egypt';
  const fewSkills = skills < 0.5;
  const payGap = pay < 0.5;
  if (otherCity) score = Math.min(score, 65);
  if (fewSkills) score = Math.min(score, 55);
  if (payGap) score = Math.min(score, 75);
  const why: Bi[] = [];
  if (matched.length) why.push({ en: `You match ${matched.length} of ${j.skills.length} required skills: ${matched.join(', ')}.`, ar: `عندك ${matched.length} من ${j.skills.length} مهارات مطلوبة: ${matched.join('، ')}.` });
  if (j.minYears > 0) why.push((c.years || 0) >= j.minYears ? { en: `${c.years} years of experience meets the ${j.minYears}+ requirement.`, ar: `خبرة ${c.years} سنين تحقق شرط ${j.minYears}+ سنين.` } : { en: `The role asks for ${j.minYears}+ years, you list ${c.years || 0}.`, ar: `الوظيفة بتطلب ${j.minYears}+ سنين وانت مسجّل ${c.years || 0}.` });
  const jl = CITIES[j.city]?.en || j.city || '—'; const jla = CITIES[j.city]?.ar || j.city || '—';
  const cl = CITIES[c.city]?.en || c.city || '—'; const cla = CITIES[c.city]?.ar || c.city || '—';
  why.push(place === 1 ? { en: remoteOk ? 'The role is remote, so location is not a problem.' : `Location fits: ${jl}.`, ar: remoteOk ? 'الوظيفة عن بُعد، فالمكان مش مشكلة.' : `المكان مناسب: ${jla}.` } : place >= 0.7 ? { en: `Location is not stated clearly (job: ${jl}, your profile: ${cl}).`, ar: `المكان مش واضح (الوظيفة: ${jla}، ملفك: ${cla}).` } : { en: `The role is in ${jl}, your profile says ${cl}.`, ar: `الوظيفة في ${jla} وملفك مكتوب فيه ${cla}.` });
  if (c.salary) why.push(pay === 1 ? { en: 'Expected salary is within the offered range.', ar: 'المرتب المتوقع جوه النطاق المعروض.' } : { en: 'Expected salary is above the offered range.', ar: 'المرتب المتوقع أعلى من النطاق المعروض.' });
  if (otherCity) why.push({ en: 'The job is in another city and it is not remote, so it is ranked lower.', ar: 'الوظيفة في مدينة تانية ومش عن بُعد، فترتيبها أقل.' });
  if (fewSkills) why.push({ en: 'Less than half of the required skills are on this profile.', ar: 'أقل من نص المهارات المطلوبة موجودة في الملف.' });
  if (payGap) why.push({ en: 'The expected salary is well above the range offered.', ar: 'المرتب المتوقع أعلى بكتير من النطاق المعروض.' });
  const tips: Bi[] = missing.slice(0, 3).map((m: string) => ({ en: `Add ${m} to your profile if you have used it, or take a short course in it.`, ar: `ضيف ${m} لملفك لو استخدمتها، أو خد كورس قصير فيها.` }));
  if (title < 0.5) tips.push({ en: `Make your desired title closer to "${j.title.en}" if that is the direction you want.`, ar: `قرّب المسمى الوظيفي اللي بتدوّر عليه من "${j.title.ar}" لو ده الاتجاه اللي عايزه.` });
  return { score, parts: { skills: Math.round(skills * 100), exp: Math.round(exp * 100), title: Math.round(title * 100), place: Math.round(place * 100), pay: Math.round(pay * 100) }, matched, missing, why, tips };
}

export const scoreTone = (n: number) => (n >= 85 ? 'hi' : n >= 70 ? 'mid' : 'lo');

// CV analysis from readable text only: known skill names and years stated in the document.
// It never invents a skill or a number, and never falls back to a sample profile.
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export type CvText = { skills: string[]; years: number; education: any[]; experience: any[]; scanned: boolean; readable: boolean };
export function extractFromText(raw: string): CvText {
  const src = String(raw || '');
  const low = src.toLowerCase();
  const skills = SKILLS.filter((s) => new RegExp(`(^|[^a-z0-9\\u0600-\\u06ff])${esc(s.toLowerCase())}($|[^a-z0-9\\u0600-\\u06ff])`, 'i').test(low));
  // Arabic-only CVs: add the Arabic forms that map to a known skill (arskills.ts).
  const ar = arSkillsInText(src);
  if (ar.length) skills.splice(0, skills.length, ...Array.from(new Set([...skills, ...ar])));
  let years = 0;
  for (const m of src.matchAll(/(\d{1,2})\s*\+?\s*(?:years?|yrs?|\u0633\u0646\u0629|\u0633\u0646\u064A\u0646|\u0633\u0646\u0648\u0627\u062A)/gi)) years = Math.max(years, +m[1]);
  const readable = low.replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim().length >= 40;
  return { skills, years: Math.min(40, years), education: [], experience: [], scanned: skills.length > 0, readable };
}

export function profileCompletion(p: any): { pct: number; todo: Bi[] } {
  if (!p) return { pct: 0, todo: [] };
  const todo: Bi[] = []; let n = 0; const total = 8;
  const chk = (ok: boolean, en: string, ar: string) => { if (ok) n++; else todo.push({ en, ar }); };
  chk(!!p.photo, 'Add a profile photo', 'ضيف صورة شخصية');
  chk(!!text(p.headline).trim(), 'Write a one-line headline', 'اكتب عنوان مختصر من سطر');
  chk(!!p.title, 'Set your desired job title', 'حدد المسمى الوظيفي المطلوب');
  chk((p.skills || []).length >= 4, 'List at least 4 skills', 'حط ٤ مهارات على الأقل');
  chk(!!p.salary, 'Set an expected salary', 'حدد المرتب المتوقع');
  chk(!!p.cv, 'Upload your CV', 'ارفع سيرتك الذاتية');
  chk((p.experience || []).length > 0, 'Add experience', 'ضيف خبراتك');
  chk(!!text(p.about).trim(), 'Write a short summary', 'اكتب نبذة قصيرة عنك');
  return { pct: Math.round((n / total) * 100), todo };
}

export function jdChecks(title: string, desc: string, skills: string[], smin: number, smax: number): Bi[] {
  const out: Bi[] = [];
  if (desc.trim().length < 120) out.push({ en: 'The description is short. Aim for 120+ characters: what the person will do and who they will work with.', ar: 'الوصف قصير. حاول يزيد عن ١٢٠ حرف: الشخص هيعمل إيه وهيشتغل مع مين.' });
  if (skills.length < 3) out.push({ en: 'List at least 3 required skills so matching can rank candidates well.', ar: 'حط ٣ مهارات مطلوبة على الأقل عشان الترتيب يكون دقيق.' });
  if (skills.length > 8) out.push({ en: 'More than 8 required skills discourages applicants. Move some to "nice to have".', ar: 'أكتر من ٨ مهارات مطلوبة بتبعد المتقدمين. انقل بعضها لـ"ميزة إضافية".' });
  if (!smin || !smax) out.push({ en: 'Add a salary range. Listings with a range get more qualified applicants.', ar: 'ضيف نطاق للمرتب. الإعلانات اللي فيها نطاق بتجيب متقدمين أكتر مناسبين.' });
  if (!/we |you |our |هت|هنا|احنا|إحنا/i.test(desc)) out.push({ en: 'Speak to the candidate directly ("You will...") to sound human.', ar: 'كلّم المرشح مباشرة ("هتعمل...") عشان الإعلان يبان إنساني.' });
  if (!out.length) out.push({ en: 'This description looks complete. Good work.', ar: 'الوصف شكله مكتمل. شغل ممتاز.' });
  return out;
}

export function extractSkills(desc: string): string[] { const h = norm(desc); return SKILLS.filter((s) => h.includes(norm(s))); }

export type Ctx = { role: string; profile?: any; jobs: any[]; candidates: any[]; myJobs: any[]; lang: string };
export function assistantReply(q: string, ctx: Ctx): { en: string; ar: string } {
  const s = norm(q); const L = (en: string, ar: string) => ({ en, ar });
  if (q.length > 140 && ctx.role === 'employer') {
    const sk = extractSkills(q); const ch = jdChecks('', q, sk, 1, 1);
    return L(`I read your draft. Skills I can detect: ${sk.join(', ') || 'none yet'}.\n` + ch.map((c) => `- ${c.en}`).join('\n') + '\nTip: structure it as About the role, What you will do, What we need, What we offer.', `قريت المسودة. المهارات اللي لقيتها: ${sk.join('، ') || 'لسه مفيش'}.\n` + ch.map((c) => `- ${c.ar}`).join('\n') + '\nنصيحة: قسّمه لـ: عن الوظيفة، هتعمل إيه، محتاجين إيه، بنقدم إيه.');
  }
  if (/cv|resume|سيرة|سي في/.test(s)) {
    if (ctx.role === 'seeker' && ctx.profile) {
      const pc = profileCompletion(ctx.profile);
      const top = ctx.jobs.map((j) => ({ j, m: matchScore(ctx.profile, j) })).sort((a, b) => b.m.score - a.m.score)[0];
      const miss = top ? top.m.missing.slice(0, 3) : [];
      return L(`Your profile is ${pc.pct}% complete. ${pc.todo.slice(0, 3).map((t) => t.en).join('; ') || 'Nothing missing.'}.${miss.length ? ` For "${top.j.title.en}" you are missing: ${miss.join(', ')}.` : ''}\nGeneral CV tips: lead with results and numbers, keep it to one page, put skills near the top.`, `ملفك مكتمل ${pc.pct}%. ${pc.todo.slice(0, 3).map((t) => t.ar).join('، ') || 'مفيش حاجة ناقصة'}.${miss.length ? ` لوظيفة "${top.j.title.ar}" ناقصك: ${miss.join('، ')}.` : ''}\nنصايح عامة للسيرة: ابدأ بالنتائج والأرقام، خليها صفحة واحدة، وحط المهارات في الأول.`);
    }
    return L('Log in as a job seeker and I can review your CV against real jobs. In general: lead with results, keep it to one page, put skills near the top.', 'سجّل دخول كباحث عن عمل وأراجع سيرتك على وظايف فعلية. بشكل عام: ابدأ بالنتائج، صفحة واحدة، والمهارات في الأول.');
  }
  if (/job description|jd|وصف|اعلان|إعلان|اكتب/.test(s)) return L('Paste your draft job description here (more than a couple of lines) and I will check it: length, skills, salary range, tone. Or use the "Analyze requirements" button on the Post a job form.', 'الصق مسودة وصف الوظيفة هنا (أكتر من سطرين) وهراجعها: الطول والمهارات ونطاق المرتب والأسلوب. أو استخدم زر "حلّل المتطلبات" في نموذج نشر وظيفة.');
  if (/match|score|compat|why|نسبة|توافق|ليه|ازاي/.test(s)) return L('The score is a weighted sum: 50% skills overlap, 20% experience vs. requirement, 10% title similarity, 10% location or remote, 10% salary fit. It is a demo ranking aid, not a prediction of who gets hired. Open any job or candidate to see the breakdown and the reasons.', 'النسبة مجموع موزون: ٥٠٪ تطابق المهارات، ٢٠٪ الخبرة مقابل المطلوب، ١٠٪ تشابه المسمى، ١٠٪ المكان أو عن بُعد، ١٠٪ ملاءمة المرتب. دي أداة ترتيب تجريبية، مش توقع إن حد هيتوظف. افتح أي وظيفة أو مرشح وشوف التفاصيل والأسباب.');
  if (ctx.role === 'employer' && /candidate|find|مرشح|مرشحين|دور/.test(s)) {
    const j = ctx.myJobs[0]; if (!j) return L('Post a job first, then I can rank candidates for it.', 'انشر وظيفة الأول وبعدها أرتبلك المرشحين.');
    const top = ctx.candidates.map((c) => ({ c, m: matchScore(c, j) })).sort((a, b) => b.m.score - a.m.score).slice(0, 3);
    return L(`Top demo matches for "${j.title.en}": ` + top.map((x) => `${x.c.name.en} (${x.m.score}%)`).join(', ') + '.', `أعلى المرشحين تجريبياً لوظيفة "${j.title.ar}": ` + top.map((x) => `${x.c.name.ar} (${x.m.score}%)`).join('، ') + '.');
  }
  if (/job|work|career|find|وظيف|شغل|فرص/.test(s)) {
    if (ctx.profile && ctx.role === 'seeker') {
      const top = ctx.jobs.filter((j) => j.status === 'open').map((j) => ({ j, m: matchScore(ctx.profile, j) })).sort(rankMatch).slice(0, 3);
      return L('Best demo matches for you: ' + top.map((x) => `${x.j.title.en} (${x.m.score}%)`).join(', ') + '.', 'أفضل وظايف مناسبة ليك تجريبياً: ' + top.map((x) => `${x.j.title.ar} (${x.m.score}%)`).join('، ') + '.');
    }
    return L('Create a job seeker profile and I will suggest roles based on your skills.', 'اعمل حساب باحث عن عمل وهرشحلك وظايف على حسب مهاراتك.');
  }
  return L('I can help with: improving your CV, writing a better job description, finding matching jobs or candidates, and explaining a match score. What would you like?', 'أقدر أساعدك في: تحسين السيرة الذاتية، كتابة وصف وظيفة أفضل، إيجاد وظايف أو مرشحين مناسبين، وشرح نسبة التوافق. تحب نبدأ بإيه؟');
}

// STAGING ONLY: the v2 matcher (domain compatibility x skills x experience, generic skills excluded).
import { matchScore2 } from './match2';
export function matchScore(c: any, j: any): Match {
  const m = matchScore2(c, j);
  return {
    score: m.score,
    parts: { skills: Math.round(m.parts.core * 100), exp: Math.round(m.parts.exp * 100), title: Math.round(m.parts.domain * 100), place: Math.round(m.parts.place * 100), pay: Math.round(m.parts.pay * 100) },
    matched: m.matched, missing: m.missing, why: m.reasons, tips: [],
    skillsAssessed: m.skillsAssessed,
  };
}

// A posting whose skills were never stated cannot outrank one whose skills were checked:
// the list puts assessed jobs first, then orders each group by score.
export const rankMatch = (a: any, b: any) =>
  ((b.m && b.m.skillsAssessed ? 1 : 0) - (a.m && a.m.skillsAssessed ? 1 : 0)) || ((b.m ? b.m.score : 0) - (a.m ? a.m.score : 0));
