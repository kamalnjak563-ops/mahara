import React, { useMemo, useState } from 'react';
import { CITIES, MODES, SKILLS, STAGES, STAGE_LABEL, TYPES } from './data';
import { actions, live } from './store';
import { cvLink } from './remote';
import { extractSkills, jdChecks, matchScore } from './match';
import { aiActive, parseJob, ParsedJob } from './ai';
import { Avatar, Btn, CityInput, CoMark, DeleteAccount, DemoNote, Empty, Field, Icon, Score, SkillChips, Tag, ago, cityName, modeName, money, useApp, useL } from './ui';
import { DashTabs, SkillEditor } from './seeker';

export const employerTabs = (L: any): [string, string][] => [['dash', L('Overview', 'نظرة عامة')], ['post', L('Post a job', 'انشر وظيفة')], ['applicants', L('Applications', 'التقديمات')], ['candidates', L('Candidates', 'المرشحين')], ['company', L('Company', 'الشركة')], ['messages', L('Messages', 'الرسائل')]];
export const useMyCompany = () => { const { db, me } = useApp(); return db.companies.find((c: any) => c.ownerId === me.id); };
export const seekers = (db: any) => Object.values(db.profiles).filter((p: any) => p.openToWork !== false) as any[];

export function Employer() {
  const { db, nav } = useApp(); const { L, B, ar } = useL(); const co = useMyCompany();
  const jobs = db.jobs.filter((j: any) => j.companyId === co.id);
  const [sel, setSel] = useState(jobs.find((j: any) => j.status === 'open')?.id || jobs[0]?.id || '');
  const job = jobs.find((j: any) => j.id === sel);
  const recs = job ? seekers(db).map((c) => ({ c, m: matchScore(c, job) })).sort((a, b) => b.m.score - a.m.score).slice(0, 5) : [];
  const apps = db.applications.filter((a: any) => jobs.some((j: any) => j.id === a.jobId));
  return <div className="wrap sec"><DashTabs items={employerTabs(L)} cur="dash" />
    <div className="row between"><h1 className="h1">{co.name}</h1><Btn onClick={() => nav({ name: 'post' })}><Icon n="plus" size={16} /> {L('Post a job', 'انشر وظيفة')}</Btn></div>
    <PasteBox onDone={(j) => { handoff = j; nav({ name: 'post' }); }} />
    <div className="grid3 statrow">
      <div className="card stat"><b>{jobs.filter((j: any) => j.status === 'open').length}</b><span>{L('active jobs', 'وظيفة نشطة')}</span></div>
      <div className="card stat"><b>{apps.length}</b><span>{L('applications', 'تقديم')}</span></div>
      <div className="card stat"><b>{apps.filter((a: any) => a.stage === 'interview').length}</b><span>{L('in interview', 'في المقابلات')}</span></div>
    </div>
    {!co.verified && <p className="demo-note"><Icon n="flag" size={14} /> {L(live ? 'Company not verified yet. Verification is done by a Mahara admin.' : 'Company not verified yet. In this demo an admin can verify it.', live ? 'الشركة لسه ما اتوثقتش. التوثيق بيتعمل عن طريق إدارة مهارة.' : 'الشركة لسه ما اتوثقتش. في النسخة التجريبية المدير يقدر يوثقها.')}</p>}
    <div className="sec-head"><h2>{L('Active listings', 'الوظايف المنشورة')}</h2></div>
    {jobs.length ? <div className="list">{jobs.map((j: any) => { const n = db.applications.filter((a: any) => a.jobId === j.id).length; return <article className="card app" key={j.id}>
      <div className="grow"><h3 onClick={() => nav({ name: 'job', id: j.id })} className="link">{B(j.title)}</h3><p className="muted">{cityName(j.city, ar)} · {(j.salaryMin || j.salaryMax) ? `${money(j.salaryMin)}-${money(j.salaryMax)}` : L('Pay not stated', 'المرتب مش معلن')} · {L(`${n} applications`, `${n} تقديم`)} · {j.status === 'open' ? L('Open', 'مفتوحة') : L('Closed', 'مقفولة')}</p>
        <div className="row wrapx"><Btn v="secondary" sm onClick={() => { setSel(j.id); document.getElementById('recs')?.scrollIntoView({ behavior: 'smooth' }); }}>{L('Recommended candidates', 'المرشحين المقترحين')}</Btn><Btn v="secondary" sm onClick={() => nav({ name: 'applicants', id: j.id })}>{L('Applications', 'التقديمات')}</Btn><Btn v="ghost" sm onClick={() => actions.setJobStatus(j.id, j.status === 'open' ? 'closed' : 'open')}>{j.status === 'open' ? L('Close', 'اقفل') : L('Reopen', 'افتح تاني')}</Btn></div></div></article>; })}</div> : <Empty>{L('No jobs yet. Post your first one.', 'مفيش وظايف لسه. انشر أول وظيفة.')}</Empty>}
    <div className="sec-head" id="recs"><h2>{L('AI-recommended candidates', 'مرشحين مقترحين بالذكاء الاصطناعي')}</h2>
      {jobs.length > 0 && <select value={sel} onChange={(e) => setSel(e.target.value)} aria-label="job">{jobs.map((j: any) => <option key={j.id} value={j.id}>{B(j.title)}</option>)}</select>}</div>
    <div className="list">{recs.map(({ c, m }) => <CandidateCard key={c.id} c={c} m={m} />)}</div>
    {recs.length > 0 && <DemoNote />}
  </div>;
}

