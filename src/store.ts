// Data layer. Everything goes through `db` so a real backend (auth + Postgres) can replace this file.
// DEMO MODE: data lives in browser storage when the browser allows it, otherwise in memory for the session.
import { useEffect, useState } from 'react';
import { SEED_CANDIDATES, SEED_COMPANIES, SEED_JOBS, STAGES } from './data';
import { isLive } from './config';
import { fetchAll, profileRow, sb } from './remote';
export const live = isLive;

const KEY = 'mahara.demo.v1';
const mem: Record<string, string> = {};
let persistent = true;
function read(): string | null { try { const v = window.localStorage.getItem(KEY); if (v) return v; } catch { persistent = false; } return mem[KEY] || null; }
function write(v: string) { if (isLive) return; mem[KEY] = v; try { window.localStorage.setItem(KEY, v); } catch { persistent = false; } }
export const storageMode = () => (isLive ? 'server' : persistent ? 'browser' : 'session');

const now = () => Date.now();
const day = 86400000;
let uid = 1000;
export const newId = (p: string) => `${p}${now().toString(36)}${(uid++).toString(36)}`;

function seed(): any {
  const users: any[] = [
    { id: 'demo-seeker', email: 'seeker@demo.mahara', password: 'demo1234', role: 'seeker', name: 'Ahmed Samir', status: 'active', createdAt: now() - 30 * day },
    { id: 'demo-employer', email: 'employer@demo.mahara', password: 'demo1234', role: 'employer', name: 'Nova Pay Recruiting', status: 'active', createdAt: now() - 60 * day },
    { id: 'demo-admin', email: 'admin@demo.mahara', password: 'demo1234', role: 'admin', name: 'Mahara Admin', status: 'active', createdAt: now() - 90 * day },
  ];
  const profiles: any = {};
  SEED_CANDIDATES.forEach((c: any, i) => {
    const id = i === 0 ? 'demo-seeker' : c.id;
    if (i !== 0) users.push({ id, email: `${c.id}@demo.mahara`, password: 'demo1234', role: 'seeker', name: c.name.en, status: 'active', createdAt: now() - (20 + i) * day });
    profiles[id] = { ...c, id, userId: id, cv: i === 0 ? null : { name: c.cvName, size: 120000 + i * 9000, analyzedAt: now() - 5 * day, demo: true } };
  });
  const companies = SEED_COMPANIES.map((c) => ({ ...c, ownerId: c.id === 'co1' ? 'demo-employer' : c.ownerId }));
  companies.forEach((c) => { if (c.ownerId !== 'demo-employer') users.push({ id: c.ownerId, email: `${c.ownerId}@demo.mahara`, password: 'demo1234', role: 'employer', name: `${c.name} Recruiting`, status: 'active', createdAt: now() - 50 * day }); });
  const jobs = SEED_JOBS.map((j: any) => ({ ...j, postedAt: now() - j.postedDaysAgo * day }));
  const applications = [
    { id: 'a1', jobId: 'j1', userId: 's1', stage: 'applied', note: '', createdAt: now() - day },
    { id: 'a2', jobId: 'j1', userId: 's5', stage: 'shortlisted', note: '', createdAt: now() - 2 * day },
    { id: 'a3', jobId: 'j5', userId: 's5', stage: 'interview', note: '', createdAt: now() - 3 * day },
    { id: 'a4', jobId: 'j2', userId: 's2', stage: 'reviewing', note: '', createdAt: now() - 3 * day },
    { id: 'a5', jobId: 'j12', userId: 's7', stage: 'offer', note: '', createdAt: now() - 6 * day },
    { id: 'a6', jobId: 'j4', userId: 's4', stage: 'applied', note: '', createdAt: now() - 2 * day },
    { id: 'a7', jobId: 'j3', userId: 's3', stage: 'reviewing', note: '', createdAt: now() - 2 * day },
    { id: 'a8', jobId: 'j9', userId: 's9', stage: 'applied', note: '', createdAt: now() - day },
  ];
  const conversations = [{
    id: 'c1', seekerId: 'demo-seeker', employerId: 'demo-employer', jobId: 'j1', msgs: [
      { id: 'm1', from: 'demo-employer', kind: 'text', text: 'Hi Ahmed, we saw your profile and think you could be a strong fit for our Senior Frontend role.', ts: now() - 4 * 3600000 },
    ],
  }];
  const notifications = [
    { id: 'n1', userId: 'demo-seeker', text: { en: 'Nova Pay sent you a message about Senior Frontend Engineer.', ar: 'شركة Nova Pay بعتتلك رسالة بخصوص وظيفة مهندس واجهات أمامية أول.' }, ts: now() - 4 * 3600000, read: false, link: { name: 'messages', id: 'c1' } },
    { id: 'n2', userId: 'demo-seeker', text: { en: 'Demo: 3 new jobs match your profile above 80%.', ar: 'تجريبي: ٣ وظائف جديدة بتوافق فوق ٨٠٪ مع ملفك.' }, ts: now() - 20 * 3600000, read: false, link: { name: 'jobs' } },
    { id: 'n3', userId: 'demo-employer', text: { en: 'New application for Senior Frontend Engineer.', ar: 'تقديم جديد على وظيفة مهندس واجهات أمامية أول.' }, ts: now() - 3600000, read: false, link: { name: 'dash' } },
  ];
  const reports = [
    { id: 'r1', kind: 'job', targetId: 'j10', reason: 'Salary listed does not match the description (demo report).', status: 'open', createdAt: now() - 2 * day },
    { id: 'r2', kind: 'user', targetId: 's6', reason: 'Possible duplicate profile (demo report).', status: 'open', createdAt: now() - 4 * day },
  ];
  const activity = [
    { id: 'ac1', ts: now() - 3600000, text: 'Application submitted (demo)' }, { id: 'ac2', ts: now() - 5 * 3600000, text: 'Job published: Machine Learning Engineer (demo)' },
  ];
  return { v: 1, lang: 'ar', session: null, users, profiles, companies, jobs, applications, conversations, notifications, reports, activity };
}

