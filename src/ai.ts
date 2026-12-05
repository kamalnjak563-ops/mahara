// The ONLY place the UI talks to AI. Today: rule-based functions from match.ts.
// When the `ai` Supabase edge function is deployed with GEMINI_API_KEY and config.js sets aiEnabled: true,
// the same three calls go to Gemini through that function. Any failure falls back to the rule-based answer.
import { cfg, isLive } from './config';
import { sb } from './remote';
import * as local from './match';
import { docxText } from './freelib';
import type { Bi } from './data';

export const aiActive = () => isLive && cfg.ai;

async function call(task: string, payload: any): Promise<any> {
  const { data, error } = await sb.functions.invoke('ai', { body: { task, payload } });
  if (error) throw error; if (data && data.error) throw new Error(String(data.error)); return data;
}
const b64 = (buf: ArrayBuffer) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
const strs = (x: any, n: number) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string' && v.trim()).map((v) => v.trim().slice(0, 80)).slice(0, n) : []);

export type CvResult = { skills: string[]; years: number; education: any[]; experience: any[]; scanned: boolean; ai: boolean; unreadable?: boolean };
const unreadable = (): CvResult => ({ skills: [], years: 0, education: [], experience: [], scanned: false, ai: false, unreadable: true });

// PDF goes to the model as a file; DOCX is turned into plain text in the browser and the text goes to the model.
// If nothing readable comes back, we return `unreadable` and the UI asks the person to confirm or type their skills.
// We never fill in a sample profile.
export async function analyzeCv(file: File, desiredTitle: string): Promise<CvResult> {
  const isPdf = /\.pdf$/i.test(file.name);
  const isDocx = /\.docx$/i.test(file.name);
  let docText = '';
  if (isDocx) { try { docText = await docxText(await file.arrayBuffer()); } catch { return unreadable(); } }
  if (aiActive()) {
    try {
      const r = isPdf
        ? await call('analyze_cv', { fileName: file.name, mime: 'application/pdf', base64: b64(await file.arrayBuffer()), desiredTitle })
        : await call('analyze_cv', { fileName: file.name, mime: 'text/plain', text: docText.slice(0, 30000), desiredTitle });
      const skills = strs(r.skills, 30);
      const years = Math.max(0, Math.min(40, Math.round(+r.years || 0)));
      if (skills.length || years) {
        const edu = (Array.isArray(r.education) ? r.education : []).slice(0, 5).map((e: any) => ({ degree: String(e.degree || '').slice(0, 120), school: String(e.school || '').slice(0, 120), year: String(e.year || '').slice(0, 10) }));
        const exp = (Array.isArray(r.experience) ? r.experience : []).slice(0, 8).map((e: any) => ({ role: String(e.role || '').slice(0, 120), company: String(e.company || '').slice(0, 120), period: String(e.period || '').slice(0, 40), desc: String(e.desc || '').slice(0, 400) }));
        return { skills, years, education: edu, experience: exp, scanned: true, ai: true };
      }
    } catch (e) { console.warn('AI CV analysis failed, falling back to readable text only', e); }
  }
  if (isPdf) return unreadable();               // a PDF cannot be read in the browser, and we will not guess
  const ex = local.extractFromText(docText);
  if (!ex.readable) return unreadable();
  return { skills: ex.skills, years: ex.years, education: [], experience: [], scanned: ex.scanned, ai: false };
}

// Optional natural-language explanation of a match. The numbers always come from matchScore; the model only words them.
export async function explainMatch(candidate: any, job: any, m: local.Match, audience: 'seeker' | 'employer' = 'seeker'): Promise<Bi | null> {
  if (!aiActive()) return null;
  try { const r = await call('explain_match', { audience, candidate: { title: candidate.title, years: candidate.years, skills: candidate.skills, city: candidate.city }, job: { title: job.title, minYears: job.minYears, skills: job.skills, city: job.city, mode: job.mode }, score: m.score, matched: m.matched, missing: m.missing });
    return r && typeof r.en === 'string' && typeof r.ar === 'string' ? { en: r.en.slice(0, 700), ar: r.ar.slice(0, 700) } : null; } catch { return null; }
}

export async function assistantReply(q: string, ctx: local.Ctx): Promise<Bi> {
  if (aiActive()) {
    try {
      const r = await call('assistant', { question: q.slice(0, 4000), role: ctx.role, lang: ctx.lang, profile: ctx.profile ? { title: ctx.profile.title, years: ctx.profile.years, skills: ctx.profile.skills } : null, openJobs: ctx.jobs.slice(0, 12).map((j: any) => ({ title: j.title?.en, skills: j.skills })) });
      if (r && typeof r.en === 'string' && typeof r.ar === 'string') return { en: r.en.slice(0, 2000), ar: r.ar.slice(0, 2000) };
    } catch (e) { console.warn('AI assistant failed, using rule-based fallback', e); }
  }
  return local.assistantReply(q, ctx);
}

export type ParsedJob = { title: string; advertiser: string; city: string; type: string; mode: string; salaryMin: number; salaryMax: number; salaryNote: string; minYears: number; skills: string[]; description: string; contact: string; source: string };
const pick = (v: any, keys: string[]) => (typeof v === 'string' && keys.includes(v) ? v : '');
// Turns a pasted job post (or a public link) into a structured draft. Anything not in the text stays empty.
export async function parseJob(input: string): Promise<ParsedJob> {
  const t = input.trim(); const isUrl = /^https?:\/\/\S+$/i.test(t);
  const r = await call('parse_job', isUrl ? { url: t } : { text: t.slice(0, 12000) });
  const n = (x: any) => Math.max(0, Math.round(+x || 0));
  return { title: String(r.title || '').slice(0, 140), advertiser: String(r.company || '').slice(0, 120), city: pick(r.city, ['Cairo', 'Giza', 'Alexandria', 'Remote', 'Riyadh', 'Dubai']), type: pick(r.type, ['full', 'part', 'contract', 'intern']), mode: pick(r.mode, ['onsite', 'hybrid', 'remote']),
    salaryMin: n(r.salaryMin), salaryMax: n(r.salaryMax), salaryNote: String(r.salaryNote || '').slice(0, 120), minYears: Math.min(40, n(r.minYears)), skills: strs(r.skills, 20), description: String(r.description || '').slice(0, 4000), contact: String(r.contact || '').slice(0, 200), source: isUrl ? t.slice(0, 300) : '' };
}
