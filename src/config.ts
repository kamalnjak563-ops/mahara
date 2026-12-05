// Runtime config. Values come from public/config.js (loaded before the app), so keys can be changed
// without rebuilding. Leave supabaseUrl/supabaseAnonKey empty to run the browser-only demo.
const c: any = (typeof window !== 'undefined' && (window as any).MAHARA_CONFIG) || {};
export const cfg = {
  url: String(c.supabaseUrl || '').replace(/\/+$/, ''),
  key: String(c.supabaseAnonKey || ''),
  contact: String(c.contactEmail || ''),
  ai: !!c.aiEnabled, // true only after the `ai` edge function is deployed with a GEMINI_API_KEY secret
};
export const isLive = !!(cfg.url && cfg.key);
