import React, { useRef, useState } from 'react';
import { CITIES, MODES, SKILLS, STAGES, STAGE_LABEL, TYPES } from './data';
import { actions } from './store';
import { matchScore, rankMatch, profileCompletion } from './match';
import { aiActive, analyzeCv } from './ai';
import { live } from './store';
import { uploadAvatar, uploadCv } from './remote';
import { Avatar, Btn, CityInput, ConsentLine, DeleteAccount, DemoNote, Empty, Field, Icon, Score, SkillChips, Tag, ago, useApp, useL } from './ui';
import { JobCard, coOf } from './pub';

export function SkillEditor({ skills, onChange }: { skills: string[]; onChange: (s: string[]) => void }) {
  const { L } = useL(); const [v, setV] = useState('');
  const add = (s: string) => { const t = s.trim(); if (t && !skills.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...skills, t]); setV(''); };
  return <div>
    <div className="chips">{skills.map((s) => <span className="tag edit" key={s}>{s}<button type="button" aria-label="remove" onClick={() => onChange(skills.filter((x) => x !== s))}>×</button></span>)}</div>
    <div className="row"><input list="skill-list" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(v); } }} placeholder={L('Add a skill', 'ضيف مهارة')} /><datalist id="skill-list">{SKILLS.map((s) => <option key={s} value={s} />)}</datalist><Btn v="secondary" sm onClick={() => add(v)}>{L('Add', 'ضيف')}</Btn></div>
  </div>;
}

export function DashTabs({ items, cur }: { items: [string, string, string?][]; cur: string }) {
  const { nav, db, me } = useApp(); const { L } = useL();
  const unreadMsgs = 0; void unreadMsgs;
  return <nav className="tabs" aria-label="dashboard">{items.map(([k, label]) => <a key={k} className={cur === k ? 'on' : ''} onClick={() => nav({ name: k })}>{label}</a>)}</nav>;
}
export const seekerTabs = (L: any): [string, string][] => [['dash', L('Overview', 'نظرة عامة')], ['cv', L('CV & AI analysis', 'السيرة والتحليل')], ['profile', L('Profile', 'الملف')], ['jobs', L('Jobs', 'الوظايف')], ['applications', L('Applications', 'تقديماتي')], ['messages', L('Messages', 'الرسائل')]];

export function Seeker({ route }: any) {
  const { db, me, nav } = useApp(); const { L, B, ar } = useL();
  const p = db.profiles[me.id]; const pc = profileCompletion(p);
  const open = db.jobs.filter((j: any) => j.status === 'open');
  const recs = open.map((j: any) => ({ j, m: matchScore(p, j) })).sort(rankMatch).slice(0, 4);
  const apps = db.applications.filter((a: any) => a.userId === me.id).slice(0, 4);
  const notes = db.notifications.filter((n: any) => n.userId === me.id).slice(0, 5);
  return <div className="wrap sec">
    <DashTabs items={seekerTabs(L)} cur="dash" />
    <h1 className="h1">{L(`Welcome, ${p.name.en.split(' ')[0] || ''}`, `أهلاً، ${(p.name.ar || p.name.en).split(' ')[0] || ''}`)}</h1>
    <div className="grid3">
      <div className="card"><h3>{L('Profile completion', 'اكتمال الملف')}</h3><div className="progress"><i style={{ width: pc.pct + '%' }} /></div><p><b>{pc.pct}%</b></p>
        {pc.todo.slice(0, 3).map((t, i) => <p key={i} className="small muted">• {B(t)}</p>)}<Btn v="secondary" sm onClick={() => nav({ name: 'profile' })}>{L('Edit profile', 'عدّل الملف')}</Btn></div>
      <div className="card"><h3>{L('Your CV', 'سيرتك الذاتية')}</h3>
        {p.cv ? <><p><Icon n="file" /> {p.cv.name}</p><SkillChips skills={p.skills.slice(0, 6)} /><p className="small muted">{p.cv.ai ? L('Extracted by AI. Review it.', 'استخراج بالذكاء الاصطناعي. راجعه.') : L('Basic extraction. Review it.', 'استخراج بسيط. راجعه.')}</p><Btn v="secondary" sm onClick={() => nav({ name: 'cv' })}>{L('View analysis', 'شوف التحليل')}</Btn></>
          : <><p className="muted">{L('Upload your CV and we analyze it in seconds.', 'ارفع سيرتك وهنحلّلها في ثواني.')}</p><Btn onClick={() => nav({ name: 'cv' })}><Icon n="upload" size={16} /> {L('Upload CV', 'ارفع السيرة')}</Btn></>}</div>
      <div className="card"><h3>{L('Notifications', 'الإشعارات')}</h3>{notes.length ? notes.map((n: any) => <p key={n.id} className={'note' + (n.read ? '' : ' unread')} onClick={() => n.link && nav(n.link)}>{B(n.text)}<small>{ago(n.ts, L)}</small></p>) : <p className="muted">{L('Nothing yet.', 'مفيش حاجة لسه.')}</p>}</div>
    </div>
    <div className="sec-head"><h2>{L('Recommended jobs', 'وظايف مرشحة ليك')}</h2><Btn v="ghost" onClick={() => nav({ name: 'jobs' })}>{L('Browse all', 'تصفح الكل')}</Btn></div>
    <div className="list">{recs.map(({ j }: any) => <JobCard key={j.id} j={j} profile={p} onOpen={(id: string) => nav({ name: 'job', id })} />)}</div>
    <DemoNote />
    <div className="sec-head"><h2>{L('Recent applications', 'آخر التقديمات')}</h2><Btn v="ghost" onClick={() => nav({ name: 'applications' })}>{L('All', 'الكل')}</Btn></div>
    {apps.length ? <div className="list">{apps.map((a: any) => <AppRow key={a.id} a={a} />)}</div> : <Empty>{L('You have not applied yet. Open a recommended job and press Apply.', 'لسه ما قدّمتش. افتح وظيفة مرشحة واضغط قدّم.')}</Empty>}
  </div>;
}

