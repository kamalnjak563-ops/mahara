import React, { useCallback, useEffect, useState } from 'react';
import { actions, live, onError, resetDemo, storageMode, useDb } from './store';
import { aiActive } from './ai';
import { Btn, Ctx, Icon, Logo, Route, useL } from './ui';
import { Forgot, JobDetail, Jobs, Landing, Login, Signup } from './pub';
import { Applications, CvPage, ProfileEdit, Seeker } from './seeker';
import { Applicants, CandidateProfile, Candidates, CompanyEdit, Employer, PostJob } from './employer';
import { Admin, Assistant, Messages } from './misc';
import { CvCheck, Privacy } from './free';
import { clearPending, pendingFile, takePending } from './freelib';
import { uploadCv } from './remote';

const AUTH = ['dash', 'cv', 'profile', 'applications', 'messages', 'post', 'applicants', 'company', 'admin'];
const ROLES: Record<string, string[]> = { cv: ['seeker'], profile: ['seeker'], applications: ['seeker'], post: ['employer'], applicants: ['employer'], company: ['employer'], admin: ['admin'] };

function Shell() {
  const db = useDb();
  const me = db.users.find((u: any) => u.id === db.session) || null;
  const [route, setRoute] = useState<Route>({ name: 'landing' });
  const [menu, setMenu] = useState(false); const [bell, setBell] = useState(false);
  const [toastMsg, setToast] = useState('');
  const lang = db.lang;
  const nav = useCallback((r: Route) => { setRoute(r); setMenu(false); setBell(false); try { window.history.pushState(r, ''); } catch { /* sandboxed */ } window.scrollTo(0, 0); }, []);
  useEffect(() => { const h = (e: PopStateEvent) => setRoute(e.state || { name: 'landing' }); window.addEventListener('popstate', h); return () => window.removeEventListener('popstate', h); }, []);
  const toast = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(''), 2800); }, []);
  useEffect(() => onError(() => toast(lang === 'ar' ? 'معرفناش نحفظ التغيير. اتأكد من الاتصال وجرّب تاني.' : 'Could not save that change. Check your connection and try again.')), [toast, lang]);
  useEffect(() => { if (db.recovering) nav({ name: 'forgot' }); }, [db.recovering]);
  const myProfile = me ? db.profiles[me.id] : null;
  useEffect(() => { // carry a free-check CV into a brand-new seeker account (only when the profile has no CV yet)
    if (!live || !me || me.role !== 'seeker' || !myProfile || myProfile.cv) return;
    const pend = takePending(); if (!pend) return; clearPending();
    (async () => {
      let path = ''; const f = pendingFile(pend); if (f) { try { path = await uploadCv(me.id, f); } catch { /* keep going without the file */ } }
      const r = pend.result;
      actions.saveProfile(me.id, { skills: Array.from(new Set([...(myProfile.skills || []), ...r.skills])), years: myProfile.years || r.years, education: myProfile.education?.length ? myProfile.education : r.education, experience: myProfile.experience?.length ? myProfile.experience : r.experience, cv: { name: pend.name, size: pend.size, analyzedAt: pend.at, demo: false, ai: !!r.ai, path, scanned: true } });
      toast(lang === 'ar' ? 'سيرتك اتنقلت لحسابك.' : 'Your CV moved into your account.');
    })();
  }, [me?.id, !!myProfile]);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = lang === 'ar' ? 'مهارة | منصة توظيف بالذكاء الاصطناعي' : 'Mahara | AI recruitment platform'; }, [lang]);
  const L = (en: string, ar: string) => (lang === 'ar' ? ar : en);
  const notes = me ? db.notifications.filter((n: any) => n.userId === me.id) : []; const unread = notes.filter((n: any) => !n.read).length;

  let page: any; let r = route;
  if (AUTH.includes(r.name) && !me) r = { name: 'login' };
  if (me && ROLES[r.name] && !ROLES[r.name].includes(me.role)) r = { name: 'dash' };
  if (['candidates', 'candidate'].includes(r.name) && me?.role === 'seeker') r = { name: 'dash' };
  switch (r.name) {
    case 'login': page = <Login />; break;
    case 'signup': page = <Signup kind={r.kind} />; break;
    case 'forgot': page = <Forgot />; break;
    case 'cvcheck': page = <CvCheck />; break;
    case 'privacy': page = <Privacy />; break;
    case 'jobs': page = <Jobs q0={r.q} key={r.q || 'j'} />; break;
    case 'job': page = <JobDetail id={r.id!} key={r.id} />; break;
    case 'dash': page = me?.role === 'seeker' ? <Seeker /> : me?.role === 'employer' ? <Employer /> : me?.role === 'admin' ? <Admin /> : <Login />; break;
    case 'cv': page = <CvPage />; break;
    case 'profile': page = <ProfileEdit />; break;
    case 'applications': page = <Applications />; break;
    case 'messages': page = <Messages id={r.id} key={r.id || 'm'} />; break;
    case 'post': page = <PostJob />; break;
    case 'applicants': page = <Applicants jobId={r.id} key={r.id || 'a'} />; break;
    case 'candidates': page = me?.role === 'employer' ? <Candidates q0={r.q} key={r.q || 'c'} /> : <div className="wrap sec"><div className="card auth-card"><h2>{L('Employers only', 'لأصحاب العمل فقط')}</h2><p className="muted">{L('Log in as an employer to search candidates.', 'سجّل دخول كصاحب عمل عشان تدوّر على مرشحين.')}</p><Btn onClick={() => nav({ name: 'login' })}>{L('Log in', 'دخول')}</Btn></div></div>; break;
    case 'candidate': page = <CandidateProfile id={r.id!} jobId={r.q} key={r.id} />; break;
    case 'company': page = <CompanyEdit />; break;
    case 'admin': page = <Admin tab={r.tab} key={r.tab || 'o'} />; break;
    default: page = <Landing />;
  }
  const missingOwn = me?.role === 'seeker' ? !db.profiles[me.id] : me?.role === 'employer' ? !db.companies.some((c: any) => c.ownerId === me.id) : false;
  if (missingOwn && AUTH.includes(r.name) && r.name !== 'messages') page = <div className="wrap sec"><div className="card auth-card"><h2>{L('Setting up your account', 'بنجهّز حسابك')}</h2><p className="muted">{L('One moment, then reload if nothing appears.', 'لحظة واحدة، ولو مفيش حاجة ظهرت اعمل تحديث للصفحة.')}</p><Btn onClick={() => window.location.reload()}>{L('Reload', 'تحديث')}</Btn></div></div>;
  const ctx = { db, me, nav, toast, lang, route: r };
  const links = [['jobs', L('Jobs', 'وظايف')], ['cvcheck', L('CV check', 'فحص السيرة')], ...(me?.role === 'employer' ? [['candidates', L('Candidates', 'مرشحين')]] : [])];
  const toDash = () => nav({ name: 'dash' });
  return <Ctx.Provider value={ctx}>
    <div className="app" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <div className="demo-banner">{live ? (aiActive() ? L('Early beta: real accounts and data, stored on a server. AI features use an AI model and can be wrong.', 'نسخة بيتا مبكرة: حسابات وبيانات حقيقية متخزنة على سيرفر. مزايا الذكاء الاصطناعي بتستخدم نموذج ذكاء اصطناعي وممكن يغلط.') : L('Early beta: real accounts and data, stored on a server. Matching and CV tips are rule-based, not a hiring prediction.', 'نسخة بيتا مبكرة: حسابات وبيانات حقيقية متخزنة على سيرفر. التوافق ونصايح السيرة بقواعد بسيطة، مش توقع للتوظيف.')) : L('Demo version: sample data, simulated AI, nothing leaves your browser.', 'نسخة تجريبية: بيانات عيّنة وذكاء اصطناعي محاكى، ومفيش حاجة بتخرج من متصفحك.')}</div>
      <header className="top"><div className="wrap bar">
        <a onClick={() => nav({ name: 'landing' })} className="brand" aria-label="Mahara"><Logo /></a>
        <nav className={'links' + (menu ? ' open' : '')}>
          {links.map(([k, l]) => <a key={k} onClick={() => nav({ name: k })} className={r.name === k ? 'on' : ''}>{l}</a>)}
          <a onClick={() => { nav({ name: 'landing' }); setTimeout(() => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }), 80); }}>{L('How it works', 'بتشتغل إزاي')}</a>
          <a onClick={() => { nav({ name: 'landing' }); setTimeout(() => document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth' }), 80); }}>{L('AI matching', 'التوافق الذكي')}</a>
          <div className="mobile-only">{me ? <><Btn v="secondary" full onClick={toDash}>{L('Dashboard', 'لوحتي')}</Btn><Btn v="ghost" full onClick={() => { actions.logout(); nav({ name: 'landing' }); }}>{L('Log out', 'خروج')}</Btn></> : <><Btn full onClick={() => nav({ name: 'signup' })}>{L('Sign up', 'إنشاء حساب')}</Btn><Btn v="secondary" full onClick={() => nav({ name: 'login' })}>{L('Log in', 'دخول')}</Btn></>}</div>
        </nav>
        <div className="actions">
          <button className="lang" onClick={() => actions.setLang(lang === 'ar' ? 'en' : 'ar')} aria-label="Language">{lang === 'ar' ? 'EN' : 'عربي'}</button>
          <Assistant />
          {me && <div className="bellwrap"><button className="icon-btn" aria-label="Notifications" onClick={() => { setBell(!bell); if (!bell) setTimeout(() => actions.markRead(me.id), 1500); }}><Icon n="bell" />{unread > 0 && <i className="dot">{unread}</i>}</button>
            {bell && <div className="card pop">{notes.length ? notes.slice(0, 8).map((n: any) => <p key={n.id} className={'note' + (n.read ? '' : ' unread')} onClick={() => n.link && nav(n.link)}>{typeof n.text === 'string' ? n.text : n.text[lang]}</p>) : <p className="muted">{L('No notifications.', 'مفيش إشعارات.')}</p>}</div>}</div>}
          <div className="desk-only">{me ? <><Btn v="secondary" sm onClick={toDash}>{L('Dashboard', 'لوحتي')}</Btn><Btn v="ghost" sm onClick={() => { actions.logout(); nav({ name: 'landing' }); }}>{L('Log out', 'خروج')}</Btn></> : <><Btn v="ghost" sm onClick={() => nav({ name: 'login' })}>{L('Log in', 'دخول')}</Btn><Btn sm onClick={() => nav({ name: 'signup' })}>{L('Sign up', 'إنشاء حساب')}</Btn></>}</div>
          <button className="icon-btn burger" aria-label="Menu" onClick={() => setMenu(!menu)}><Icon n={menu ? 'x' : 'menu'} /></button>
        </div>
      </div>{toastMsg && <div className="toast" role="status">{toastMsg}</div>}</header>
      <main>{page}</main>
      <footer className="foot"><div className="wrap foot-grid">
        <div><Logo light /><p>{live ? L('AI-assisted hiring for Egypt and the region. Early beta.', 'توظيف بمساعدة الذكاء الاصطناعي لمصر والمنطقة. نسخة بيتا.') : L('AI-assisted hiring for Egypt and the region. Demo version.', 'توظيف بمساعدة الذكاء الاصطناعي لمصر والمنطقة. نسخة تجريبية.')}</p></div>
        <div><b>{L('Platform', 'المنصة')}</b><a onClick={() => nav({ name: 'privacy' })}>{L('Privacy', 'الخصوصية')}</a><a onClick={() => nav({ name: 'jobs' })}>{L('Browse jobs', 'تصفح الوظايف')}</a><a onClick={() => nav({ name: 'signup', kind: 'seeker' })}>{L('For job seekers', 'للباحثين عن عمل')}</a><a onClick={() => nav({ name: 'signup', kind: 'employer' })}>{L('For employers', 'لأصحاب العمل')}</a></div>
        {live ? <div><b>{L('About', 'عن مهارة')}</b><span>{L('Cairo, Egypt', 'القاهرة، مصر')}</span></div> : <div><b>{L('Contact (demo)', 'تواصل (تجريبي)')}</b><span dir="ltr">hello@mahara.example</span><span>{L('Cairo, Egypt', 'القاهرة، مصر')}</span><a onClick={() => { resetDemo(); nav({ name: 'landing' }); toast(L('Demo data reset.', 'اتصفّرت البيانات التجريبية.')); }}>{L('Reset demo data', 'صفّر البيانات التجريبية')}</a></div>}
      </div><div className="wrap legal">© Mahara · {live ? L('Early beta.', 'نسخة بيتا.') : <>{L('Demo version. All names, companies, jobs and numbers are fictional.', 'نسخة تجريبية. كل الأسماء والشركات والوظايف والأرقام خيالية.')} · </>}{live ? null : storageMode() === 'browser' ? L('Data saved in this browser.', 'البيانات محفوظة في المتصفح.') : L('Data kept for this session only.', 'البيانات محفوظة للجلسة دي بس.')}</div></footer>
    </div>
  </Ctx.Provider>;
}
export function App() { return <Shell />; }