export function CandidateCard({ c, m, jobId }: any) {
  const { nav } = useApp(); const { L, B, ar } = useL();
  return <article className="card job" onClick={() => nav({ name: 'candidate', id: c.id, q: jobId })} tabIndex={0} role="button" onKeyDown={(e) => e.key === 'Enter' && nav({ name: 'candidate', id: c.id, q: jobId })}>
    <Avatar p={c} />
    <div className="grow"><h3>{B(c.name)}</h3><p className="muted">{B(c.headline) || c.title}</p>
      <div className="meta"><span><Icon n="pin" size={14} /> {cityName(c.city, ar)}</span><span>{L(`${c.years} yrs`, `${c.years} سنين خبرة`)}</span>{c.salary ? <span>{money(c.salary)} {L('EGP', 'جنيه')}</span> : null}</div>
      <SkillChips skills={c.skills.slice(0, 5)} matched={m ? m.matched : undefined} />
      {m && <p className="small muted">{B(m.why[0])}</p>}</div>
    {m && <Score n={m.score} />}
  </article>;
}

let handoff: ParsedJob | null = null; // paste box on the dashboard hands its result to the post form
export function PasteBox({ onDone }: { onDone: (j: ParsedJob) => void }) {
  const { L } = useL(); const [t, setT] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  if (!aiActive()) return null;
  async function go() {
    setErr(''); setBusy(true);
    try { onDone(await parseJob(t)); } catch (e: any) {
      const m = String(e?.message || '');
      setErr(m === 'login_wall' ? L('That link is behind a login (like a Facebook group), so I cannot read it. Copy the post text and paste it here instead.', 'اللينك ده وراه تسجيل دخول (زي جروبات فيسبوك) فمقدرش أقراه. انسخ نص الإعلان والصقه هنا بدل اللينك.')
        : m === 'unreadable' || m === 'bad_url' ? L('Could not read that link. Paste the post text instead.', 'معرفتش أقرا اللينك ده. الصق نص الإعلان بدله.')
        : m === 'too_short' ? L('Paste the whole job post, or a public link.', 'الصق الإعلان كامل، أو لينك عام.') : L('The AI could not read this right now. Try again, or fill the form by hand.', 'الذكاء الاصطناعي معرفش يقرا ده دلوقتي. جرّب تاني أو املا الفورم بإيدك.'));
    }
    setBusy(false);
  }
  return <div className="card paste"><h3><Icon n="spark" /> {L('Paste a job post', 'الصق إعلان وظيفة')}</h3>
    <textarea rows={5} value={t} onChange={(e) => setT(e.target.value)} dir="auto" placeholder={L('Paste the text from Facebook, WhatsApp or a job ad, or a public link', 'الصق نص الإعلان من فيسبوك أو واتساب أو أي إعلان، أو لينك عام')} />
    <div className="row"><Btn onClick={go} disabled={busy || t.trim().length < 10}>{busy ? L('Reading...', 'بنقرا...') : L('Fill the form', 'عبّي الفورم')}</Btn><span className="muted small">{L('We only use what the text says. Missing fields stay empty for you.', 'بنستخدم اللي مكتوب في النص بس. الحاجات الناقصة بتفضل فاضية ليك.')}</span></div>
    {err && <p className="err" role="alert">{err}</p>}
  </div>;
}