function AppRow({ a }: any) {
  const { db, nav } = useApp(); const { L, B } = useL(); const j = db.jobs.find((x: any) => x.id === a.jobId); if (!j) return null; const co = coOf(db, j);
  const idx = STAGES.indexOf(a.stage);
  return <article className="card app" onClick={() => nav({ name: 'job', id: j.id })}>
    <div className="grow"><h3>{B(j.title)}</h3><p className="muted">{co.name} · {ago(a.createdAt, L)}</p>
      <div className="stages">{STAGES.filter((s) => s !== 'rejected').map((s, i) => <span key={s} className={(a.stage !== 'rejected' && i <= idx ? 'done ' : '') + (a.stage === s ? 'cur' : '')}>{B(STAGE_LABEL[s])}</span>)}</div>
      {a.stage === 'rejected' && <Tag tone="miss">{B(STAGE_LABEL.rejected)}</Tag>}</div>
  </article>;
}
export function Applications() {
  const { db, me } = useApp(); const { L } = useL();
  const apps = db.applications.filter((a: any) => a.userId === me.id);
  return <div className="wrap sec"><DashTabs items={seekerTabs(L)} cur="applications" /><h1 className="h1">{L('Application tracker', 'متابعة التقديمات')}</h1>
    {apps.length ? <div className="list">{apps.map((a: any) => <AppRow key={a.id} a={a} />)}</div> : <Empty>{L('No applications yet.', 'مفيش تقديمات لسه.')}</Empty>}</div>;
}

