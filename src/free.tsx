import React, { useRef, useState } from 'react';
import { cfg } from './config';
import { Btn, ConsentLine, Icon, SkillChips, useApp, useL } from './ui';
import { checkDocx, checkPdf, FreeResult, quotaLeft, savePending, BROWSER_LIMIT } from './freelib';

export function CvCheck() {
  const { nav, me } = useApp(); const { L, B, ar } = useL();
  const ref = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [drag, setDrag] = useState(false);
  const [res, setRes] = useState<FreeResult | null>(null); const [kept, setKept] = useState(false); const [fname, setFname] = useState(''); const [left, setLeft] = useState(quotaLeft());
  async function handle(file?: File) {
    if (!file) return; setErr(''); setRes(null);
    const pdf = /\.pdf$/i.test(file.name), docx = /\.docx$/i.test(file.name);
    if (!pdf && !docx) return setErr(L('Please upload a PDF or DOCX file.', 'من فضلك ارفع ملف PDF أو DOCX.'));
    if (file.size > 5 * 1024 * 1024) return setErr(L('File is larger than 5 MB.', 'الملف أكبر من ٥ ميجا.'));
    setBusy(true); setFname(file.name);
    try { const r = pdf ? await checkPdf(file) : await checkDocx(file); setRes(r); setKept(await savePending(file, r)); setLeft(quotaLeft()); }
    catch (e: any) {
      const m = String(e?.message || '');
      setErr(m === 'limit_browser' ? L('You used today\'s free checks on this browser. Sign up to keep going, or come back tomorrow.', 'خلصت الفحوصات المجانية النهارده على المتصفح ده. سجّل حساب عشان تكمّل، أو ارجع بكرة.')
        : m === 'limit_ip' ? L('Too many checks from your network today. Try again tomorrow, or upload a DOCX (it is read in your browser).', 'فحوصات كتير من شبكتك النهارده. جرّب بكرة، أو ارفع ملف DOCX (بيتقرا في متصفحك).')
        : m === 'limit_global' ? L('The free check is busy today. Try again tomorrow, or upload a DOCX.', 'الفحص المجاني عليه ضغط النهارده. جرّب بكرة، أو ارفع ملف DOCX.')
        : pdf ? L('The analysis failed. Try again, upload a DOCX, or enter your details by hand after signing up.', 'التحليل فشل. جرّب تاني، أو ارفع DOCX، أو اكتب بياناتك بإيدك بعد التسجيل.') : L('Could not read this DOCX. Try a PDF, or enter your details by hand after signing up.', 'معرفناش نقرا ملف DOCX ده. جرّب PDF، أو اكتب بياناتك بإيدك بعد التسجيل.'));
    }
    setBusy(false);
  }
  return <div className="wrap sec">
    <h1 className="h1">{L('Free CV check', 'فحص السيرة مجاناً')}</h1>
    <p className="muted">{L('No account needed. Upload your CV and see the skills, experience and education we find, plus what is missing or weak.', 'من غير حساب. ارفع سيرتك وشوف المهارات والخبرة والتعليم اللي لقيناها، وإيه الناقص أو الضعيف فيها.')}</p>
    <div className={'drop' + (drag ? ' on' : '')} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files[0]); }}>
      <Icon n="upload" size={32} /><b>{L('Drop your CV here', 'اسحب سيرتك هنا')}</b><span className="muted">{L('PDF or DOCX, up to 5 MB', 'PDF أو DOCX، لحد ٥ ميجا')}</span>
      <input ref={ref} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={(e) => { handle(e.target.files?.[0]); e.target.value = ''; }} />
      <Btn onClick={() => ref.current?.click()} disabled={busy}>{busy ? L('Checking...', 'بنفحص...') : L('Choose file', 'اختار ملف')}</Btn>
    </div>
    <ConsentLine />
    <p className="muted small">{L('We do not keep your CV or the result on our servers beyond this one analysis. Free checks left today on this browser: ', 'مش بنحتفظ بسيرتك ولا بالنتيجة على سيرفراتنا بعد التحليل ده. الفحوصات المجانية الباقية النهارده على المتصفح ده: ')}<b>{left}</b> / {BROWSER_LIMIT}</p>
    {err && <p className="err" role="alert">{err}</p>}
    {res && <div className="card" id="free-result">
      <div className="row between"><h3><Icon n="file" /> {fname}</h3></div>
      <p className="muted small">{res.local ? L('Read inside your browser. Nothing was sent to any server.', 'اتقرا جوا متصفحك. مفيش حاجة اتبعتت لأي سيرفر.') : L('Analyzed once by Google Gemini and not stored on our servers.', 'اتحلل مرة واحدة بواسطة Google Gemini ومش متخزن على سيرفراتنا.')}</p>
      <h3>{L('Skills found', 'المهارات اللي لقيناها')}</h3>{res.skills.length ? <SkillChips skills={res.skills} /> : <p className="muted">{L('No known skills found.', 'مالقيناش مهارات معروفة.')}</p>}
      <p><b>{L('Years of experience', 'سنين الخبرة')}:</b> {res.years || L('not stated', 'مش مذكورة')}</p>
      {!res.local && <div className="grid2"><div><h3>{L('Experience', 'الخبرة')}</h3>{res.experience.length ? res.experience.map((e: any, i: number) => <p key={i}><b>{e.role}</b> · {e.company}<br /><span className="muted small">{e.period}</span></p>) : <p className="muted">{L('None found', 'مفيش')}</p>}</div>
        <div><h3>{L('Education', 'التعليم')}</h3>{res.education.length ? res.education.map((e: any, i: number) => <p key={i}><b>{e.degree}</b><br /><span className="muted small">{e.school} · {e.year}</span></p>) : <p className="muted">{L('None found', 'مفيش')}</p>}</div></div>}
      {res.local && <p className="muted small">{L('A DOCX is read by a simple reader: skills and years only. Upload a PDF for experience and education.', 'ملف DOCX بيتقرا بقارئ بسيط: مهارات وسنين خبرة بس. ارفع PDF عشان نطلّع الخبرة والتعليم.')}</p>}
      <h3>{L('What is missing or weak', 'إيه الناقص أو الضعيف')}</h3>
      {res.gaps.length ? <ul className="gaps">{res.gaps.map((g, i) => <li key={i}>{ar ? g.ar : g.en}</li>)}</ul> : <p className="muted">{L('Nothing obvious stood out.', 'مفيش حاجة واضحة لفتت نظرنا.')}</p>}
      <p className="muted small">{L(res.local ? 'Rule-based notes, can be wrong.' : 'AI notes, can be wrong.', res.local ? 'ملاحظات بقواعد بسيطة وممكن تغلط.' : 'ملاحظات من الذكاء الاصطناعي وممكن تغلط.')} {L('This is not a prediction of being hired.', 'ومش توقع إنك هتتوظف.')}</p>
      <div className="card" style={{ background: '#F3F7FF' }}>
        <h3>{L('Keep this result', 'احتفظ بالنتيجة دي')}</h3>
        <p className="muted">{me ? L('Open your dashboard to continue.', 'افتح لوحتك عشان تكمّل.') : L('Create a free account and this CV and result move into it automatically. Until then, ' + (kept ? 'the file stays only in this browser, not on our servers.' : 'the result stays only in this browser, not on our servers.'), 'اعمل حساب مجاني وسيرتك والنتيجة بتتنقل لحسابك لوحدها. لحد ما تسجّل، ' + (kept ? 'الملف محفوظ في متصفحك بس، مش على سيرفراتنا.' : 'النتيجة محفوظة في متصفحك بس، مش على سيرفراتنا.'))}</p>
        <Btn onClick={() => nav(me ? { name: 'dash' } : { name: 'signup', kind: 'seeker' })}>{me ? L('Dashboard', 'لوحتي') : L('Create free account', 'اعمل حساب مجاني')} <Icon n="arrow" size={16} /></Btn>
      </div>
    </div>}
  </div>;
}