export function PostJob() {
  const { db, nav, toast } = useApp(); const { L, B, ar } = useL(); const co = useMyCompany();
  const blank = { title: '', desc: '', city: 'Cairo', mode: 'hybrid', type: 'full', minYears: 2, smin: 15000, smax: 25000, skills: [] as string[], advertiser: '', source: '' };
  const [f, setF] = useState<any>(blank); const [filled, setFilled] = useState<ParsedJob | null>(null);
  const fill = (j: ParsedJob) => { setFilled(j); setAnalyzed(false); setF({ title: j.title, desc: j.description, city: j.city, mode: j.mode, type: j.type, minYears: j.minYears || '', smin: j.salaryMin || '', smax: j.salaryMax || '', skills: j.skills, advertiser: j.advertiser, source: j.source }); window.scrollTo(0, 0); };
  React.useEffect(() => { if (handoff) { const h = handoff; handoff = null; fill(h); } }, []);
  const miss = (k: string, bad: boolean) => filled && bad ? <em className="miss"> {L('missing: please fill', 'ناقص: كمّله')}</em> : null;
  const [checks, setChecks] = useState<any[]>([]); const [analyzed, setAnalyzed] = useState(false);
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const analyze = () => { const found = extractSkills(f.desc + ' ' + f.title); set('skills', Array.from(new Set([...f.skills, ...found]))); setChecks(jdChecks(f.title, f.desc, Array.from(new Set([...f.skills, ...found])), +f.smin, +f.smax)); setAnalyzed(true); };
  const preview = useMemo(() => ({ skills: f.skills, minYears: +f.minYears, title: { en: f.title, ar: f.title }, mode: f.mode, city: f.city, salaryMax: +f.smax }), [f]);
  const top = analyzed ? seekers(db).map((c) => ({ c, m: matchScore(c, preview) })).sort((a, b) => b.m.score - a.m.score).slice(0, 3) : [];
  const publish = () => {
    if (!f.title.trim() || !f.desc.trim()) return toast(L('Add a title and a description first.', 'ضيف مسمى ووصف الأول.'));
    if (!f.city || !f.mode || !f.type) return toast(L('Pick the city, work mode and job type.', 'اختار المدينة ونظام العمل ونوع الوظيفة.'));
    if (+f.smin > +f.smax) return toast(L('Minimum salary is higher than maximum.', 'أقل مرتب أعلى من أعلى مرتب.'));
    const id = actions.postJob({ companyId: co.id, title: { en: f.title, ar: f.title }, desc: { en: f.desc, ar: f.desc }, city: f.city, mode: f.mode, type: f.type, minYears: +f.minYears || 0, salaryMin: +f.smin || 0, salaryMax: +f.smax || 0, skills: f.skills, source: [f.advertiser && L('Advertiser: ', 'المعلِن: ') + f.advertiser, f.source && L('Source: ', 'المصدر: ') + f.source].filter(Boolean).join(' · ') });
    toast(L('Job published (demo).', 'اتنشرت الوظيفة (تجريبي).')); nav({ name: 'job', id });
  };
  return <div className="wrap sec"><DashTabs items={employerTabs(L)} cur="post" /><h1 className="h1">{L('Post a job', 'انشر وظيفة')}</h1>
    <PasteBox onDone={fill} />
    {filled && <p className="muted small">{L('Review every field below, edit what you need, then publish.', 'راجع كل خانة تحت، وعدّل اللي محتاجه، وبعدين انشر.')}{filled.contact && <> {L('Contact found in the post (not published): ', 'وسيلة تواصل لقيناها في الإعلان (مش هتتنشر): ')}<span dir="ltr">{filled.contact}</span></>}{filled.salaryNote && <> {L('Pay stated in the post: ', 'المرتب المكتوب في الإعلان: ')}<b>{filled.salaryNote}</b> {L('(not converted, enter it in EGP if you want it shown)', '(مش متحوّل، اكتبه بالجنيه لو عايزه يظهر)')}</>}</p>}
    <div className="card">
      <Field label={<>{L('Job title', 'المسمى الوظيفي')}{miss('title', !f.title)}</>}><input value={f.title} onChange={(e) => set('title', e.target.value)} dir="auto" /></Field>
      <Field label={<>{L('Description', 'الوصف')}{miss('desc', !f.desc)}</>}><textarea rows={6} value={f.desc} onChange={(e) => set('desc', e.target.value)} dir="auto" placeholder={L('What will the person do? Who will they work with?', 'الشخص هيعمل إيه؟ وهيشتغل مع مين؟')} /></Field>
      <div className="grid3">
        <Field label={<>{L('City', 'المدينة')}{miss('city', !f.city)}</>}><CityInput value={f.city} onChange={(v) => set('city', v)} /></Field>
        <Field label={<>{L('Work mode', 'نظام العمل')}{miss('mode', !f.mode)}</>}><select value={f.mode} onChange={(e) => set('mode', e.target.value)}>{!f.mode && <option value="">—</option>}{Object.keys(MODES).map((c) => <option key={c} value={c}>{ar ? MODES[c].ar : MODES[c].en}</option>)}</select></Field>
        <Field label={<>{L('Job type', 'نوع الوظيفة')}{miss('type', !f.type)}</>}><select value={f.type} onChange={(e) => set('type', e.target.value)}>{!f.type && <option value="">—</option>}{Object.keys(TYPES).map((c) => <option key={c} value={c}>{ar ? TYPES[c].ar : TYPES[c].en}</option>)}</select></Field>
        <Field label={L('Min. years of experience', 'أقل سنين خبرة')}><input type="number" min="0" value={f.minYears} onChange={(e) => set('minYears', e.target.value)} /></Field>
        <Field label={<>{L('Salary from (EGP)', 'المرتب من (جنيه)')}{miss('smin', !f.smin && !f.smax)}</>}><input type="number" min="0" step="500" value={f.smin} onChange={(e) => set('smin', e.target.value)} /></Field>
        <Field label={L('Salary to (EGP)', 'المرتب إلى (جنيه)')}><input type="number" min="0" step="500" value={f.smax} onChange={(e) => set('smax', e.target.value)} /></Field>
      </div>
      <div className="grid2"><Field label={L('Advertiser named in the post (optional)', 'المعلِن المذكور في الإعلان (اختياري)')}><input value={f.advertiser} onChange={(e) => set('advertiser', e.target.value)} dir="auto" /></Field>
        <Field label={<>{L('Original source (shown on the listing)', 'المصدر الأصلي (بيظهر في الإعلان)')}{miss('source', !f.source)}</>}><input value={f.source} onChange={(e) => set('source', e.target.value)} dir="auto" placeholder={L('e.g. a Facebook group, a link', 'مثلاً: جروب فيسبوك، لينك')} /></Field></div>
      <h3>{L('Required skills', 'المهارات المطلوبة')}{miss('skills', !f.skills.length)}</h3><SkillEditor skills={f.skills} onChange={(s) => set('skills', s)} />
      <div className="row wrapx"><Btn v="secondary" onClick={analyze}><Icon n="spark" size={16} /> {L('Analyze requirements', 'حلّل المتطلبات')}</Btn><Btn onClick={publish}>{L('Publish job', 'انشر الوظيفة')}</Btn></div>
    </div>
    {analyzed && <div className="card"><h3><Icon n="spark" /> {L('AI review of your listing', 'مراجعة الذكاء الاصطناعي للإعلان')}</h3><ul className="why">{checks.map((c, i) => <li key={i}>{B(c)}</li>)}</ul>
      <h3>{L('Candidates who would match today', 'مرشحين هيتوافقوا دلوقتي')}</h3>{top.map(({ c, m }) => <div className="row mini" key={c.id}><Avatar p={c} size={32} /><span className="grow">{B(c.name)} <small className="muted">{c.title}</small></span><Score n={m.score} size={40} /></div>)}<DemoNote /></div>}
  </div>;
}

