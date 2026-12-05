import React, { useMemo, useState } from 'react';
import { CITIES, MODES, SKILLS, TYPES } from './data';
import { actions, live } from './store';
import { matchScore, normCity, scoreTone, rankMatch } from './match';
import { aiActive, explainMatch } from './ai';
import { Avatar, Btn, CoMark, DemoNote, Empty, Field, Icon, Score, SkillChips, Tag, ago, cityName, modeName, money, salaryText, typeName, useApp, useL } from './ui';

export const coOf = (db: any, j: any) => db.companies.find((c: any) => c.id === j.companyId) || { name: '?', hue: 215 };

export function JobCard({ j, profile, onOpen }: any) {
  const { db } = useApp(); const { L, B, ar } = useL(); const co = coOf(db, j);
  const m = profile ? matchScore(profile, j) : null;
  return <article className="card job" onClick={() => onOpen(j.id)} tabIndex={0} role="button" onKeyDown={(e) => e.key === 'Enter' && onOpen(j.id)}>
    <CoMark c={co} />
    <div className="grow">
      <h3>{B(j.title)}</h3>
      <p className="muted">{co.name}{co.verified ? ` · ${L(live ? 'Verified' : 'Verified (demo)', live ? 'موثّقة' : 'موثّقة (تجريبي)')}` : ''}</p>
      <div className="meta"><span><Icon n="pin" size={14} /> {cityName(j.city, ar)}</span><span>{modeName(j.mode, ar)}</span><span>{typeName(j.type, ar)}</span>{(j.salaryMin || j.salaryMax) ? <span>{money(j.salaryMin)}-{money(j.salaryMax)}</span> : null}</div>
      <SkillChips skills={j.skills.slice(0, 4)} matched={m ? m.matched : undefined} />
    </div>
    {m && <Score n={m.score} />}
  </article>;
}

