import React, { createContext, useContext } from 'react';
import { Bi, CITIES, MODES, TYPES } from './data';
import { scoreTone } from './match';
import { actions, live } from './store';

export type Route = { name: string; id?: string; q?: string; tab?: string; kind?: string };
export const Ctx = createContext<any>(null);
export const useApp = () => useContext(Ctx);

export function useL() {
  const { lang } = useApp();
  return {
    lang, ar: lang === 'ar',
    L: (en: string, ar: string) => (lang === 'ar' ? ar : en),
    B: (b: any) => (b == null ? '' : typeof b === 'string' ? b : (lang === 'ar' ? b.ar || b.en : b.en || b.ar) || ''),
  };
}

const P: Record<string, string> = {
  search: 'M11 4a7 7 0 105 11.9l4 4 1.4-1.4-4-4A7 7 0 0011 4zm0 2a5 5 0 110 10 5 5 0 010-10z',
  pin: 'M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 119.5 9 2.5 2.5 0 0112 11.5z',
  brief: 'M9 4h6a2 2 0 012 2v1h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V8a1 1 0 011-1h3V6a2 2 0 012-2zm0 2v1h6V6H9z',
  user: 'M12 12a4.5 4.5 0 100-9 4.5 4.5 0 000 9zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z',
  users: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm7 1a3 3 0 100-6 3 3 0 000 6zM9 13c-3.3 0-6 1.8-6 4v2h12v-2c0-2.2-2.7-4-6-4zm7 .5c-.6 0-1.2.1-1.7.2 1.1.9 1.7 2 1.7 3.3v2h5v-1.5c0-2.2-2.2-4-5-4z',
  upload: 'M12 3l5 5h-3.5v6h-3V8H7l5-5zM5 17h14v3H5z',
  spark: 'M12 2l1.8 5.7L19.5 9.5l-5.7 1.8L12 17l-1.8-5.7L4.5 9.5l5.7-1.8L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z',
  chat: 'M4 4h16a1 1 0 011 1v11a1 1 0 01-1 1H9l-5 4V5a1 1 0 011-1z',
  bell: 'M12 22a2.5 2.5 0 002.4-2h-4.8A2.5 2.5 0 0012 22zm7-5V11a7 7 0 00-5-6.7V3a2 2 0 00-4 0v1.3A7 7 0 005 11v6l-2 2v1h18v-1l-2-2z',
  check: 'M9.5 16.2L5.3 12l-1.4 1.4 5.6 5.6L21 7.5 19.6 6z',
  x: 'M6.4 5L5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4L13.4 12 19 6.4 17.6 5 12 10.6z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  arrow: 'M4 11h12.2l-5.6-5.6L12 4l8 8-8 8-1.4-1.4 5.6-5.6H4z',
  menu: 'M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z',
  shield: 'M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z',
  chart: 'M4 20V4h2v14h14v2H4zm4-4V9h3v7H8zm5 0V5h3v11h-3zm5 0v-4h3v4h-3z',
  file: 'M6 2h8l5 5v14a1 1 0 01-1 1H6a1 1 0 01-1-1V3a1 1 0 011-1zm7 1.5V8h4.5L13 3.5z',
  cal: 'M7 2h2v2h6V2h2v2h3a1 1 0 011 1v15a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1h3V2zm-2 8v9h14v-9H5z',
  globe: 'M12 2a10 10 0 100 20 10 10 0 000-20zm-1 2.1V8H8.2A8 8 0 0111 4.1zM4.3 11H8a15 15 0 00.3 2H4.5a8 8 0 01-.2-2zm0 0',
  flag: 'M5 2h2v20H5zm3 1h11l-2.5 4.5L19 12H8z',
  send: 'M3 20l18-8L3 4v6l11 2-11 2z',
};
export function Icon({ n, size = 18 }: { n: string; size?: number }) {
  return <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={P[n] || P.spark} /></svg>;
}