export function Applicants({ jobId }: { jobId?: string }) {
  const { db, nav, me } = useApp(); const { L, B } = useL(); const co = useMyCompany();
  const jobs = db.jobs.filter((j: any) => j.companyId === co.id); const [jf, setJf] = useState(jobId || ''); const [sf, setSf] = useState('');
  const apps = db.applications.filter((a: any) => jobs.some((j: any) => j.id === a.jobId) && (!jf || a.jobId === jf) && (!sf || a.stage === sf));
  return <div className="wrap sec"><DashTabs items={employerTabs(L)} cur="applicants" /><h1 className="h1">{L('Applications', 'التقديمات')}</h1>
    <div className="row wrapx filters-inline"><select value={jf} onChange={(e) => setJf(e.target.value)} aria-label="job"><option value="">{L('All jobs', 'كل الوظايف')}</option>{jobs.map((j: any) => <option key={j.id} value={j.id}>{B(j.title)}</option>)}</select>
      <select value={sf} onChange={(e) => setSf(e.target.value)} aria-label="stage"><option value="">{L('All stages', 'كل المراحل')}</option>{STAGES.map((s) => <option key={s} value={s}>{B(STAGE_LABEL[s])}</option>)}</select></div>
    {apps.length ? <div className="list">{apps.map((a: any) => { const c = db.profiles[a.userId]; const j = db.jobs.find((x: any) => x.id === a.jobId); if (!c || !j) return null; const m = matchScore(c, j); return <article className="card job static" key={a.id}>
      <Avatar p={c} /><div className="grow"><h3 className="link" onClick={() => nav({ name: 'candidate', id: c.id, q: j.id })}>{B(c.name)}</h3><p className="muted">{B(j.title)} · {ago(a.createdAt, L)}</p>{a.note && <p className="small">“{a.note}”</p>}
        <div className="row wrapx"><select value={a.stage} onChange={(e) => actions.setStage(a.id, e.target.value)} aria-label="stage">{STAGES.map((s) => <option key={s} value={s}>{B(STAGE_LABEL[s])}</option>)}</select>
          <Btn v="secondary" sm onClick={() => nav({ name: 'candidate', id: c.id, q: j.id })}>{L('Profile', 'الملف')}</Btn></div></div><Score n={m.score} /></article>; })}</div> : <Empty>{L('No applications match.', 'مفيش تقديمات مطابقة.')}</Empty>}
    <DemoNote />
  </div>;
}