/* ---------- Landing ---------- */
function NewPlatform() {
  const { nav } = useApp(); const { L } = useL();
  return <div className="card" style={{ padding: 24, textAlign: 'center' }}>
    <h3>{L('Jobs are just starting to arrive', 'الوظايف لسه في بدايتها')}</h3>
    <p className="muted">{L('Mahara is new and the first companies are joining now, so there are no jobs posted yet. You do not have to wait: check your CV for free today, no account needed, and be ready when jobs appear.', 'مهارة لسه جديدة وأول الشركات بتنضم دلوقتي، فمفيش وظايف منشورة لسه. مش لازم تستنى: افحص سيرتك مجاناً دلوقتي من غير حساب، وتبقى جاهز أول ما الوظايف تظهر.')}</p>
    <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}><Btn onClick={() => nav({ name: 'cvcheck' })}>{L('Check my CV for free', 'افحص سيرتي مجاناً')}</Btn><Btn v="secondary" onClick={() => nav({ name: 'signup', kind: 'employer' })}>{L('I am hiring: post the first job', 'أنا بوظّف: انشر أول وظيفة')}</Btn></div>
  </div>;
}
export function Landing() {
  const { db, nav, me } = useApp(); const { L, B, ar } = useL();
  const [mode, setMode] = useState<'jobs' | 'cands'>('jobs'); const [q, setQ] = useState('');
  const open = db.jobs.filter((j: any) => j.status === 'open');
  const feat = open.filter((j: any) => j.featured);
  const [demoC, setDemoC] = useState('s1'); const [demoJ, setDemoJ] = useState('j1');
  const cList = (Object.values(db.profiles) as any[]).filter((p: any) => live || p.id === 'demo-seeker' || String(p.id).startsWith('s'));
  const cSel = cList.find((p: any) => (p.id === 'demo-seeker' ? 's1' : p.id) === demoC) || cList[0] || null;
  const job = db.jobs.find((j: any) => j.id === demoJ) || open[0] || null;
  const canDemo = !!(cSel && job);
  const m = matchScore(cSel, job);
  const go = () => nav({ name: mode === 'jobs' ? 'jobs' : 'candidates', q });
  const stats = [[`${open.length}`, live ? L('open jobs', 'وظيفة مفتوحة') : L(live ? 'open jobs' : 'open jobs (demo)', live ? 'وظيفة مفتوحة' : 'وظيفة مفتوحة (تجريبي)')], [`${db.companies.length}`, live ? L('companies', 'شركة') : L(live ? 'companies' : 'companies (demo)', live ? 'شركة' : 'شركة (تجريبي)')], [`${Object.keys(db.profiles).length}`, live ? L('candidate profiles', 'ملف مرشح') : L(live ? 'candidate profiles' : 'candidate profiles (demo)', live ? 'ملف مرشح' : 'ملف مرشح (تجريبي)')], ['5', L('factors in each score', 'عوامل في كل نسبة')]];
  return <div>
    <section className="hero">
      <div className="wrap hero-grid">
        <div>
          <span className="pill"><Icon n="spark" size={14} /> {live ? L('AI-assisted hiring', 'توظيف بمساعدة الذكاء الاصطناعي') : L('AI-assisted hiring · demo version', 'توظيف بمساعدة الذكاء الاصطناعي · نسخة تجريبية')}</span>
          <h1>{ar ? 'مستقبلك المهني.. الذكاء الاصطناعي يوصلك بالفرصة المناسبة.' : 'Your Career. Powered by AI.'}</h1>
          <p className="lead">{L('Upload your CV, see jobs ranked by how well you fit, and know exactly which skills to add. Employers get ranked candidates with reasons.', 'ارفع سيرتك الذاتية، وشوف الوظايف مترتبة حسب توافقك معاها، واعرف بالظبط أنهي مهارات تضيفها. وأصحاب العمل بيشوفوا مرشحين مترتبين بأسباب واضحة.')}</p>
          <div className="seg"><button className={mode === 'jobs' ? 'on' : ''} onClick={() => setMode('jobs')}>{L('Jobs', 'وظايف')}</button><button className={mode === 'cands' ? 'on' : ''} onClick={() => setMode('cands')}>{L('Candidates', 'مرشحين')}</button></div>
          <form className="searchbar" onSubmit={(e) => { e.preventDefault(); go(); }}>
            <Icon n="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={mode === 'jobs' ? L('Job title or skill, e.g. React', 'المسمى أو المهارة، مثلاً React') : L('Skill or title, e.g. Data Analyst', 'مهارة أو مسمى، مثلاً Data Analyst')} aria-label="search" />
            <Btn type="submit">{L('Search', 'ابحث')}</Btn>
          </form>
          <div className="cta-row">
            <Btn onClick={() => nav({ name: 'signup', kind: 'seeker' })}>{L('I am looking for a job', 'أنا بدور على شغل')} <Icon n="arrow" size={16} /></Btn>
            <Btn v="ghost-light" onClick={() => nav({ name: 'signup', kind: 'employer' })}>{L('I am hiring', 'أنا بوظّف')}</Btn>
            <Btn v="ghost-light" onClick={() => nav({ name: 'cvcheck' })}>{L('Free CV check', 'افحص سيرتك مجاناً')}</Btn>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="float c1"><Score n={95} size={64} /><div><b>Senior Frontend</b><small>{L('Example only', 'مثال فقط')}</small></div></div>
          <div className="float c2"><Score n={87} size={64} /><div><b>Data Analyst</b><small>{L('Example only', 'مثال فقط')}</small></div></div>
          <div className="float c3"><Score n={76} size={64} /><div><b>UX Designer</b><small>{L('Example only', 'مثال فقط')}</small></div></div>
        </div>
      </div>
    </section>

    <section className="wrap sec" id="how">
      <h2>{L('How it works', 'بتشتغل إزاي')}</h2>
      <div className="two">
        <div className="card">
          <h3>{L('Job seekers', 'للباحثين عن عمل')}</h3>
          <ol className="steps">{[[L('Upload your CV', 'ارفع سيرتك الذاتية'), L('PDF or DOCX. We pull out skills, education and experience (demo extraction).', 'PDF أو DOCX. بنستخرج المهارات والتعليم والخبرة (استخراج تجريبي).')], [L('AI analyzes it', 'التحليل'), L('You review and fix what was found.', 'بتراجع وتصلّح اللي اتلقى.')], [L('See matching jobs', 'شوف الوظايف المناسبة'), L('Ranked with reasons and missing skills.', 'مترتبة بأسباب والمهارات الناقصة.')], [L('Apply', 'قدّم'), L('One click, then track every stage.', 'بضغطة، وبعدين تابع كل مرحلة.')]].map(([t, d], i) => <li key={i}><b>{t}</b><span>{d}</span></li>)}</ol>
        </div>
        <div className="card">
          <h3>{L('Employers & recruiters', 'لأصحاب العمل والمسؤولين عن التوظيف')}</h3>
          <ol className="steps">{[[L('Publish a job', 'انشر وظيفة'), L('Skills, experience, salary, location.', 'المهارات والخبرة والمرتب والمكان.')], [L('AI reads the requirements', 'قراءة المتطلبات'), L('We suggest skills found in your description.', 'بنقترح المهارات الموجودة في وصفك.')], [L('See ranked candidates', 'شوف المرشحين مترتبين'), L('Each with a short explanation.', 'كل واحد بشرح مختصر.')], [L('Contact them', 'تواصل معاهم'), L('Message or send an interview invitation.', 'رسالة أو دعوة لمقابلة.')]].map(([t, d], i) => <li key={i}><b>{t}</b><span>{d}</span></li>)}</ol>
        </div>
      </div>
    </section>

    <section className="band" id="demo">
      <div className="wrap">
        <h2>{L('Try the matching', 'جرّب التوافق')}</h2>
        <p className="muted">{live ? L('Pick a candidate and a job. The score is computed in your browser from five visible factors.', 'اختار مرشح ووظيفة. النسبة بتتحسب في متصفحك من خمس عوامل ظاهرة.') : L('Pick a demo candidate and a job. The score is computed in your browser from five visible factors.', 'اختار مرشح تجريبي ووظيفة. النسبة بتتحسب في متصفحك من خمس عوامل ظاهرة.')}</p>
        <div className="card demo-card">
          {!canDemo ? <p className="muted">{L('Nothing to compare yet. As soon as a job is posted and a candidate profile exists, this section shows how they score against it.', 'لسه مفيش حاجة نقارنها. أول ما تنزل وظيفة ويبقى فيه ملف مرشح، الجزء ده هيوريك التقييم.')}</p> : <>
          <div className="grid2">
            <Field label={L('Candidate', 'المرشح')}><select value={cSel ? (cSel.id === 'demo-seeker' ? 's1' : cSel.id) : ''} onChange={(e) => setDemoC(e.target.value)}>{cList.slice(0, 10).map((p: any) => <option key={p.id} value={p.id === 'demo-seeker' ? 's1' : p.id}>{B(p.name)} · {p.title}</option>)}</select></Field>
            <Field label={L('Job', 'الوظيفة')}><select value={job ? job.id : ''} onChange={(e) => setDemoJ(e.target.value)}>{open.map((j: any) => <option key={j.id} value={j.id}>{B(j.title)}</option>)}</select></Field>
          </div>
          <div className="demo-result">
            <Score n={m.score} size={96} />
            <div className="grow">
              <ul className="why">{m.why.map((w, i) => <li key={i}>{B(w)}</li>)}</ul>
              {m.missing.length > 0 && <><b>{L('Missing skills', 'مهارات ناقصة')}</b><SkillChips skills={m.missing} matched={[]} /></>}
              {m.tips.length > 0 && <p className="tip"><Icon n="spark" size={14} /> {B(m.tips[0])}</p>}
            </div>
          </div>
          <div className="bars">{([['skills', L('Skills', 'المهارات')], ['exp', L('Experience', 'الخبرة')], ['title', L('Title', 'المسمى')], ['place', L('Location', 'المكان')], ['pay', L('Salary', 'المرتب')]] as any).map(([k, l]: any) => <div key={k}><span>{l}</span><i><u style={{ width: (m.parts as any)[k] + '%' }} /></i><b>{(m.parts as any)[k]}%</b></div>)}</div>
          <DemoNote />
          </>}
        </div>
      </div>
    </section>

    {(feat.length > 0 || (live && open.length === 0)) && <section className="wrap sec">
      <div className="sec-head"><h2>{L('Featured jobs', 'وظايف مميزة')}</h2><Btn v="ghost" onClick={() => nav({ name: 'jobs' })}>{L('All jobs', 'كل الوظايف')} <Icon n="arrow" size={16} /></Btn></div>
      {feat.length === 0 ? <NewPlatform /> : <div className="list">{feat.slice(0, 4).map((j: any) => <JobCard key={j.id} j={j} profile={me?.role === 'seeker' ? db.profiles[me.id] : null} onOpen={(id: string) => nav({ name: 'job', id })} />)}</div>}
    </section>}

    <section className="wrap sec">
      {!(live && open.length === 0) && <div className="stats">{stats.map(([n, l]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}</div>}
      <div className="card" style={{padding:24}}><h2>{L('What Mahara is', 'مهارة إيه')}</h2><p className="muted">{L('Mahara is a new platform. It helps job seekers read their CV and see why a job fits or not, and helps employers post jobs and review applicants with clear reasons. It has just launched, so there are no customer reviews yet and we will not make any up.', 'مهارة منصة جديدة. بتساعد الباحث عن شغل يفهم سيرته الذاتية ويعرف ليه الوظيفة مناسبة أو لأ، وبتساعد الشركات تنشر وظايف وتراجع المتقدمين بأسباب واضحة. لسه مطلقة جديد، فمفيش آراء عملاء لسه ومش هنألف آراء.')}</p></div>
      {!live && <DemoNote>{L('Numbers above are demo data. There are no real users yet.', 'الأرقام اللي فوق بيانات تجريبية. مفيش مستخدمين حقيقيين لسه.')}</DemoNote>}
    </section>
  </div>;
}

/* ---------- Auth ---------- */
export function AuthShell({ title, sub, children }: any) { return <div className="auth wrap"><div className="card auth-card"><h2>{title}</h2><p className="muted">{sub}</p>{children}</div></div>; }

export function Login() {
  const { nav } = useApp(); const { L } = useL();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState('');
  const doLogin = async (e: string, p: string) => { const r = await actions.login(e, p); if (r) setErr(r === 'suspended' ? L('This account is suspended.', 'الحساب ده موقوف.') : r === 'unconfirmed' ? L('Confirm your email first: open the link we sent you.', 'أكّد إيميلك الأول: افتح اللينك اللي بعتناهولك.') : L('Wrong email or password.', 'الإيميل أو كلمة السر غلط.')); else nav({ name: 'dash' }); };
  return <AuthShell title={L('Welcome back', 'أهلاً بعودتك')} sub={L('Log in to continue.', 'سجّل دخولك عشان تكمّل.')}>
    <form onSubmit={(e) => { e.preventDefault(); doLogin(email, pw); }}>
      <Field label={L('Email', 'الإيميل')}><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" dir="ltr" /></Field>
      <Field label={L('Password', 'كلمة السر')}><input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" dir="ltr" /></Field>
      {err && <p className="err" role="alert">{err}</p>}
      <Btn type="submit" full>{L('Log in', 'دخول')}</Btn>
    </form>
    <p className="small"><a onClick={() => nav({ name: 'forgot' })}>{L('Forgot password?', 'نسيت كلمة السر؟')}</a> · <a onClick={() => nav({ name: 'signup' })}>{L('Create account', 'إنشاء حساب')}</a></p>
    {!live && <div className="demo-box"><b>{L('Demo accounts', 'حسابات تجريبية')}</b>
      <div className="row wrapx"><Btn v="secondary" sm onClick={() => doLogin('seeker@demo.mahara', 'demo1234')}>{L('Job seeker', 'باحث عن عمل')}</Btn><Btn v="secondary" sm onClick={() => doLogin('employer@demo.mahara', 'demo1234')}>{L('Employer', 'صاحب عمل')}</Btn><Btn v="secondary" sm onClick={() => doLogin('admin@demo.mahara', 'demo1234')}>{L('Admin', 'مدير')}</Btn></div>
    </div>}
  </AuthShell>;
}

export function Signup({ kind }: { kind?: string }) {
  const { nav } = useApp(); const { L } = useL();
  const [sent, setSent] = useState(false); const [role, setRole] = useState<string>(kind || ''); const [f, setF] = useState<any>({ name: '', email: '', password: '', company: '', recruiterType: 'company' }); const [err, setErr] = useState('');
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  if (!role) return <AuthShell title={L('Join Mahara', 'انضم لمهارة')} sub={L('Choose how you will use the platform.', 'اختار هتستخدم المنصة إزاي.')}>
    <div className="roles">
      <button className="card role" onClick={() => setRole('seeker')}><Icon n="user" size={28} /><b>{L('Job seeker', 'باحث عن عمل')}</b><span>{L('Find jobs that fit and apply.', 'لاقي وظايف مناسبة وقدّم.')}</span></button>
      <button className="card role" onClick={() => setRole('employer')}><Icon n="brief" size={28} /><b>{L('Employer / recruiter', 'صاحب عمل / مسؤول توظيف')}</b><span>{L('Post jobs and meet ranked candidates.', 'انشر وظايف وقابل مرشحين مترتبين.')}</span></button>
    </div>
    <p className="small">{L('Already have an account?', 'عندك حساب؟')} <a onClick={() => nav({ name: 'login' })}>{L('Log in', 'دخول')}</a></p>
  </AuthShell>;
  if (sent) return <AuthShell title={L('Check your email', 'بص على إيميلك')} sub={L('We sent a confirmation link to ' + f.email + '. Open it, then log in.', 'بعتنا لينك تأكيد على ' + f.email + '. افتحه وبعدين سجّل دخول.')}><Btn full onClick={() => nav({ name: 'login' })}>{L('Log in', 'دخول')}</Btn></AuthShell>;
  return <AuthShell title={role === 'seeker' ? L('Create your profile', 'اعمل ملفك') : L('Create your employer account', 'اعمل حساب صاحب العمل')} sub={live ? L('Your account is stored securely on our server.', 'حسابك متخزن بشكل آمن على سيرفرنا.') : L('Demo only: your data stays in this browser.', 'تجريبي فقط: بياناتك بتفضل في المتصفح ده.')}>
    <form onSubmit={async (e) => { e.preventDefault(); if (f.password.length < (live ? 8 : 6)) return setErr(live ? L('Password must be at least 8 characters.', 'كلمة السر لازم تكون ٨ حروف على الأقل.') : L('Password must be at least 6 characters.', 'كلمة السر لازم تكون ٦ حروف على الأقل.')); const r = await actions.signup({ ...f, role }); if (r === 'confirm') { setErr(''); setSent(true); } else if (r) setErr(r === 'exists' ? L('This email is already registered.', 'الإيميل ده مسجّل قبل كده.') : r === 'weak' ? L('Password is too weak. Use 8+ characters with letters and numbers.', 'كلمة السر ضعيفة. استخدم ٨ حروف أو أكتر بحروف وأرقام.') : (r === 'ratelimit' ? L('Too many sign-up attempts right now. Wait a few minutes and try again.', 'محاولات التسجيل كتير دلوقتي. استنى كام دقيقة وجرّب تاني.') : L('Could not create the account. Try again.', 'معرفناش نعمل الحساب. جرّب تاني.') + ' (' + String(r).replace(/^error:/, '') + ')')); else nav({ name: role === 'seeker' ? 'cv' : 'company' }); }}>
      {role === 'employer' && <div className="seg dark"><button type="button" className={f.recruiterType === 'company' ? 'on' : ''} onClick={() => setF({ ...f, recruiterType: 'company' })}>{L('Company', 'شركة')}</button><button type="button" className={f.recruiterType === 'individual' ? 'on' : ''} onClick={() => setF({ ...f, recruiterType: 'individual' })}>{L('Individual recruiter', 'مسؤول توظيف فرد')}</button></div>}
      <Field label={L('Full name', 'الاسم بالكامل')}><input required value={f.name} onChange={set('name')} /></Field>
      {role === 'employer' && <Field label={f.recruiterType === 'company' ? L('Company name', 'اسم الشركة') : L('Brand / practice name', 'اسم النشاط')}><input required value={f.company} onChange={set('company')} /></Field>}
      <Field label={L('Email', 'الإيميل')}><input type="email" required value={f.email} onChange={set('email')} dir="ltr" /></Field>
      <Field label={L('Password', 'كلمة السر')} hint={live ? L('At least 8 characters.', '٨ حروف على الأقل.') : L('Demo: stored unencrypted in your browser. Do not use a real password.', 'تجريبي: بتتخزن بدون تشفير في متصفحك. متستخدمش كلمة سر حقيقية.')}><input type="password" required value={f.password} onChange={set('password')} dir="ltr" /></Field>
      {err && <p className="err" role="alert">{err}</p>}
      <Btn type="submit" full>{L('Create account', 'إنشاء الحساب')}</Btn>
    </form>
    <p className="small"><a onClick={() => setRole('')}>{L('Change account type', 'غيّر نوع الحساب')}</a></p>
  </AuthShell>;
}

export function Forgot() {
  const { nav, db } = useApp(); const { L } = useL();
  const [step, setStep] = useState(0); const [email, setEmail] = useState(''); const [code, setCode] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState('');
  if (live) {
    const recovering = !!db.recovering;
    return <AuthShell title={L('Reset password', 'استرجاع كلمة السر')} sub={recovering ? L('Choose a new password.', 'اختار كلمة سر جديدة.') : L('We will email you a reset link.', 'هنبعتلك لينك على الإيميل.')}>
      {!recovering && step === 0 && <form onSubmit={async (e) => { e.preventDefault(); const r = await actions.requestReset(email); if (r) setErr(L('Could not send the email. Try again.', 'معرفناش نبعت الإيميل. جرّب تاني.')); else { setErr(''); setStep(1); } }}>
        <Field label={L('Email', 'الإيميل')}><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" /></Field>{err && <p className="err">{err}</p>}<Btn type="submit" full>{L('Send reset link', 'ابعت لينك الاسترجاع')}</Btn></form>}
      {!recovering && step === 1 && <p className="ok-msg">{L('If an account exists for this email, a reset link is on its way.', 'لو فيه حساب بالإيميل ده، لينك الاسترجاع في الطريق.')}</p>}
      {recovering && step !== 2 && <form onSubmit={async (e) => { e.preventDefault(); if (pw.length < 8) return setErr(L('At least 8 characters.', '٨ حروف على الأقل.')); const r = await actions.setNewPassword(pw); if (r) setErr(L('Could not update the password.', 'معرفناش نغيّر كلمة السر.')); else setStep(2); }}>
        <Field label={L('New password', 'كلمة السر الجديدة')}><input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} dir="ltr" /></Field>{err && <p className="err">{err}</p>}<Btn type="submit" full>{L('Save password', 'احفظ كلمة السر')}</Btn></form>}
      {step === 2 && <div><p className="ok-msg">{L('Password updated.', 'اتغيّرت كلمة السر.')}</p><Btn full onClick={() => nav({ name: 'dash' })}>{L('Continue', 'كمّل')}</Btn></div>}
    </AuthShell>;
  }
  return <AuthShell title={L('Reset password', 'استرجاع كلمة السر')} sub={L('Demo: no email is sent. The reset code is shown on screen.', 'تجريبي: مفيش إيميل بيتبعت. كود الاسترجاع بيظهر على الشاشة.')}>
    {step === 0 && <form onSubmit={(e) => { e.preventDefault(); if (!db.users.some((u: any) => u.email.toLowerCase() === email.trim().toLowerCase())) return setErr(L('No account with this email.', 'مفيش حساب بالإيميل ده.')); setErr(''); setStep(1); }}>
      <Field label={L('Email', 'الإيميل')}><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" /></Field>{err && <p className="err">{err}</p>}<Btn type="submit" full>{L('Send code', 'ابعت الكود')}</Btn></form>}
    {step === 1 && <form onSubmit={(e) => { e.preventDefault(); if (code !== '123456') return setErr(L('Wrong code.', 'الكود غلط.')); if (pw.length < 6) return setErr(L('At least 6 characters.', '٦ حروف على الأقل.')); actions.resetPassword(email, pw); setStep(2); }}>
      <p className="demo-note"><Icon n="flag" size={14} /> {L('Demo code: 123456', 'كود تجريبي: 123456')}</p>
      <Field label={L('Code', 'الكود')}><input required value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" inputMode="numeric" /></Field>
      <Field label={L('New password', 'كلمة السر الجديدة')}><input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} dir="ltr" /></Field>{err && <p className="err">{err}</p>}<Btn type="submit" full>{L('Save password', 'احفظ كلمة السر')}</Btn></form>}
    {step === 2 && <div><p className="ok-msg">{L('Password updated.', 'اتغيّرت كلمة السر.')}</p><Btn full onClick={() => nav({ name: 'login' })}>{L('Log in', 'دخول')}</Btn></div>}
  </AuthShell>;
}

/* ---------- Jobs list ---------- */
export function Jobs({ q0 }: { q0?: string }) {
  const { db, nav, me } = useApp(); const { L, B, ar } = useL();
  const profile = me?.role === 'seeker' ? db.profiles[me.id] : null;
  const [q, setQ] = useState(q0 || ''); const [city, setCity] = useState(''); const [type, setType] = useState(''); const [mode, setMode] = useState(''); const [minPay, setMinPay] = useState(0); const [sort, setSort] = useState(profile ? 'match' : 'new');
  const rows = useMemo(() => {
    const s = q.toLowerCase().trim();
    let r = db.jobs.filter((j: any) => j.status === 'open').filter((j: any) => (!s || [B(j.title), j.title.en, j.title.ar, coOf(db, j).name, ...j.skills].join(' ').toLowerCase().includes(s)) && (!city || normCity(j.city) === normCity(city)) && (!type || j.type === type) && (!mode || j.mode === mode) && j.salaryMax >= minPay);
    r = r.map((j: any) => ({ j, m: profile ? matchScore(profile, j) : null }));
    r.sort((a: any, b: any) => (sort === 'match' && profile ? rankMatch(a, b) : sort === 'pay' ? b.j.salaryMax - a.j.salaryMax : b.j.postedAt - a.j.postedAt));
    return r;
  }, [db.jobs, db.companies, q, city, type, mode, minPay, sort, profile]);
  const cityOpts = Array.from(new Set(db.jobs.filter((j: any) => j.status === 'open').map((j: any) => String(j.city || '').trim()).filter(Boolean))).sort();
  return <div className="wrap sec">
    <h1 className="h1">{L('Find your next job', 'دوّر على شغلك الجاي')}</h1>
    <div className="filters card">
      <div className="searchbar light"><Icon n="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('Title, company or skill', 'المسمى أو الشركة أو المهارة')} aria-label="search" /></div>
      <div className="grid4">
        <Field label={L('City', 'المدينة')}><select value={city} onChange={(e) => setCity(e.target.value)}><option value="">{L('Any', 'أي مدينة')}</option>{cityOpts.map((c) => <option key={c} value={c}>{cityName(c, ar)}</option>)}</select></Field>
        <Field label={L('Job type', 'نوع الوظيفة')}><select value={type} onChange={(e) => setType(e.target.value)}><option value="">{L('Any', 'أي نوع')}</option>{Object.keys(TYPES).map((c) => <option key={c} value={c}>{ar ? TYPES[c].ar : TYPES[c].en}</option>)}</select></Field>
        <Field label={L('Work mode', 'مكان العمل')}><select value={mode} onChange={(e) => setMode(e.target.value)}><option value="">{L('Any', 'أي نظام')}</option>{Object.keys(MODES).map((c) => <option key={c} value={c}>{ar ? MODES[c].ar : MODES[c].en}</option>)}</select></Field>
        <Field label={L('Pays at least (EGP)', 'المرتب على الأقل (جنيه)')}><select value={minPay} onChange={(e) => setMinPay(+e.target.value)}>{[0, 10000, 20000, 30000, 45000, 60000].map((n) => <option key={n} value={n}>{n ? money(n) : L('Any', 'أي مرتب')}</option>)}</select></Field>
      </div>
      <div className="row between"><span className="muted">{L(`${rows.length} jobs`, `${rows.length} وظيفة`)}</span>
        <div className="row"><Field label={L('Sort', 'ترتيب')}><select value={sort} onChange={(e) => setSort(e.target.value)}>{profile && <option value="match">{L(live ? 'Best match' : 'Best match (demo)', live ? 'الأنسب' : 'الأنسب (تجريبي)')}</option>}<option value="new">{L('Newest', 'الأحدث')}</option><option value="pay">{L('Highest pay', 'الأعلى مرتب')}</option></select></Field><Btn v="ghost" sm onClick={() => { setQ(''); setCity(''); setType(''); setMode(''); setMinPay(0); }}>{L('Reset', 'مسح')}</Btn></div></div>
    </div>
    {!profile && <p className="muted small">{L('Log in as a job seeker to see a demo match score on every job.', 'سجّل دخول كباحث عن عمل عشان تشوف نسبة توافق تجريبية على كل وظيفة.')}</p>}
    <div className="list">{rows.length ? rows.map(({ j }: any) => <JobCard key={j.id} j={j} profile={profile} onOpen={(id: string) => nav({ name: 'job', id })} />) : (live && !db.jobs.some((j: any) => j.status === 'open') ? <NewPlatform /> : <Empty>{L('No jobs match these filters.', 'مفيش وظايف بتطابق الفلاتر دي.')}</Empty>)}</div>
  </div>;
}

/* ---------- Job details ---------- */
export function JobDetail({ id }: { id: string }) {
  const { db, nav, me, toast } = useApp(); const { L, B, ar } = useL();
  const j = db.jobs.find((x: any) => x.id === id); const [note, setNote] = useState(''); const [rep, setRep] = useState(false); const [aiTxt, setAiTxt] = useState<any>(null); const [aiBusy, setAiBusy] = useState(false); const [aiFail, setAiFail] = useState(false);
  if (!j) return <div className="wrap sec"><Empty>{L('Job not found.', 'الوظيفة مش موجودة.')}</Empty></div>;
  const co = coOf(db, j); const profile = me?.role === 'seeker' ? db.profiles[me.id] : null; const m = profile ? matchScore(profile, j) : null;
  const applied = me && db.applications.find((a: any) => a.jobId === j.id && a.userId === me.id);
  return <div className="wrap sec two-col">
    <div>
      <a className="back" onClick={() => nav({ name: 'jobs' })}>← {L('All jobs', 'كل الوظايف')}</a>
      <div className="row top"><CoMark c={co} size={60} /><div><h1 className="h1 tight">{B(j.title)}</h1><p className="muted">{co.name} · {cityName(j.city, ar)} · {modeName(j.mode, ar)} · {typeName(j.type, ar)}</p></div></div>
      {j.status !== 'open' && <p className="err">{L('This job is closed.', 'الوظيفة دي مقفولة.')}</p>}
      <div className="card"><h3>{L('About the role', 'عن الوظيفة')}</h3><p style={{ whiteSpace: 'pre-line' }}>{B(j.desc)}</p>{j.source && <p className="muted small">{j.source}</p>}
        <h3>{L('Required skills', 'المهارات المطلوبة')}</h3><SkillChips skills={j.skills} matched={m ? m.matched : undefined} />
        <h3>{L('Experience', 'الخبرة')}</h3><p>{j.minYears ? L(`${j.minYears}+ years`, `${j.minYears}+ سنين`) : L('No experience required', 'مفيش خبرة مطلوبة')}</p>
        <h3>{L('Salary', 'المرتب')}</h3><p>{salaryText(j, L)}</p>
        <h3>{L('About the company', 'عن الشركة')}</h3><p>{B(co.about)} {co.industry && B(co.industry) ? <span className="muted">({B(co.industry)})</span> : null}{!B(co.about) && !(co.industry && B(co.industry)) ? <span className="muted">{L('No company details yet.', 'مفيش تفاصيل عن الشركة لسه.')}</span> : null}</p></div>
      <p className="small"><a onClick={() => setRep(true)}>{L('Report this job', 'بلّغ عن الوظيفة')}</a></p>
      {rep && <div className="card"><Field label={L('What is wrong?', 'إيه المشكلة؟')}><input value={note} onChange={(e) => setNote(e.target.value)} /></Field><Btn sm onClick={() => { actions.report('job', j.id, note || 'No reason'); setRep(false); setNote(''); toast(L('Report sent to admin (demo).', 'البلاغ اتبعت للمدير (تجريبي).')); }}>{L('Send report', 'ابعت البلاغ')}</Btn></div>}
    </div>
    <aside className="side">
      <div className="card sticky">
        {m ? <>
          <div className="row"><Score n={m.score} size={72} /><div><b>{L(live ? 'Your match' : 'Your demo match', live ? 'توافقك' : 'توافقك التجريبي')}</b><p className="muted small">{L('Rule-based. Not a hiring probability.', 'بقواعد بسيطة. مش احتمال توظيف.')}</p></div></div>
          <ul className="why">{m.why.map((w, i) => <li key={i}>{B(w)}</li>)}</ul>
          {m.missing.length > 0 && <><b>{L('Missing skills', 'مهارات ناقصة')}</b><SkillChips skills={m.missing} matched={[]} /></>}
          {m.tips.map((t, i) => <p className="tip" key={i}><Icon n="spark" size={14} /> {B(t)}</p>)}
          {aiActive() && (aiTxt ? <div className="tip"><b>{L('AI explanation', 'شرح بالذكاء الاصطناعي')}</b><p>{B(aiTxt)}</p><p className="small muted">{L('Written by an AI model from the score above. It can be wrong.', 'مكتوب بنموذج ذكاء اصطناعي من النسبة اللي فوق. ممكن يغلط.')}</p></div> : <Btn v="secondary" full disabled={aiBusy} onClick={async () => { setAiBusy(true); setAiFail(false); const r = await explainMatch(profile, j, m); setAiBusy(false); if (r) setAiTxt(r); else setAiFail(true); }}>{aiBusy ? L('Thinking...', 'بفكّر...') : L('Explain this match with AI', 'اشرحلي التوافق ده بالذكاء الاصطناعي')}</Btn>)}
          {aiFail && <p className="small muted">{L('AI is not available right now. The rule-based reasons above still apply.', 'الذكاء الاصطناعي مش متاح دلوقتي. الأسباب اللي فوق لسه صحيحة.')}</p>}
        </> : <p className="muted">{L('Log in as a job seeker to see how well you match.', 'سجّل دخول كباحث عن عمل عشان تشوف توافقك.')}</p>}
        {me?.role === 'seeker' ? (applied ? <p className="ok-msg">{L('You applied. Status: ', 'قدّمت. الحالة: ')}{B(({ applied: { en: 'Applied', ar: 'تم التقديم' }, reviewing: { en: 'In review', ar: 'قيد المراجعة' }, shortlisted: { en: 'Shortlisted', ar: 'في القائمة المختصرة' }, interview: { en: 'Interview', ar: 'مقابلة' }, offer: { en: 'Offer', ar: 'عرض وظيفي' }, rejected: { en: 'Not selected', ar: 'لم يتم الاختيار' } } as any)[applied.stage])}</p> : j.status === 'open' ? <>
          <Field label={L('Short note to the employer (optional)', 'رسالة قصيرة لصاحب العمل (اختياري)')}><textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <Btn full onClick={() => { actions.apply(j.id, me.id, note); toast(L('Application sent (demo).', 'اتبعت التقديم (تجريبي).')); }}>{L('Apply now', 'قدّم دلوقتي')}</Btn></> : null)
          : !me ? <Btn full onClick={() => nav({ name: 'login' })}>{L('Log in to apply', 'سجّل دخول عشان تقدّم')}</Btn> : <p className="muted small">{L('Only job seeker accounts can apply.', 'التقديم متاح لحسابات الباحثين عن عمل بس.')}</p>}
      </div>
    </aside>
  </div>;
}
export { Avatar, Tag };
