import React, { useEffect, useRef, useState } from 'react';
import { STAGE_LABEL } from './data';
import { actions } from './store';
import { assistantReply } from './ai';
import { Avatar, Btn, CoMark, DemoNote, Empty, Field, Icon, Tag, ago, cityName, useApp, useL } from './ui';
import { DashTabs, seekerTabs } from './seeker';
import { employerTabs } from './employer';

/* ---------- Messages ---------- */
export function Messages({ id }: { id?: string }) {
  const { db, me, nav, toast } = useApp(); const { L, B, ar } = useL();
  const mine = db.conversations.filter((c: any) => c.seekerId === me.id || c.employerId === me.id);
  const cur = mine.find((c: any) => c.id === id) || (window.innerWidth > 800 ? mine[0] : null);
  const [txt, setTxt] = useState(''); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [cur?.msgs.length, cur?.id]);
  const other = (c: any) => { const oid = c.seekerId === me.id ? c.employerId : c.seekerId; const u = db.users.find((x: any) => x.id === oid); const prof = db.profiles[oid]; const co = db.companies.find((x: any) => x.ownerId === oid); return { oid, name: prof ? B(prof.name) : co ? co.name : u?.name || '?', av: prof ? <Avatar p={prof} size={36} /> : co ? <CoMark c={co} size={36} /> : null }; };
  const tabs = me.role === 'seeker' ? seekerTabs(L) : employerTabs(L);
  const o = cur ? other(cur) : null;
  return <div className="wrap sec"><DashTabs items={tabs} cur="messages" /><h1 className="h1">{L('Messages', 'الرسائل')}</h1>
    <div className={'chat card' + (cur && id ? ' open' : '')}>
      <div className="chat-list">{mine.length ? mine.map((c: any) => { const x = other(c); const last = c.msgs[c.msgs.length - 1]; return <a key={c.id} className={cur?.id === c.id ? 'on' : ''} onClick={() => nav({ name: 'messages', id: c.id })}>{x.av}<span><b>{x.name}</b><small>{last ? (last.kind === 'invite' ? L('Interview invitation', 'دعوة لمقابلة') : last.text.slice(0, 40)) : ''}</small></span></a>; }) : <Empty>{L('No conversations yet.', 'مفيش محادثات لسه.')}</Empty>}</div>
      <div className="chat-main">{cur && o ? <>
        <div className="chat-head"><a className="back-m" onClick={() => nav({ name: 'messages' })}>←</a>{o.av}<b>{o.name}</b>{cur.jobId && <Tag>{B(db.jobs.find((j: any) => j.id === cur.jobId)?.title)}</Tag>}</div>
        <div className="chat-body">{cur.msgs.map((m: any) => <div key={m.id} className={'bubble ' + (m.from === me.id ? 'me' : 'them')}>
          {m.kind === 'invite' ? <div className="invite"><b><Icon n="cal" size={16} /> {L('Interview invitation', 'دعوة لمقابلة')}</b><p>{m.invite.date} · {m.invite.time} · {({ video: L('Video call', 'مكالمة فيديو'), office: L('At the office', 'في المكتب'), phone: L('Phone', 'تليفون') } as any)[m.invite.mode]}</p>
            {m.invite.status === 'pending' ? (m.from !== me.id ? <div className="row"><Btn sm onClick={() => { actions.answerInvite(cur.id, m.id, 'accepted'); actions.send(cur.id, me.id, m.from, L('I accept. See you then.', 'موافق. نتقابل في الميعاد.')); }}>{L('Accept', 'قبول')}</Btn><Btn v="secondary" sm onClick={() => { actions.answerInvite(cur.id, m.id, 'declined'); actions.send(cur.id, me.id, m.from, L('Sorry, I cannot make it. Can we pick another time?', 'للأسف مش هقدر. ممكن نحدد ميعاد تاني؟')); }}>{L('Decline', 'رفض')}</Btn></div> : <small>{L('Waiting for reply', 'في انتظار الرد')}</small>) : <Tag tone={m.invite.status === 'accepted' ? 'ok' : 'miss'}>{m.invite.status === 'accepted' ? L('Accepted', 'اتقبلت') : L('Declined', 'اترفضت')}</Tag>}</div> : m.text}
          <small>{ago(m.ts, L)}</small></div>)}<div ref={end} /></div>
        <form className="chat-input" onSubmit={(e) => { e.preventDefault(); if (!txt.trim()) return; actions.send(cur.id, me.id, o.oid, txt); setTxt(''); }}><input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={L('Write a message…', 'اكتب رسالة…')} dir="auto" /><Btn type="submit"><Icon n="send" size={16} /></Btn></form>
      </> : <Empty>{L('Select a conversation.', 'اختار محادثة.')}</Empty>}</div>
    </div>
    <p className="small muted">{L('Demo: messages are stored only in this browser, so there is no real delivery between devices.', 'تجريبي: الرسائل متخزنة في المتصفح ده بس، فمفيش توصيل حقيقي بين الأجهزة.')}</p>
  </div>;
}