const LANG = 'mahara.lang';
const savedLang = () => { try { return window.localStorage.getItem(LANG) || 'ar'; } catch { return 'ar'; } };
const empty = () => ({ v: 1, lang: savedLang(), session: null, recovering: false, ready: false, users: [], profiles: {}, companies: [], jobs: [], applications: [], conversations: [], notifications: [], reports: [], activity: [] });
let state: any = isLive ? empty() : (() => { try { const r = read(); if (r) return JSON.parse(r); } catch { /* ignore */ } return seed(); })();
const subs = new Set<() => void>();
export function commit(fn: (s: any) => void) { const next = JSON.parse(JSON.stringify(state)); fn(next); state = next; write(JSON.stringify(state)); subs.forEach((f) => f()); }
export function useDb(): any { const [, tick] = useState(0); useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []); return state; }
export const getDb = () => state;
export function resetDemo() { if (isLive) return; state = seed(); write(JSON.stringify(state)); subs.forEach((f) => f()); }

export const log = (s: any, text: string) => s.activity.unshift({ id: newId('ac'), ts: now(), text });
export const notify = (s: any, userId: string, en: string, ar: string, link?: any) => s.notifications.unshift({ id: newId('n'), userId, text: { en, ar }, ts: now(), read: false, link });

// ---- demo actions (browser-only) ----
const demoActions: any = {
  setLang: (lang: string) => commit((s) => { s.lang = lang; }),
  login(email: string, password: string): string | null {
    const u = state.users.find((x: any) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || u.password !== password) return 'bad';
    if (u.status === 'suspended') return 'suspended';
    commit((s) => { s.session = u.id; }); return null;
  },
  logout: () => commit((s) => { s.session = null; }),
  deleteAccount: async () => false,
  signup(p: { name: string; email: string; password: string; role: string; company?: string; recruiterType?: string }): string | null {
    if (state.users.some((x: any) => x.email.toLowerCase() === p.email.trim().toLowerCase())) return 'exists';
    const id = newId('u');
    commit((s) => {
      s.users.push({ id, email: p.email.trim(), password: p.password, role: p.role, name: p.name, status: 'active', createdAt: now() });
      if (p.role === 'seeker') s.profiles[id] = { id, userId: id, name: { en: p.name, ar: p.name }, headline: { en: '', ar: '' }, title: '', city: 'Cairo', years: 0, skills: [], salary: 0, mode: 'hybrid', type: 'full', about: { en: '', ar: '' }, education: [], experience: [], photo: '', cv: null, openToWork: true };
      else s.companies.push({ id: newId('co'), ownerId: id, name: p.company || p.name, industry: { en: '', ar: '' }, size: '', city: 'Cairo', about: { en: '', ar: '' }, website: '', verified: false, type: p.recruiterType || 'company', hue: 215 });
      s.session = id; log(s, `New ${p.role} account (demo)`);
      notify(s, id, 'Welcome to Mahara. This is a demo: nothing you enter leaves this browser.', 'أهلاً بيك في مهارة. دي نسخة تجريبية: أي حاجة بتدخلها بتفضل في المتصفح بس.');
    });
    return null;
  },
  resetPassword(email: string, pw: string): boolean {
    if (!state.users.some((x: any) => x.email.toLowerCase() === email.trim().toLowerCase())) return false;
    commit((s) => { const u = s.users.find((x: any) => x.email.toLowerCase() === email.trim().toLowerCase()); u.password = pw; }); return true;
  },
  saveProfile: (id: string, patch: any) => commit((s) => { s.profiles[id] = { ...s.profiles[id], ...patch }; const u = s.users.find((x: any) => x.id === id); if (u && patch.name) u.name = patch.name.en || patch.name.ar || u.name; }),
  saveCompany: (id: string, patch: any) => commit((s) => { const c = s.companies.find((x: any) => x.id === id); Object.assign(c, patch); }),
  postJob(j: any) { const id = newId('j'); commit((s) => { s.jobs.unshift({ ...j, id, status: 'open', postedAt: now(), postedDaysAgo: 0 }); log(s, `Job published: ${j.title.en || j.title.ar} (demo)`); }); return id; },
  setJobStatus: (id: string, status: string) => commit((s) => { s.jobs.find((x: any) => x.id === id).status = status; }),
  apply(jobId: string, userId: string, note: string) {
    if (state.applications.some((a: any) => a.jobId === jobId && a.userId === userId)) return false;
    commit((s) => {
      s.applications.unshift({ id: newId('a'), jobId, userId, stage: 'applied', note, createdAt: now() });
      const job = s.jobs.find((x: any) => x.id === jobId); const co = s.companies.find((c: any) => c.id === job.companyId);
      notify(s, co.ownerId, `New application for ${job.title.en}.`, `تقديم جديد على وظيفة ${job.title.ar}.`, { name: 'dash' });
      log(s, 'Application submitted (demo)');
    }); return true;
  },
  setStage(appId: string, stage: string) {
    commit((s) => {
      const a = s.applications.find((x: any) => x.id === appId); a.stage = stage;
      const job = s.jobs.find((x: any) => x.id === a.jobId); const sl: any = { applied: ['Applied', 'تم التقديم'], reviewing: ['In review', 'قيد المراجعة'], shortlisted: ['Shortlisted', 'في القائمة المختصرة'], interview: ['Interview', 'مقابلة'], offer: ['Offer', 'عرض وظيفي'], rejected: ['Not selected', 'لم يتم الاختيار'] };
      notify(s, a.userId, `${job.title.en}: status changed to "${sl[stage][0]}".`, `${job.title.ar}: الحالة بقت "${sl[stage][1]}".`, { name: 'applications' });
    });
  },
  send(convId: string | null, from: string, to: string, text: string, jobId?: string, invite?: any): string {
    let id = convId || '';
    commit((s) => {
      let c = id ? s.conversations.find((x: any) => x.id === id) : null;
      if (!c) {
        const seekerId = s.users.find((u: any) => u.id === from)?.role === 'seeker' ? from : to; const employerId = seekerId === from ? to : from;
        c = s.conversations.find((x: any) => x.seekerId === seekerId && x.employerId === employerId);
        if (!c) { c = { id: newId('c'), seekerId, employerId, jobId: jobId || null, msgs: [] }; s.conversations.unshift(c); }
        id = c.id;
      }
      c.msgs.push({ id: newId('m'), from, kind: invite ? 'invite' : 'text', text, ts: now(), invite: invite ? { ...invite, status: 'pending' } : undefined });
      const fromName = s.users.find((u: any) => u.id === from)?.name || '';
      notify(s, to, invite ? `${fromName} sent you an interview invitation.` : `New message from ${fromName}.`, invite ? `${fromName} بعتلك دعوة لمقابلة.` : `رسالة جديدة من ${fromName}.`, { name: 'messages', id: c.id });
    });
    return id;
  },
  answerInvite: (convId: string, msgId: string, status: string) => commit((s) => { const m = s.conversations.find((c: any) => c.id === convId).msgs.find((x: any) => x.id === msgId); m.invite.status = status; }),
  markRead: (userId: string) => commit((s) => { s.notifications.forEach((n: any) => { if (n.userId === userId) n.read = true; }); }),
  setUserStatus: (id: string, status: string) => commit((s) => { s.users.find((u: any) => u.id === id).status = status; log(s, `User ${status} (demo)`); }),
  verifyCompany: (id: string, v: boolean) => commit((s) => { s.companies.find((c: any) => c.id === id).verified = v; }),
  resolveReport: (id: string) => commit((s) => { s.reports.find((r: any) => r.id === id).status = 'resolved'; }),
  report(kind: string, targetId: string, reason: string) { commit((s) => { s.reports.unshift({ id: newId('r'), kind, targetId, reason, status: 'open', createdAt: now() }); }); },
};
export { STAGES };