export function Logo({ light }: { light?: boolean }) {
  const { lang } = useApp();
  return <span className={'logo' + (light ? ' on-dark' : '')}>
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#2F6BFF" /><path d="M7 23V10l9 8 9-8v13" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx="16" cy="9" r="2.4" fill="#fff" /></svg>
    <b>{lang === 'ar' ? 'مهارة' : 'Mahara'}</b>
  </span>;
}

export function Avatar({ p, size = 44 }: { p: any; size?: number }) {
  const { B } = useL();
  const name = B(p.name) || '?';
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  if (p.photo) return <img className="avatar" style={{ width: size, height: size }} src={p.photo} alt={name} />;
  return <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4, background: `linear-gradient(135deg,hsl(${hue} 70% 45%),hsl(${(hue + 40) % 360} 70% 30%))` }} aria-label={name}>{[...name.trim()][0]}</span>;
}
export function CoMark({ c, size = 44 }: { c: any; size?: number }) {
  return <span className="avatar sq" style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg,hsl(${c.hue || 215} 65% 45%),hsl(${((c.hue || 215) + 30) % 360} 65% 28%))` }}>{[...c.name][0]}</span>;
}

export function Score({ n, size = 56 }: { n: number; size?: number }) {
  const r = (size - 8) / 2; const c = 2 * Math.PI * r;
  return <span className={'score ' + scoreTone(n)} style={{ width: size, height: size }} title="Demo score">
    <svg width={size} height={size}><circle cx={size / 2} cy={size / 2} r={r} className="track" /><circle cx={size / 2} cy={size / 2} r={r} className="arc" strokeDasharray={`${(c * n) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} /></svg>
    <b>{n}%</b>
  </span>;
}

export function Tag({ children, tone }: { children: any; tone?: string }) { return <span className={'tag ' + (tone || '')}>{children}</span>; }
export function SkillChips({ skills, matched }: { skills: string[]; matched?: string[] }) {
  return <div className="chips">{skills.map((s) => <Tag key={s} tone={matched ? (matched.includes(s) ? 'ok' : 'miss') : ''}>{matched && (matched.includes(s) ? '✓ ' : '+ ')}{s}</Tag>)}</div>;
}
export function DemoNote({ children }: { children?: any }) {
  const { L } = useL();
  return <p className="demo-note"><Icon n="flag" size={14} /> {children || L(live ? 'Rule-based score. Not a prediction of being hired.' : 'Demo data and a rule-based demo score. Not a prediction of being hired.', live ? 'نسبة بقواعد بسيطة. مش توقع إنك هتتوظف.' : 'بيانات تجريبية ونسبة تجريبية بقواعد بسيطة. مش توقع إنك هتتوظف.')}</p>;
}
export function Btn({ children, v, onClick, type, disabled, full, sm }: any) {
  return <button type={type || 'button'} className={'btn ' + (v || 'primary') + (full ? ' full' : '') + (sm ? ' sm' : '')} onClick={onClick} disabled={disabled}>{children}</button>;
}
export function Field({ label, children, hint }: any) { return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>; }
export function Empty({ children }: any) { return <div className="empty">{children}</div>; }