/* ---------- Admin ---------- */
export function Admin({ tab }: { tab?: string }) {
  const { db, nav, toast } = useApp(); const { L, B, ar } = useL(); const t = tab || 'overview';
  const tabs = [['overview', L('Overview', 'نظرة عامة')], ['users', L('Users', 'المستخدمين')], ['companies', L('Companies', 'الشركات')], ['jobs', L('Jobs', 'الوظايف')], ['apps', L('Applications', 'التقديمات')], ['reports', L('Reports', 'البلاغات')]];
  const openReports = db.reports.filter((r: any) => r.status === 'open').length;
  return <div className="wrap sec"><nav className="tabs">{tabs.map(([k, l]) => <a key={k} className={t === k ? 'on' : ''} onClick={() => nav({ name: 'admin', tab: k })}>{l}{k === 'reports' && openReports ? ` (${openReports})` : ''}</a>)}</nav>
    <h1 className="h1">{L('Admin dashboard', 'لوحة المدير')}</h1>
    {t === 'overview' && <><div className="grid4 statrow">{[[db.users.length, L('users', 'مستخدم')], [db.companies.length, L('companies', 'شركة')], [db.jobs.filter((j: any) => j.status === 'open').length, L('open jobs', 'وظيفة مفتوحة')], [db.applications.length, L('applications', 'تقديم')]].map(([n, l]: any) => <div className="card stat" key={l}><b>{n}</b><span>{l}</span></div>)}</div>
      <div className="card"><h3>{L('Recent platform activity', 'آخر نشاط على المنصة')}</h3>{db.activity.slice(0, 10).map((a: any) => <p key={a.id} className="small">• {a.text} <span className="muted">{ago(a.ts, L)}</span></p>)}</div><DemoNote>{L('Admin tools act on demo data in this browser only.', 'أدوات المدير بتشتغل على بيانات تجريبية في المتصفح ده بس.')}</DemoNote></>}
    {t === 'users' && <div className="card table-wrap"><table><thead><tr><th>{L('Name', 'الاسم')}</th><th>{L('Email', 'الإيميل')}</th><th>{L('Role', 'النوع')}</th><th>{L('Status', 'الحالة')}</th><th /></tr></thead><tbody>{db.users.map((u: any) => <tr key={u.id}><td>{u.name}</td><td dir="ltr">{u.email}</td><td>{({ seeker: L('Job seeker', 'باحث'), employer: L('Employer', 'صاحب عمل'), admin: L('Admin', 'مدير') } as any)[u.role]}</td><td><Tag tone={u.status === 'active' ? 'ok' : 'miss'}>{u.status === 'active' ? L('Active', 'نشط') : L('Suspended', 'موقوف')}</Tag></td><td>{u.role !== 'admin' && <Btn v="ghost" sm onClick={() => actions.setUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}>{u.status === 'active' ? L('Suspend', 'إيقاف') : L('Restore', 'تفعيل')}</Btn>}</td></tr>)}</tbody></table></div>}
    {t === 'companies' && <div className="card table-wrap"><table><thead><tr><th>{L('Company', 'الشركة')}</th><th>{L('City', 'المدينة')}</th><th>{L('Type', 'النوع')}</th><th>{L('Verified', 'موثّقة')}</th><th /></tr></thead><tbody>{db.companies.map((c: any) => <tr key={c.id}><td>{c.name}</td><td>{cityName(c.city, ar)}</td><td>{c.type === 'company' ? L('Company', 'شركة') : L('Recruiter', 'فرد')}</td><td>{c.verified ? '✓' : '—'}</td><td><Btn v="ghost" sm onClick={() => actions.verifyCompany(c.id, !c.verified)}>{c.verified ? L('Unverify', 'إلغاء التوثيق') : L('Verify', 'توثيق')}</Btn></td></tr>)}</tbody></table></div>}
    {t === 'jobs' && <div className="card table-wrap"><table><thead><tr><th>{L('Job', 'الوظيفة')}</th><th>{L('Company', 'الشركة')}</th><th>{L('Status', 'الحالة')}</th><th /></tr></thead><tbody>{db.jobs.map((j: any) => <tr key={j.id}><td><a onClick={() => nav({ name: 'job', id: j.id })}>{B(j.title)}</a></td><td>{db.companies.find((c: any) => c.id === j.companyId)?.name}</td><td><Tag tone={j.status === 'open' ? 'ok' : 'miss'}>{j.status === 'open' ? L('Open', 'مفتوحة') : L('Closed', 'مقفولة')}</Tag></td><td><Btn v="ghost" sm onClick={() => actions.setJobStatus(j.id, j.status === 'open' ? 'closed' : 'open')}>{j.status === 'open' ? L('Take down', 'إزالة') : L('Reopen', 'إعادة فتح')}</Btn></td></tr>)}</tbody></table></div>}
    {t === 'apps' && <div className="card table-wrap"><table><thead><tr><th>{L('Candidate', 'المرشح')}</th><th>{L('Job', 'الوظيفة')}</th><th>{L('Stage', 'المرحلة')}</th><th>{L('When', 'امتى')}</th></tr></thead><tbody>{db.applications.map((a: any) => <tr key={a.id}><td>{B(db.profiles[a.userId]?.name) || a.userId}</td><td>{B(db.jobs.find((j: any) => j.id === a.jobId)?.title)}</td><td><Tag>{B(STAGE_LABEL[a.stage])}</Tag></td><td>{ago(a.createdAt, L)}</td></tr>)}</tbody></table></div>}
    {t === 'reports' && (db.reports.length ? <div className="list">{db.reports.map((r: any) => <div className="card app" key={r.id}><div className="grow"><b>{r.kind === 'job' ? L('Job report', 'بلاغ عن وظيفة') : L('User report', 'بلاغ عن مستخدم')}</b> · <span className="muted">{r.kind === 'job' ? B(db.jobs.find((j: any) => j.id === r.targetId)?.title) : B(db.profiles[r.targetId]?.name)}</span><p>{r.reason}</p></div>{r.status === 'open' ? <Btn sm onClick={() => { actions.resolveReport(r.id); toast(L('Marked resolved.', 'اتعلّم إنه اتحل.')); }}>{L('Resolve', 'تم الحل')}</Btn> : <Tag tone="ok">{L('Resolved', 'اتحل')}</Tag>}</div>)}</div> : <Empty>{L('No reports.', 'مفيش بلاغات.')}</Empty>)}
  </div>;
}