// ---- live actions (Supabase). Same names and shapes as the demo actions so the UI does not change. ----
const errs = new Set<(m: string) => void>();
export const onError = (f: (m: string) => void) => { errs.add(f); return () => { errs.delete(f); }; };
const fail = (e: any, what: string) => { console.error(what, e); errs.forEach((f) => f(what)); refresh(); };
const uuid = () => (globalThis.crypto && 'randomUUID' in globalThis.crypto ? globalThis.crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));
const run = (p: any, what: string) => Promise.resolve(p).then((r: any) => { if (r && r.error) fail(r.error, what); else refresh(); }, (e) => fail(e, what));

let timer: any = null; let busy = false; let again = false;
export function refresh(delay = 250) { clearTimeout(timer); timer = setTimeout(hydrate, delay); }
export async function hydrate() {
  if (busy) { again = true; return; } busy = true;
  try {
    const next = await fetchAll();
    const keep = { lang: state.lang, recovering: state.recovering };
    state = { ...state, ...next, ...keep, ready: true };
    subs.forEach((f) => f());
  } catch (e) { console.error('hydrate', e); if (!state.ready) { state = { ...state, ready: true }; subs.forEach((f) => f()); } }
  finally { busy = false; if (again) { again = false; refresh(); } }
}

let chan: any = null;
function startRealtime() {
  if (chan) return;
  chan = sb.channel('mahara-live');
  ['messages', 'notifications', 'applications'].forEach((t) => chan.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => refresh(150)));
  chan.subscribe();
  setInterval(() => { if (state.session && document.visibilityState === 'visible') refresh(0); }, 30000);
}
if (isLive) {
  sb.auth.onAuthStateChange((ev) => {
    if (ev === 'PASSWORD_RECOVERY') { state = { ...state, recovering: true }; subs.forEach((f) => f()); }
    if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'TOKEN_REFRESHED' || ev === 'INITIAL_SESSION') setTimeout(() => refresh(0), 0);
  });
  startRealtime();
  refresh(0);
}