export function CvPage() {
  const { db, me, toast, nav } = useApp(); const { L, B } = useL(); const p = db.profiles[me.id];
  const ref = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(-1); const [err, setErr] = useState(''); const [drag, setDrag] = useState(false);
  const steps = [L('Reading file', 'قراءة الملف'), L('Extracting skills', 'استخراج المهارات'), L('Extracting education & experience', 'استخراج التعليم والخبرة'), L('Finding matching jobs', 'البحث عن وظايف مناسبة')];
  async function handle(file?: File) {
    if (!file) return; setErr('');
    const ok = /\.(pdf|docx)$/i.test(file.name); if (!ok) return setErr(L('Please upload a PDF or DOCX file.', 'من فضلك ارفع ملف PDF أو DOCX.'));
    if (file.size > 5 * 1024 * 1024) return setErr(L('File is larger than 5 MB.', 'الملف أكبر من ٥ ميجا.'));
    const res: any = await analyzeCv(file, p.title);
    if (res.unreadable) return setErr(L('We could not read this file, so nothing was filled in. Upload a PDF, or type your skills and years in your profile yourself.', 'مقدرناش نقرا الملف ده، فمحطّناش أي حاجة. ارفع PDF، أو اكتب مهاراتك وسنين خبرتك بنفسك في ملفك.'));
    let path = ''; if (live) { try { path = await uploadCv(me.id, file); } catch { return setErr(L('Upload failed. Try again.', 'الرفع فشل. جرّب تاني.')); } }
    for (let i = 0; i < steps.length; i++) { setBusy(i); await new Promise((r) => setTimeout(r, 650)); }
    const merged = Array.from(new Set([...p.skills, ...res.skills]));
    actions.saveProfile(me.id, { cv: { name: file.name, size: file.size, analyzedAt: Date.now(), demo: !res.ai, ai: !!res.ai, path, scanned: res.scanned }, skills: merged, years: p.years || res.years, education: p.education.length ? p.education : res.education, experience: p.experience.length ? p.experience : res.experience });
    setBusy(-1); toast(res.ai ? L('CV analyzed by AI. Review the results below.', 'الذكاء الاصطناعي حلل السيرة. راجع النتائج تحت.') : L('CV analyzed (rule-based). Review the results below.', 'تم تحليل السيرة (بقواعد بسيطة). راجع النتائج تحت.'));
  }
  const top = db.jobs.filter((j: any) => j.status === 'open').map((j: any) => ({ j, m: matchScore(p, j) })).sort(rankMatch).slice(0, 3);
  return <div className="wrap sec"><DashTabs items={seekerTabs(L)} cur="cv" />
    <h1 className="h1">{L('Upload your CV', 'ارفع سيرتك الذاتية')}</h1>
    <div className={'drop' + (drag ? ' on' : '')} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files[0]); }}>
      <Icon n="upload" size={32} /><b>{L('Drop your CV here', 'اسحب سيرتك هنا')}</b><span className="muted">{L('PDF or DOCX, up to 5 MB', 'PDF أو DOCX، لحد ٥ ميجا')}</span>
      <input ref={ref} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={(e) => { handle(e.target.files?.[0]); e.target.value = ''; }} />
      <Btn onClick={() => ref.current?.click()}>{L('Choose file', 'اختار ملف')}</Btn>
    </div>
    {err && <p className="err" role="alert">{err}</p>}
    {busy >= 0 && <div className="card"><h3><Icon n="spark" /> {L('AI is analyzing your CV', 'الذكاء الاصطناعي بيحلل سيرتك')}</h3><ul className="progress-list">{steps.map((s, i) => <li key={i} className={i < busy ? 'done' : i === busy ? 'cur' : ''}>{i < busy ? '✓' : i === busy ? '…' : '○'} {s}</li>)}</ul></div>}
    {aiActive() ? <><ConsentLine /><p className="muted small">{L('Your file is stored privately and shown only to you and to employers you apply to. AI can be wrong: always review and edit.', 'ملفك متخزن بشكل خاص ومش بيظهر غير ليك ولأصحاب العمل اللي بتقدم عندهم. الذكاء الاصطناعي ممكن يغلط: راجع وعدّل دايماً.')}</p></> : <DemoNote>{live ? L('Rule-based analysis: your file is stored privately. We read the readable text and list only the skills and years it actually states. If we cannot read it, we say so and ask you to type them. Always review and edit.', 'تحليل بقواعد بسيطة: ملفك بيتخزن بشكل خاص، وبنقرا النص المقروء وبنحط المهارات والسنين اللي مكتوبة فيه بالظبط. ولو مقدرناش نقراه بنقولك ونطلب منك تكتبهم. راجع وعدّل دايماً.') : L('Demo analysis: your file never leaves this browser. We read any readable text and list only the skills and years it states, or tell you we could not read it. Nothing is made up. Always review and edit.', 'تحليل تجريبي: ملفك مش بيخرج من المتصفح. بنقرا أي نص مقروء وبنحط المهارات والسنين المكتوبة فيه بس، أو بنقولك مقدرناش نقراه. مفيش حاجة بتتخمّن. راجع وعدّل دايماً.')}</DemoNote>}
    {p.cv && busy < 0 && <>
      <div className="card"><div className="row between"><h3><Icon n="file" /> {p.cv.name}</h3><span className="muted small">{Math.max(1, Math.round(p.cv.size / 1024))} KB · {ago(p.cv.analyzedAt, L)}</span></div>
        <h3>{L('Skills found', 'المهارات المستخرجة')}</h3><SkillEditorBound id={me.id} />
        <div className="grid2"><div><h3>{L('Experience', 'الخبرة')}</h3>{p.experience.map((e: any, i: number) => <p key={i}><b>{e.role}</b> · {e.company}<br /><span className="muted small">{e.period}</span></p>)}</div>
          <div><h3>{L('Education', 'التعليم')}</h3>{p.education.map((e: any, i: number) => <p key={i}><b>{e.degree}</b><br /><span className="muted small">{e.school} · {e.year}</span></p>)}</div></div>
        <Btn v="secondary" sm onClick={() => nav({ name: 'profile' })}>{L('Edit details in profile', 'عدّل التفاصيل في الملف')}</Btn></div>
      <div className="sec-head"><h2>{L('Jobs that match your CV', 'وظايف مناسبة لسيرتك')}</h2></div>
      <div className="list">{top.map(({ j }: any) => <JobCard key={j.id} j={j} profile={p} onOpen={(id: string) => nav({ name: 'job', id })} />)}</div>
      <DemoNote />
    </>}
  </div>;
}
function SkillEditorBound({ id }: { id: string }) { const { db } = useApp(); return <SkillEditor skills={db.profiles[id].skills} onChange={(s) => actions.saveProfile(id, { skills: s })} />; }