export const money = (n: number) => n.toLocaleString('en-US');
export function salaryText(j: any, L: any) { if (!j.salaryMin && !j.salaryMax) return L('Not stated', 'مش معلن'); return `${money(j.salaryMin)} - ${money(j.salaryMax)} ${L('EGP / month', 'جنيه / شهر')}`; }
export const cityName = (c: string, ar: boolean) => (CITIES[c] ? (ar ? CITIES[c].ar : CITIES[c].en) : c);
// Free-text city with suggestions drawn from the cities that actually appear in the data,
// so a candidate in Mansoura or Aswan is not forced into the six seeded ones.
let cityListSeq = 0;
export function CityInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const { db } = useApp(); const { L, ar } = useL();
  const id = React.useMemo(() => 'cities-' + (++cityListSeq), []);
  const opts = Array.from(new Set([
    ...Object.keys(CITIES).map((c) => (ar ? CITIES[c].ar : CITIES[c].en)),
    ...((db && db.jobs) || []).map((j: any) => String(j.city || '').trim()),
    ...((db && db.companies) || []).map((c: any) => String(c.city || '').trim()),
    String(value || '').trim(),
  ].filter(Boolean)));
  return <>
    <input list={id} value={value} placeholder={placeholder || L('Type your city', 'اكتب مدينتك')} onChange={(e) => onChange(e.target.value)} />
    <datalist id={id}>{opts.map((o) => <option key={o} value={o} />)}</datalist>
  </>;
}
export const typeName = (t: string, ar: boolean) => (ar ? TYPES[t]?.ar : TYPES[t]?.en);
export const modeName = (t: string, ar: boolean) => (ar ? MODES[t]?.ar : MODES[t]?.en);
export function ago(ts: number, L: any) {
  const m = Math.max(1, Math.round((Date.now() - ts) / 60000));
  if (m < 60) return L(`${m} min ago`, `من ${m} دقيقة`);
  const h = Math.round(m / 60); if (h < 24) return L(`${h} h ago`, `من ${h} ساعة`);
  const d = Math.round(h / 24); return L(`${d} d ago`, `من ${d} يوم`);
}
export type { Bi };

export function ConsentLine() {
  const { nav, me } = useApp(); const { L } = useL();
  const a = (fn: () => void, t: string) => <a className="lnk" onClick={fn} role="link" tabIndex={0}>{t}</a>;
  return <p className="consent-line">{L('A PDF\'s text is sent to Google Gemini for analysis. On the free tier Google may use it to improve its products. To avoid that, upload a DOCX (read in your browser) or ', 'نص ملف الـ PDF بيتبعت لـ Google Gemini عشان يتحلل، وفي النسخة المجانية ممكن جوجل تستخدمه لتحسين منتجاتها. لو مش عايز كده، ارفع DOCX (بيتقرا في متصفحك) أو ')}
    {a(() => nav(me ? { name: me.role === 'seeker' ? 'profile' : 'dash' } : { name: 'signup', kind: 'seeker' }), L('enter your details by hand', 'اكتب بياناتك بإيدك'))}. {a(() => nav({ name: 'privacy' }), L('Details', 'التفاصيل'))}</p>;
}

export function DeleteAccount() {
  const { nav, toast } = useApp(); const { L } = useL(); const [step, setStep] = React.useState(0); const [busy, setBusy] = React.useState(false);
  if (!live) return null;
  return <div className="card"><h3>{L('Delete my account', 'احذف حسابي')}</h3>
    <p className="muted small">{L('Deletes your account and all your data, including CV files. This cannot be undone.', 'بيمسح حسابك وكل بياناتك، ومنها ملفات السيرة. ومينفعش يتراجع عنه.')} <a className="lnk" onClick={() => nav({ name: 'privacy' })}>{L('Privacy', 'الخصوصية')}</a></p>
    {step === 0 ? <Btn v="secondary" sm onClick={() => setStep(1)}>{L('Delete my account', 'احذف حسابي')}</Btn>
      : <div className="row"><Btn sm disabled={busy} onClick={async () => { setBusy(true); const ok = await actions.deleteAccount(); setBusy(false); if (ok) { toast(L('Your account was deleted.', 'حسابك اتمسح.')); nav({ name: 'landing' }); } else toast(L('Could not delete. Try again.', 'معرفناش نمسح. جرّب تاني.')); }}>{L('Yes, delete everything', 'أيوه، امسح كل حاجة')}</Btn><Btn v="ghost" sm onClick={() => setStep(0)}>{L('Cancel', 'إلغاء')}</Btn></div>}
  </div>;
}