const meId = () => state.session as string;
const liveActions: any = {
  setLang: (lang: string) => { try { window.localStorage.setItem(LANG, lang); } catch { /* ignore */ } commit((s) => { s.lang = lang; }); },
  async login(email: string, password: string) {
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return /confirm/i.test(error.message) ? 'unconfirmed' : 'bad';
    await hydrate();
    const me = state.users.find((u: any) => u.id === state.session);
    if (me?.status === 'suspended') { await sb.auth.signOut(); await hydrate(); return 'suspended'; }
    return null;
  },
  async logout() { await sb.auth.signOut(); commit((s) => { s.session = null; s.users = []; s.profiles = {}; s.applications = []; s.conversations = []; s.notifications = []; s.reports = []; s.activity = []; }); refresh(0); },
  async signup(p: { name: string; email: string; password: string; role: string; company?: string; recruiterType?: string }) {
    const { data, error } = await sb.auth.signUp({ email: p.email.trim(), password: p.password, options: { data: { name: p.name, role: p.role, company: p.company || '', recruiterType: p.recruiterType || 'company' }, emailRedirectTo: window.location.origin + window.location.pathname } });
    if (error) { const code = (error as any).code || String((error as any).status || ''); return /registered|exists/i.test(error.message) ? 'exists' : /password/i.test(error.message) ? 'weak' : code === 'over_email_send_rate_limit' ? 'ratelimit' : 'error:' + code + ': ' + error.message; }
    if (data.user && data.user.identities && data.user.identities.length === 0) return 'exists';
    if (!data.session) return 'confirm';
    await hydrate(); return null;
  },
  async deleteAccount() {
    const { data, error } = await sb.functions.invoke('delete-account', { body: {} });
    if (error || !data || !data.ok) return false;
    await sb.auth.signOut().catch(() => {}); commit((s) => { s.session = null; s.users = []; s.profiles = {}; s.applications = []; s.conversations = []; s.notifications = []; s.reports = []; s.activity = []; }); refresh(0); return true;
  },
  async requestReset(email: string) { const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + window.location.pathname }); return error ? 'error' : null; },
  async setNewPassword(pw: string) { const { error } = await sb.auth.updateUser({ password: pw }); if (!error) commit((s) => { s.recovering = false; }); return error ? 'error' : null; },
  resetPassword: () => false,
  saveProfile(id: string, patch: any) {
    commit((s) => { s.profiles[id] = { ...s.profiles[id], ...patch }; const u = s.users.find((x: any) => x.id === id); if (u && patch.name) u.name = patch.name.en || patch.name.ar || u.name; });
    run(sb.from('profiles').upsert(profileRow(state.profiles[id])), 'save profile');
  },
  saveCompany(id: string, patch: any) {
    commit((s) => { Object.assign(s.companies.find((x: any) => x.id === id), patch); });
    const { name, industry, about, size, website, city } = patch; const row: any = { name, industry, about, size, website, city };
    Object.keys(row).forEach((k) => row[k] === undefined && delete row[k]);
    run(sb.from('companies').update(row).eq('id', id), 'save company');
  },
  postJob(j: any) {
    const id = uuid();
    commit((s) => { s.jobs.unshift({ ...j, id, status: 'open', postedAt: now(), postedDaysAgo: 0 }); });
    run(sb.from('jobs').insert({ id, company_id: j.companyId, title: j.title, description: j.desc, city: j.city, mode: j.mode, type: j.type, min_years: j.minYears || 0, salary_min: j.salaryMin || 0, salary_max: j.salaryMax || 0, skills: j.skills || [], source: j.source || '' }), 'post job');
    return id;
  },
  setJobStatus(id: string, status: string) { commit((s) => { s.jobs.find((x: any) => x.id === id).status = status; }); run(sb.from('jobs').update({ status }).eq('id', id), 'update job'); },
  apply(jobId: string, userId: string, note: string) {
    if (state.applications.some((a: any) => a.jobId === jobId && a.userId === userId)) return false;
    commit((s) => { s.applications.unshift({ id: uuid(), jobId, userId, stage: 'applied', note, createdAt: now() }); });
    run(sb.from('applications').insert({ job_id: jobId, user_id: userId, note }), 'apply'); return true;
  },
  setStage(appId: string, stage: string) { commit((s) => { s.applications.find((x: any) => x.id === appId).stage = stage; }); run(sb.from('applications').update({ stage }).eq('id', appId), 'update stage'); },
  send(convId: string | null, from: string, to: string, text: string, jobId?: string, invite?: any): string {
    let id = convId || '';
    const mid = uuid(); const inv = invite ? { ...invite, status: 'pending' } : null; let created: any = null;
    commit((s) => {
      let c = id ? s.conversations.find((x: any) => x.id === id) : null;
      if (!c) {
        const seekerId = s.users.find((u: any) => u.id === from)?.role === 'seeker' ? from : to; const employerId = seekerId === from ? to : from;
        c = s.conversations.find((x: any) => x.seekerId === seekerId && x.employerId === employerId);
        if (!c) { c = { id: uuid(), seekerId, employerId, jobId: jobId || null, msgs: [] }; s.conversations.unshift(c); created = c; }
        id = c.id;
      }
      c.msgs.push({ id: mid, from, kind: invite ? 'invite' : 'text', text, ts: now(), invite: inv || undefined });
    });
    (async () => {
      try {
        if (created) { const { error } = await sb.from('conversations').insert({ id: created.id, seeker_id: created.seekerId, employer_id: created.employerId, job_id: created.jobId }); if (error) throw error; }
        const { error } = await sb.from('messages').insert({ id: mid, conversation_id: id, from_id: from, kind: invite ? 'invite' : 'text', text, invite: inv }); if (error) throw error; refresh();
      } catch (e) { fail(e, 'send message'); }
    })();
    return id;
  },
  answerInvite(convId: string, msgId: string, status: string) {
    commit((s) => { s.conversations.find((c: any) => c.id === convId).msgs.find((x: any) => x.id === msgId).invite.status = status; });
    const m = state.conversations.find((c: any) => c.id === convId).msgs.find((x: any) => x.id === msgId);
    run(sb.from('messages').update({ invite: m.invite }).eq('id', msgId), 'answer invite');
  },
  markRead(userId: string) { commit((s) => { s.notifications.forEach((n: any) => { if (n.userId === userId) n.read = true; }); }); sb.from('notifications').update({ read: true }).eq('user_id', userId).eq('read', false).then(() => {}, () => {}); },
  setUserStatus(id: string, status: string) { commit((s) => { s.users.find((u: any) => u.id === id).status = status; }); run(sb.from('app_users').update({ status }).eq('id', id), 'update user'); },
  verifyCompany(id: string, v: boolean) { commit((s) => { s.companies.find((c: any) => c.id === id).verified = v; }); run(sb.from('companies').update({ verified: v }).eq('id', id), 'verify company'); },
  resolveReport(id: string) { commit((s) => { s.reports.find((r: any) => r.id === id).status = 'resolved'; }); run(sb.from('reports').update({ status: 'resolved' }).eq('id', id), 'resolve report'); },
  report(kind: string, targetId: string, reason: string) { run(sb.from('reports').insert({ reporter_id: meId(), kind, target_id: String(targetId), reason: reason.slice(0, 1000) }), 'send report'); },
};
export const actions: any = isLive ? liveActions : demoActions;