export function Candidates({ q0 }: { q0?: string }) {
  const { db } = useApp(); const { L, B, ar } = useL(); const co = useMyCompany();
  const jobs = co ? db.jobs.filter((j: any) => j.companyId === co.id) : [];
  const [q, setQ] = useState(q0 || ''); const [city, setCity] = useState(''); const [yrs, setYrs] = useState(0); const [mode, setMode] = useState(''); const [jid, setJid] = useState(''); 
  const job = jobs.find((j: any) => j.id === jid);
  const rows = seekers(db).filter((c) => { const s = q.toLowerCase().trim(); return (!s || [B(c.name), c.title, B(c.headline), ...c.skills].join(' ').toLowerCase().includes(s)) && (!city || c.city === city) && c.years >= yrs && (!mode || c.mode === mode); }).map((c) => ({ c, m: job ? matchScore(c, job) : null })).sort((a, b) => (b.m?.score || 0) - (a.m?.score || 0));
  return <div className="wrap sec"><DashTabs items={employerTabs(L)} cur="candidates" /><h1 className="h1">{L('Candidate search', 'البحث عن مرشحين')}</h1>
    <div className="filters card"><div className="searchbar light"><Icon n="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('Name, title or skill', 'الاسم أو المسمى أو المهارة')} aria-label="search" /></div>
      <div className="grid4">
        <Field label={L('City', 'المدينة')}><select value={city} onChange={(e) => setCity(e.target.value)}><option value="">{L('Any', 'أي مدينة')}</option>{Object.keys(CITIES).map((c) => <option key={c} value={c}>{ar ? CITIES[c].ar : CITIES[c].en}</option>)}</select></Field>
        <Field label={L('Min. experience', 'أقل خبرة')}><select value={yrs} onChange={(e) => setYrs(+e.target.value)}>{[0, 1, 2, 3, 5].map((n) => <option key={n} value={n}>{n ? L(`${n}+ years`, `${n}+ سنين`) : L('Any', 'أي خبرة')}</option>)}</select></Field>
        <Field label={L('Work mode', 'نظام العمل')}><select value={mode} onChange={(e) => setMode(e.target.value)}><option value="">{L('Any', 'أي نظام')}</option>{Object.keys(MODES).map((c) => <option key={c} value={c}>{ar ? MODES[c].ar : MODES[c].en}</option>)}</select></Field>
        <Field label={L('Rank for job', 'رتّب حسب وظيفة')}><select value={jid} onChange={(e) => setJid(e.target.value)}><option value="">{L('No ranking', 'بدون ترتيب')}</option>{jobs.map((j: any) => <option key={j.id} value={j.id}>{B(j.title)}</option>)}</select></Field></div></div>
    <p className="muted">{L(`${rows.length} candidates`, `${rows.length} مرشح`)}</p>
    <div className="list">{rows.length ? rows.map(({ c, m }) => <CandidateCard key={c.id} c={c} m={m} jobId={jid} />) : <Empty>{L('No candidates match.', 'مفيش مرشحين مطابقين.')}</Empty>}</div>
    {job && <DemoNote />}
  </div>;
}