export function Privacy() {
  const { nav, me } = useApp(); const { L } = useL(); const contact = (cfg as any).contact as string;
  const S = ({ t, children }: any) => <section className="card"><h3>{t}</h3>{children}</section>;
  return <div className="wrap sec" style={{ maxWidth: 780 }}>
    <h1 className="h1">{L('Privacy', 'الخصوصية')}</h1>
    <p className="muted">{L('Mahara is an early beta. This page says plainly what happens to your data.', 'مهارة نسخة بيتا مبكرة. الصفحة دي بتقول ببساطة إيه اللي بيحصل في بياناتك.')}</p>
    <S t={L('What we store', 'بنخزّن إيه')}><p>{L('When you create an account: your name, email, role and password (the password is stored hashed, we cannot read it). Your profile, skills, experience and education. The CV file you upload while signed in, stored privately. Your applications and messages. All of this is on Supabase servers.', 'لما تعمل حساب: اسمك وإيميلك ودورك وكلمة السر (متخزنة مشفّرة ومنقدرش نقراها). ملفك الشخصي والمهارات والخبرة والتعليم. ملف السيرة اللي بترفعه وانت مسجّل دخول، متخزن بشكل خاص. تقديماتك ورسايلك. كل ده على سيرفرات Supabase.')}</p></S>
    <S t={L('Free CV check without an account', 'فحص السيرة المجاني من غير حساب')}><p>{L('Your PDF is sent once for analysis and we do not store it or the result on our servers. To limit abuse we keep a daily counter tied to a scrambled (hashed) form of your network address, deleted after two days. The result and file wait in your own browser until you sign up, then move into your new account. If you never sign up they stay in your browser only.', 'ملف الـ PDF بيتبعت مرة واحدة للتحليل ومبنخزنوش ولا بنخزن النتيجة على سيرفراتنا. عشان نمنع الإساءة بنحتفظ بعدّاد يومي مربوط بنسخة مشفّرة (hash) من عنوان شبكتك، وبيتمسح بعد يومين. النتيجة والملف بيستنوا في متصفحك لحد ما تسجّل، وبعدها بيتنقلوا لحسابك الجديد. لو مسجلتش بيفضلوا في متصفحك بس.')}</p></S>
    <S t={L('Google Gemini', 'Google Gemini')}><p>{L('When you upload a PDF, its content is sent to Google Gemini to be analyzed. We use Google\'s free tier. On the free tier, Google states that content may be used to improve its products. We have no control over that.', 'لما ترفع PDF، محتواه بيتبعت لـ Google Gemini عشان يتحلل. إحنا بنستخدم النسخة المجانية من جوجل. وفي النسخة المجانية جوجل بتقول إن المحتوى ممكن يتستخدم لتحسين منتجاتها. ده مش في إيدينا.')}</p>
      <p>{L('Do not want that? Upload a DOCX instead: it is read inside your browser and is not sent to Gemini. Or skip the upload and type your details by hand.', 'مش عايز كده؟ ارفع DOCX بدل PDF: بيتقرا جوا متصفحك ومش بيتبعت لـ Gemini. أو متدخلش ملف واكتب بياناتك بإيدك.')}</p>
      <p>{L('AI can be wrong. A match score is only a ranking aid and never a chance of being hired.', 'الذكاء الاصطناعي ممكن يغلط. نسبة التوافق مجرد ترتيب مساعد ومش احتمال إنك تتوظف.')}</p></S>
    <S t={L('Delete your account and data', 'مسح حسابك وبياناتك')}><p>{L('Sign in, open Profile (or Company for employers), and press "Delete my account". It deletes your account, profile, applications, messages, company and job posts if you are an employer, and your CV files. This cannot be undone.', 'سجّل دخول، افتح الملف الشخصي (أو ملف الشركة لو صاحب عمل)، واضغط "احذف حسابي". ده بيمسح حسابك وملفك والتقديمات والرسايل، والشركة والوظايف لو أنت صاحب عمل، وملفات السيرة. ومينفعش يتراجع عنه.')}</p>
      {me?.role === 'seeker' ? <Btn v="secondary" sm onClick={() => nav({ name: 'profile' })}>{L('Go to profile', 'روح للملف الشخصي')}</Btn> : null}</S>
    {contact ? <S t={L('Contact', 'تواصل معانا')}><p><a href={'mailto:' + contact} dir="ltr">{contact}</a></p></S> : null}
  </div>;
}
