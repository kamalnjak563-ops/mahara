// Supabase client + row <-> UI object mapping. The UI keeps using the same plain objects as the demo store.
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { cfg } from './config';

export const sb: SupabaseClient = createClient(cfg.url || 'http://localhost', cfg.key || 'none', { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

const ts = (s: string) => Date.parse(s) || Date.now();
const DAY = 86400000;

export const mapCompany = (r: any) => ({ id: r.id, ownerId: r.owner_id, name: r.name, industry: r.industry, size: r.size, city: r.city, about: r.about, website: r.website, verified: r.verified, type: r.type, hue: r.hue, isSample: r.is_sample });
export const mapJob = (r: any) => ({ id: r.id, companyId: r.company_id, title: r.title, desc: r.description, city: r.city, mode: r.mode, type: r.type, minYears: r.min_years, salaryMin: r.salary_min, salaryMax: r.salary_max, skills: r.skills || [], source: r.source || '', status: r.status, featured: r.featured, postedAt: ts(r.posted_at), postedDaysAgo: Math.max(0, Math.floor((Date.now() - ts(r.posted_at)) / DAY)) });
export const mapApp = (r: any) => ({ id: r.id, jobId: r.job_id, userId: r.user_id, stage: r.stage, note: r.note, createdAt: ts(r.created_at) });
export const mapProfile = (r: any) => ({ education: [], experience: [], photo: '', cv: null, headline: { en: '', ar: '' }, about: { en: '', ar: '' }, ...(r.data || {}), id: r.user_id, userId: r.user_id, title: r.title, city: r.city, years: r.years, skills: r.skills || [], salary: r.salary, mode: r.mode, type: r.type, openToWork: r.open_to_work });
export const mapUser = (r: any) => ({ id: r.id, email: r.email, role: r.role, name: r.name, status: r.status, createdAt: ts(r.created_at) });
export const mapNote = (r: any) => ({ id: r.id, userId: r.user_id, text: r.text, link: r.link || undefined, read: r.read, ts: ts(r.created_at) });
export const mapReport = (r: any) => ({ id: r.id, kind: r.kind, targetId: r.target_id, reason: r.reason, status: r.status, createdAt: ts(r.created_at) });
export const mapMsg = (r: any) => ({ id: r.id, from: r.from_id, kind: r.kind, text: r.text, ts: ts(r.created_at), invite: r.invite || undefined });

export function profileRow(p: any) {
  const { id, userId, title, city, years, skills, salary, mode, type, openToWork, ...rest } = p;
  return { user_id: userId || id, title: title || '', city: city || 'Cairo', years: Math.max(0, Math.min(60, +years || 0)), skills: skills || [], salary: Math.max(0, +salary || 0), mode: mode || 'hybrid', type: type || 'full', open_to_work: openToWork !== false, data: rest };
}

export async function fetchAll(): Promise<any> {
  const { data: s } = await sb.auth.getSession();
  const uid = s.session?.user.id || null;
  const get = async (t: string, f?: (q: any) => any) => { const { data, error } = await (f ? f(sb.from(t).select('*')) : sb.from(t).select('*')).limit(1000); if (error) throw error; return data || []; };
  const [companies, jobs] = await Promise.all([get('companies'), get('jobs', (q) => q.order('posted_at', { ascending: false }))]);
  const out: any = { session: uid, users: [], profiles: {}, companies: companies.map(mapCompany), jobs: jobs.map(mapJob), applications: [], conversations: [], notifications: [], reports: [], activity: [] };
  if (!uid) return out;
  const [users, profiles, apps, convs, msgs, notes, reports, activity] = await Promise.all([
    get('app_users'), get('profiles'), get('applications', (q) => q.order('created_at', { ascending: false })),
    get('conversations'), get('messages', (q) => q.order('created_at', { ascending: true })),
    get('notifications', (q) => q.order('created_at', { ascending: false })), get('reports', (q) => q.order('created_at', { ascending: false })),
    get('activity_log', (q) => q.order('created_at', { ascending: false })).catch(() => []),
  ]);
  out.users = users.map(mapUser);
  profiles.forEach((r: any) => { out.profiles[r.user_id] = mapProfile(r); });
  // other people's emails are never visible to us, so build display-only user rows for them
  const known = new Set(out.users.map((u: any) => u.id));
  Object.values(out.profiles).forEach((p: any) => { if (!known.has(p.userId)) { out.users.push({ id: p.userId, email: '', role: 'seeker', name: p.name?.en || p.name?.ar || '', status: 'active', createdAt: Date.now() }); known.add(p.userId); } });
  out.companies.forEach((c: any) => { if (c.ownerId && !known.has(c.ownerId)) { out.users.push({ id: c.ownerId, email: '', role: 'employer', name: c.name, status: 'active', createdAt: Date.now() }); known.add(c.ownerId); } });
  out.users.forEach((u: any) => { const p = out.profiles[u.id]; if (p && u.role === 'seeker') u.name = p.name?.en || p.name?.ar || u.name; });
  out.applications = apps.map(mapApp);
  out.conversations = convs.map((c: any) => ({ id: c.id, seekerId: c.seeker_id, employerId: c.employer_id, jobId: c.job_id, msgs: msgs.filter((m: any) => m.conversation_id === c.id).map(mapMsg) }));
  out.notifications = notes.map(mapNote);
  out.reports = reports.map(mapReport);
  out.activity = activity.map((a: any) => ({ id: a.id, ts: ts(a.created_at), text: a.text }));
  return out;
}

export async function uploadCv(userId: string, file: File): Promise<string> {
  const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80) || 'cv';
  const path = `${userId}/${Date.now()}_${safe}`;
  const { error } = await sb.storage.from('cvs').upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw error;
  return path;
}
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const path = `${userId}/avatar_${Date.now()}`;
  const { error } = await sb.storage.from('avatars').upload(path, file, { contentType: file.type, upsert: true });
  if (error) throw error;
  return sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}
export async function cvLink(path: string): Promise<string | null> {
  const { data } = await sb.storage.from('cvs').createSignedUrl(path, 300); return data?.signedUrl || null;
}