export function CompanyEdit() {
  const { db, toast } = useApp(); const { L, B } = useL(); const co = useMyCompany();
  const [f, setF] = useState<any>({ ...co, industryT: B(co.industry), aboutT: B(co.about) }); const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  return <div className="wrap sec"><DashTabs items={employerTabs(L)} cur="company" /><h1 className="h1">{L('Company profile', 'ملف الشركة')}</h1>
    <div className="card"><div className="row"><CoMark c={f} size={64} /><div>{co.verified ? <Tag tone="ok">{L(live ? 'Verified' : 'Verified (demo)', live ? 'موثّقة' : 'موثّقة (تجريبي)')}</Tag> : <Tag>{L('Not verified', 'غير موثّقة')}</Tag>}<p className="small muted">{co.type === 'company' ? L('Company', 'شركة') : L('Individual recruiter', 'مسؤول توظيف فرد')}</p></div></div>
      <div className="grid2"><Field label={L('Name', 'الاسم')}><input value={f.name} onChange={(e) => set('name', e.target.value)} /></Field><Field label={L('Industry', 'المجال')}><input value={f.industryT} onChange={(e) => set('industryT', e.target.value)} /></Field>
        <Field label={L('Size (employees)', 'الحجم (موظفين)')}><input value={f.size} onChange={(e) => set('size', e.target.value)} /></Field><Field label={L('Website', 'الموقع')}><input value={f.website} onChange={(e) => set('website', e.target.value)} dir="ltr" /></Field>
        <Field label={L('City', 'المدينة')}><select value={f.city} onChange={(e) => set('city', e.target.value)}>{Object.keys(CITIES).map((c) => <option key={c} value={c}>{CITIES[c].en}</option>)}</select></Field></div>
      <Field label={L('About', 'نبذة')}><textarea rows={3} value={f.aboutT} onChange={(e) => set('aboutT', e.target.value)} /></Field>
      <Btn onClick={() => { actions.saveCompany(co.id, { name: f.name, industry: { en: f.industryT, ar: f.industryT }, about: { en: f.aboutT, ar: f.aboutT }, size: f.size, website: f.website, city: f.city }); toast(L('Company saved.', 'اتحفظت بيانات الشركة.')); }}>{L('Save', 'احفظ')}</Btn></div>
    <DeleteAccount />
  </div>;
}