/* ---------- AI Assistant ---------- */
export function Assistant() {
  const { db, me } = useApp(); const { L, lang } = useL(); const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<{ who: 'me' | 'ai'; t: any }[]>([]); const [v, setV] = useState(''); const end = useRef<HTMLDivElement>(null);
  const role = me?.role || 'guest';
  const chips = role === 'employer' ? [L('Find matching candidates', 'دوّرلي على مرشحين مناسبين'), L('Improve my job description', 'حسّن وصف الوظيفة'), L('How is the score calculated?', 'النسبة بتتحسب إزاي؟')] : [L('Improve my CV', 'حسّن سيرتي الذاتية'), L('Find jobs for me', 'دوّرلي على وظايف'), L('Why is my match score low?', 'ليه نسبة توافقي قليلة؟')];
  const ask = (q: string) => { if (!q.trim()) return; const ctx = { role, profile: me ? db.profiles[me.id] : undefined, jobs: db.jobs, candidates: Object.values(db.profiles), myJobs: me ? db.jobs.filter((j: any) => db.companies.find((c: any) => c.ownerId === me.id)?.id === j.companyId) : [], lang };
    setMsgs((m) => [...m, { who: 'me', t: q }]); setV(''); assistantReply(q, ctx as any).then((t) => setMsgs((m) => [...m, { who: 'ai', t }])); };
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.length, open]);
  return <>
    <button className="icon-btn ai-btn" onClick={() => { setOpen(!open); setTimeout(() => document.getElementById('ai-panel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50); }} aria-label="AI assistant" title={L('AI assistant', 'المساعد الذكي')}><Icon n={open ? 'x' : 'spark'} size={20} /></button>
    {open && <div id="ai-panel" className="assistant card" role="dialog" aria-label="AI assistant">
      <div className="as-head"><b><Icon n="spark" size={16} /> {L('AI assistant', 'المساعد الذكي')}</b><small>{L('Demo: scripted rules, not a language model', 'تجريبي: قواعد مبرمجة، مش نموذج لغوي')}</small></div>
      <div className="as-body">
        {msgs.length === 0 && <p className="muted small">{L('Hi! I can help with your CV, job descriptions, matches and score explanations.', 'أهلاً! أقدر أساعدك في السيرة الذاتية، وصف الوظايف، التوافق، وشرح النسب.')}</p>}
        {msgs.map((m, i) => <div key={i} className={'bubble ' + (m.who === 'me' ? 'me' : 'them')} style={{ whiteSpace: 'pre-wrap' }}>{typeof m.t === 'string' ? m.t : m.t[lang]}</div>)}<div ref={end} />
      </div>
      <div className="chips as-chips">{chips.map((c) => <button key={c} className="tag" onClick={() => ask(c)}>{c}</button>)}</div>
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); ask(v); }}><input value={v} onChange={(e) => setV(e.target.value)} placeholder={L('Ask or paste a job description…', 'اسأل أو الصق وصف وظيفة…')} dir="auto" /><Btn type="submit"><Icon n="send" size={16} /></Btn></form>
    </div>}
  </>;
}
