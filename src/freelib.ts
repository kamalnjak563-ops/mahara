// Free CV check (no account). PDF goes to the `cv-check` edge function (Gemini, nothing stored).
// DOCX is read inside the browser and never leaves it. The result can wait in this browser until sign-up.
import { cfg } from './config';
import { SKILLS } from './data';
import { arSkillsInText } from './arskills';

const KEYQ = 'mahara_cvcheck_q'; const KEYP = 'mahara_pending_cv'; export const BROWSER_LIMIT = 3;
const today = () => new Date().toISOString().slice(0, 10);
export function quotaLeft(): number { try { const q = JSON.parse(localStorage.getItem(KEYQ) || '{}'); return q.day === today() ? Math.max(0, BROWSER_LIMIT - (q.n || 0)) : BROWSER_LIMIT; } catch { return BROWSER_LIMIT; } }
function useQuota() { try { const q = JSON.parse(localStorage.getItem(KEYQ) || '{}'); localStorage.setItem(KEYQ, JSON.stringify({ day: today(), n: q.day === today() ? (q.n || 0) + 1 : 1 })); } catch { /* private mode */ } }

export type Gap = { en: string; ar: string };
export type FreeResult = { skills: string[]; years: number; education: any[]; experience: any[]; gaps: Gap[]; ai: boolean; local: boolean };

const b64 = (buf: ArrayBuffer) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
const strs = (x: any, n: number) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string' && v.trim()).map((v) => v.trim().slice(0, 80)).slice(0, n) : []);

export async function checkPdf(file: File): Promise<FreeResult> {
  if (quotaLeft() <= 0) throw new Error('limit_browser');
  const res = await fetch(`${cfg.url}/functions/v1/cv-check`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ base64: b64(await file.arrayBuffer()) }) });
  if (res.status === 429) { const j = await res.json().catch(() => ({})); throw new Error(j.error === 'limit_global' ? 'limit_global' : 'limit_ip'); }
  if (!res.ok) throw new Error('failed');
  const r = await res.json(); useQuota();
  const edu = (Array.isArray(r.education) ? r.education : []).slice(0, 5).map((e: any) => ({ degree: String(e.degree || '').slice(0, 120), school: String(e.school || '').slice(0, 120), year: String(e.year || '').slice(0, 10) }));
  const exp = (Array.isArray(r.experience) ? r.experience : []).slice(0, 8).map((e: any) => ({ role: String(e.role || '').slice(0, 120), company: String(e.company || '').slice(0, 120), period: String(e.period || '').slice(0, 40), desc: String(e.desc || '').slice(0, 400) }));
  const gaps = (Array.isArray(r.gaps) ? r.gaps : []).filter((g: any) => g && typeof g.en === 'string' && typeof g.ar === 'string').slice(0, 4).map((g: any) => ({ en: g.en.slice(0, 220), ar: g.ar.slice(0, 220) }));
  return { skills: strs(r.skills, 30), years: Math.max(0, Math.min(40, Math.round(+r.years || 0))), education: edu, experience: exp, gaps, ai: true, local: false };
}

export async function docxText(buf: ArrayBuffer): Promise<string> {
  const v = new DataView(buf); const u8 = new Uint8Array(buf); let e = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('bad_docx');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  for (let k = 0; k < n && v.getUint32(p, true) === 0x02014b50; k++) {
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    if (name === 'word/document.xml') {
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true); const data = u8.subarray(start, start + csize);
      const raw = method === 0 ? data : new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      return new TextDecoder().decode(raw).replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ');
    }
    p += 46 + nl + el + cl;
  }
  throw new Error('bad_docx');
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export async function checkDocx(file: File): Promise<FreeResult> {
  const text = await docxText(await file.arrayBuffer()); const low = text.toLowerCase();
  const en = SKILLS.filter((s) => new RegExp(`(^|[^a-z0-9])${esc(s.toLowerCase())}($|[^a-z0-9])`, 'i').test(low));
  const ar = arSkillsInText(text);
  const skills = Array.from(new Set([...en, ...ar])).slice(0, 30);
  let years = 0; for (const m of text.matchAll(/(\d{1,2})\s*\+?\s*(?:years?|yrs?|سنة|سنين|سنوات)/gi)) years = Math.max(years, +m[1]);
  const gaps: Gap[] = [];
  if (!/[\w.+-]+@[\w-]+\.[\w.]+/.test(text) && !/\+?\d[\d\s-]{8,}/.test(text)) gaps.push({ en: 'No email or phone number found. Employers need a way to reach you.', ar: 'مفيش إيميل ولا رقم موبايل ظاهر. صاحب الشغل محتاج يعرف يوصلك.' });
  if (skills.length < 5) gaps.push({ en: 'Few known skills were found. Add a clear skills section with the tools you use.', ar: 'لقينا مهارات قليلة. ضيف قسم واضح للمهارات والأدوات اللي بتستخدمها.' });
  if (!/\d+\s*%|\d{2,}\s*(users|clients|customers|projects|عميل|مستخدم|مشروع)/i.test(text)) gaps.push({ en: 'No measurable results found. Numbers (%, clients, projects) make a CV stronger.', ar: 'مفيش نتائج بالأرقام. الأرقام (نسب، عملاء، مشاريع) بتقوّي السيرة.' });
  if (!/20\d\d|19\d\d/.test(text)) gaps.push({ en: 'No dates found. Add the period for each job and degree.', ar: 'مفيش تواريخ. ضيف الفترة لكل وظيفة ودرجة علمية.' });
  return { skills, years, education: [], experience: [], gaps: gaps.slice(0, 4), ai: false, local: true };
}

export type Pending = { name: string; size: number; at: number; result: FreeResult; mime: string; file?: string };
export async function savePending(file: File, result: FreeResult): Promise<boolean> {
  const p: Pending = { name: file.name, size: file.size, at: Date.now(), result, mime: file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') };
  let kept = false; if (file.size <= 1.5 * 1024 * 1024) p.file = b64(await file.arrayBuffer());
  try { localStorage.setItem(KEYP, JSON.stringify(p)); kept = !!p.file; } catch { try { delete p.file; localStorage.setItem(KEYP, JSON.stringify(p)); } catch { /* ignore */ } }
  return kept;
}
export function takePending(): Pending | null { try { const s = localStorage.getItem(KEYP); return s ? JSON.parse(s) : null; } catch { return null; } }
export function clearPending() { try { localStorage.removeItem(KEYP); } catch { /* ignore */ } }
export function pendingFile(p: Pending): File | null { if (!p.file) return null; const bin = atob(p.file); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new File([a], p.name, { type: p.mime }); }