export function CandidateProfile({ id, jobId }: { id: string; jobId?: string }) {
  const { db, me, nav, toast } = useApp(); const { L, B, ar } = useL();
  const c = db.profiles[id]; const isEmp = me?.role === 'employer'; const co = isEmp ? db.companies.find((x: any) => x.ownerId === me.id) : null;
  const jobs = co ? db.jobs.filter((j: any) => j.companyId === co.id) : [];
  const [jid, setJid] = useState(jobId || jobs[0]?.id || ''); const [msg, setMsg] = useState(''); const [inv, setInv] = useState(false); const [d, setD] = useState({ date: '', time: '11:00', mode: 'video' });
  if (!c) return <div className="wrap sec"><Empty>{L('Candidate not found.', 'المرشح مش موجود.')}</Empty></div>;
  const job = db.jobs.find((j: any) => j.id === jid); const m = job ? matchScore(c, job) : null;
  const send = () => { if (!msg.trim()) return; const cid = actions.send(null, me.id, c.userId, msg, jid); setMsg(''); toast(L('Message sent.', 'اتبعتت الرسالة.')); nav({ name: 'messages', id: cid }); };
  const invite = () => { if (!d.date) return toast(L('Pick a date.', 'اختار تاريخ.')); const cid = actions.send(null, me.id, c.userId, L(`Interview invitation for ${job ? job.title.en : 'a role'}`, `دعوة لمقابلة ${job ? job.title.ar : ''}`), jid, { ...d, jobTitle: job ? job.title : null }); toast(L('Invitation sent.', 'اتبعتت الدعوة.')); nav({ name: 'messages', id: cid }); };
  return <div className="wrap sec two-col">
    <div>
      <a className="back" onClick={() => nav(isEmp ? { name: 'candidates' } : { name: 'dash' })}>← {L('Back', 'رجوع')}</a>
      <div className="card"><div className="row top"><Avatar p={c} size={84} /><div><h1 className="h1 tight">{B(c.name)}</h1><p className="muted">{B(c.headline) || c.title}</p><p className="small"><Icon n="pin" size={14} /> {cityName(c.city, ar)} · {modeName(c.mode, ar)} · {L(`${c.years} years`, `${c.years} سنين خبرة`)}</p></div></div>
        {B(c.about) && <p>{B(c.about)}</p>}<h3>{L('Skills', 'المهارات')}</h3><SkillChips skills={c.skills} matched={m ? m.matched : undefined} />
        <h3>{L('Experience', 'الخبرة')}</h3>{c.experience.length ? c.experience.map((e: any, i: number) => <p key={i}><b>{e.role}</b> · {e.company} <span className="muted small">({e.period})</span><br /><span className="small">{e.desc}</span></p>) : <p className="muted">—</p>}
        <h3>{L('Education', 'التعليم')}</h3>{c.education.length ? c.education.map((e: any, i: number) => <p key={i}><b>{e.degree}</b> · {e.school} <span className="muted small">({e.year})</span></p>) : <p className="muted">—</p>}
      </div>
      <div className="card"><h3><Icon n="file" /> {L('CV preview', 'معاينة السيرة')}</h3>
        <div className="cv-paper" dir="ltr"><h4>{c.name.en}</h4><p>{c.title} · {c.city}</p><hr /><b>Skills</b><p>{c.skills.join(' · ')}</p><b>Experience</b>{c.experience.map((e: any, i: number) => <p key={i}>{e.role}, {e.company} ({e.period})<br />{e.desc}</p>)}<b>Education</b>{c.education.map((e: any, i: number) => <p key={i}>{e.degree}, {e.school} ({e.year})</p>)}</div>
        <p className="small muted">{c.cv ? `${c.cv.name} · ` : ''}{live ? (c.cv?.path ? <a onClick={async () => { const u = await cvLink(c.cv.path); if (u) window.open(u, '_blank', 'noopener'); }}>{L('Download CV file', 'نزّل ملف السيرة')}</a> : L('No CV file uploaded.', 'مفيش ملف سيرة مرفوع.')) : L('Preview is generated from the profile (demo). The original file is not stored on a server.', 'المعاينة متولدة من الملف الشخصي (تجريبي). الملف الأصلي مش متخزن على سيرفر.')}</p></div>
    </div>
    <aside className="side"><div className="card sticky">
      {isEmp ? <>
        <Field label={L('Compare with job', 'قارن مع وظيفة')}><select value={jid} onChange={(e) => setJid(e.target.value)}><option value="">—</option>{jobs.map((j: any) => <option key={j.id} value={j.id}>{B(j.title)}</option>)}</select></Field>
        {m && <><div className="row"><Score n={m.score} size={72} /><div><b>{L(live ? 'Match' : 'Demo match', live ? 'توافق' : 'توافق تجريبي')}</b><p className="muted small">{L('Not a hiring probability.', 'مش احتمال توظيف.')}</p></div></div>
          <ul className="why">{m.why.map((w, i) => <li key={i}>{B(w)}</li>)}</ul>{m.missing.length > 0 && <><b>{L('Missing skills', 'مهارات ناقصة')}</b><SkillChips skills={m.missing} matched={[]} /></>}</>}
        <h3>{L('Contact', 'تواصل')}</h3>
        <textarea rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={L('Write a message…', 'اكتب رسالة…')} /><Btn full onClick={send}>{L('Send message', 'ابعت رسالة')}</Btn>
        <Btn v="secondary" full onClick={() => setInv(!inv)}><Icon n="cal" size={16} /> {L('Invite to interview', 'ادعُه لمقابلة')}</Btn>
        {inv && <div className="sub-card"><div className="grid2"><Field label={L('Date', 'التاريخ')}><input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field><Field label={L('Time', 'الوقت')}><input type="time" value={d.time} onChange={(e) => setD({ ...d, time: e.target.value })} /></Field></div>
          <Field label={L('Format', 'الشكل')}><select value={d.mode} onChange={(e) => setD({ ...d, mode: e.target.value })}><option value="video">{L('Video call', 'مكالمة فيديو')}</option><option value="office">{L('At the office', 'في المكتب')}</option><option value="phone">{L('Phone', 'تليفون')}</option></select></Field><Btn full onClick={invite}>{L('Send invitation', 'ابعت الدعوة')}</Btn></div>}
        <p className="small muted">{L(live ? 'Messages are stored on the server and visible to the two people in the conversation.' : 'Messages stay in this browser (demo).', live ? 'الرسائل متخزنة على السيرفر وبيشوفها طرفي المحادثة.' : 'الرسائل بتفضل في المتصفح ده (تجريبي).')}</p>
      </> : <p className="muted">{L('Log in as an employer to compare and contact this candidate.', 'سجّل دخول كصاحب عمل عشان تقارن وتتواصل مع المرشح ده.')}</p>}
    </div></aside>
  </div>;
}