export function ProfileEdit() {
  const { db, me, toast } = useApp(); const { L, B, ar } = useL();
  const p0 = db.profiles[me.id]; const [p, setP] = useState<any>(() => ({ ...p0, nameT: B(p0.name), headT: B(p0.headline), aboutT: B(p0.about) }));
  const set = (k: string, v: any) => setP((x: any) => ({ ...x, [k]: v }));
  const ph = useRef<HTMLInputElement>(null);
  function photo(f?: File) { if (!f) return; if (!/^image\//.test(f.type) || f.size > 700 * 1024) return toast(L('Use an image under 700 KB.', 'استخدم صورة أقل من ٧٠٠ كيلوبايت.')); if (live) { uploadAvatar(me.id, f).then((u) => set('photo', u), () => toast(L('Upload failed. Try again.', 'الرفع فشل. جرّب تاني.'))); return; } const r = new FileReader(); r.onload = () => set('photo', r.result); r.readAsDataURL(f); }
  const save = () => { actions.saveProfile(me.id, { name: { en: p.nameT, ar: p.nameT }, headline: { en: p.headT, ar: p.headT }, about: { en: p.aboutT, ar: p.aboutT }, title: p.title, city: p.city, years: +p.years || 0, skills: p.skills, salary: +p.salary || 0, mode: p.mode, type: p.type, photo: p.photo, education: p.education, experience: p.experience, openToWork: p.openToWork }); toast(L('Profile saved.', 'اتحفظ الملف.')); };
  const upd = (key: 'education' | 'experience', i: number, k: string, v: string) => set(key, p[key].map((x: any, n: number) => (n === i ? { ...x, [k]: v } : x)));
  return <div className="wrap sec"><DashTabs items={seekerTabs(L)} cur="profile" /><h1 className="h1">{L('Your profile', 'ملفك الشخصي')}</h1>
    <div className="card">
      <div className="row"><Avatar p={{ name: { en: p.nameT, ar: p.nameT }, photo: p.photo }} size={72} /><div><Btn v="secondary" sm onClick={() => ph.current?.click()}>{L('Change photo', 'غيّر الصورة')}</Btn>{p.photo && <Btn v="ghost" sm onClick={() => set('photo', '')}>{L('Remove', 'شيل')}</Btn>}<input ref={ph} type="file" accept="image/*" hidden onChange={(e) => photo(e.target.files?.[0])} /></div></div>
      <div className="grid2"><Field label={L('Full name', 'الاسم')}><input value={p.nameT} onChange={(e) => set('nameT', e.target.value)} /></Field><Field label={L('Headline', 'العنوان المختصر')}><input value={p.headT} onChange={(e) => set('headT', e.target.value)} /></Field></div>
      <Field label={L('About you', 'نبذة عنك')}><textarea rows={3} value={p.aboutT} onChange={(e) => set('aboutT', e.target.value)} /></Field>
    </div>
    <div className="card"><h3>{L('Job preferences', 'تفضيلات الوظيفة')}</h3>
      <div className="grid3"><Field label={L('Desired job title', 'المسمى المطلوب')}><input value={p.title} onChange={(e) => set('title', e.target.value)} dir="auto" /></Field>
        <Field label={L('Expected salary (EGP / month)', 'المرتب المتوقع (جنيه / شهر)')}><input type="number" min="0" step="500" value={p.salary} onChange={(e) => set('salary', e.target.value)} /></Field>
        <Field label={L('Years of experience', 'سنين الخبرة')}><input type="number" min="0" max="40" value={p.years} onChange={(e) => set('years', e.target.value)} /></Field>
        <Field label={L('City', 'المدينة')}><CityInput value={p.city} onChange={(v) => set('city', v)} /></Field>
        <Field label={L('Work mode', 'نظام العمل')}><select value={p.mode} onChange={(e) => set('mode', e.target.value)}>{Object.keys(MODES).map((c) => <option key={c} value={c}>{ar ? MODES[c].ar : MODES[c].en}</option>)}</select></Field>
        <Field label={L('Job type', 'نوع الوظيفة')}><select value={p.type} onChange={(e) => set('type', e.target.value)}>{Object.keys(TYPES).map((c) => <option key={c} value={c}>{ar ? TYPES[c].ar : TYPES[c].en}</option>)}</select></Field></div>
      <label className="check"><input type="checkbox" checked={p.openToWork} onChange={(e) => set('openToWork', e.target.checked)} /> {L('Visible to employers (open to work)', 'ظاهر لأصحاب العمل (متاح للعمل)')}</label>
    </div>
    <div className="card"><h3>{L('Skills', 'المهارات')}</h3><SkillEditor skills={p.skills} onChange={(s) => set('skills', s)} /></div>
    <div className="card"><div className="row between"><h3>{L('Experience', 'الخبرة')}</h3><Btn v="secondary" sm onClick={() => set('experience', [...p.experience, { role: '', company: '', period: '', desc: '' }])}>{L('Add', 'ضيف')}</Btn></div>
      {p.experience.map((e: any, i: number) => <div className="sub-card" key={i}><div className="grid3"><Field label={L('Role', 'الدور')}><input value={e.role} onChange={(x) => upd('experience', i, 'role', x.target.value)} /></Field><Field label={L('Company', 'الشركة')}><input value={e.company} onChange={(x) => upd('experience', i, 'company', x.target.value)} /></Field><Field label={L('Period', 'الفترة')}><input value={e.period} onChange={(x) => upd('experience', i, 'period', x.target.value)} /></Field></div><Field label={L('What you did', 'عملت إيه')}><input value={e.desc} onChange={(x) => upd('experience', i, 'desc', x.target.value)} /></Field><Btn v="ghost" sm onClick={() => set('experience', p.experience.filter((_: any, n: number) => n !== i))}>{L('Remove', 'شيل')}</Btn></div>)}</div>
    <div className="card"><div className="row between"><h3>{L('Education', 'التعليم')}</h3><Btn v="secondary" sm onClick={() => set('education', [...p.education, { degree: '', school: '', year: '' }])}>{L('Add', 'ضيف')}</Btn></div>
      {p.education.map((e: any, i: number) => <div className="sub-card" key={i}><div className="grid3"><Field label={L('Degree', 'الدرجة')}><input value={e.degree} onChange={(x) => upd('education', i, 'degree', x.target.value)} /></Field><Field label={L('School', 'الجامعة')}><input value={e.school} onChange={(x) => upd('education', i, 'school', x.target.value)} /></Field><Field label={L('Year', 'السنة')}><input value={e.year} onChange={(x) => upd('education', i, 'year', x.target.value)} /></Field></div><Btn v="ghost" sm onClick={() => set('education', p.education.filter((_: any, n: number) => n !== i))}>{L('Remove', 'شيل')}</Btn></div>)}</div>
    <div className="savebar"><Btn onClick={save}>{L('Save profile', 'احفظ الملف')}</Btn></div>
    <DeleteAccount />
  </div>;
}
