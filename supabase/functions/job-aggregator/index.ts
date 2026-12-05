// Supabase access for the aggregator. Everything goes through PostgREST with the
// service role key, so RLS never has to be widened for the ingest path.

function createSupabaseDb(env) {
  const url = (env.SUPABASE_URL || 'https://nwhlxlbcsupynpishlbx.supabase.co').replace(/\/$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY missing');

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json'
  };

  async function rest(path, opts = {}) {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      ...opts,
      headers: { ...headers, ...(opts.headers || {}) }
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`REST ${path.split('?')[0]} -> ${res.status} ${body.slice(0, 300)}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  function chunk(arr, size) {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  }

  const labelCache = new Map();

  return {
    async cronToken() {
      const rows = await rest('job_aggregator_secret?select=token&id=eq.cron');
      return rows?.[0]?.token || null;
    },

    async listSources() {
      return (await rest('job_sources?select=id,label,kind,attribution,enabled,config')) || [];
    },

    async touchSource(id, now) {
      await rest(`job_sources?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH', body: JSON.stringify({ last_run_at: now.toISOString() })
      });
    },

    async startRun(trigger) {
      const rows = await rest('job_ingest_runs', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ trigger, status: 'running' })
      });
      return rows?.[0]?.id;
    },

    async finishRun(id, patch) {
      if (!id) return;
      await rest(`job_ingest_runs?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    },

    async findExisting(fingerprints) {
      const rows = [];
      for (const part of chunk(fingerprints, 40)) {
        const list = part.map((f) => `"${f.replace(/"/g, '\\"')}"`).join(',');
        const got = await rest(`aggregated_jobs?select=id,fingerprint,sim_key,content_key,status,job_id,title,company,apply_url&fingerprint=in.(${list})`);
        if (got) rows.push(...got);
        const keys = part.map((f) => f.split(':').slice(1).join(':')).filter(Boolean);
        void keys;
      }
      return rows;
    },

    async insertAggregated(row, now) {
      const payload = {
        source_id: row.source_id, external_id: row.external_id, fingerprint: row.fingerprint,
        sim_key: row.sim_key, source_url: row.source_url, apply_url: row.apply_url,
        title: row.title, company: row.company, city: row.city, governorate: row.governorate,
        country: row.country, is_remote: row.is_remote, remote_scope: row.remote_scope,
        job_type: row.job_type, work_mode: row.work_mode,
        salary_min: row.salary_min, salary_max: row.salary_max, currency: row.currency,
        salary_period: row.salary_period, experience_min_years: row.experience_min_years,
        experience_level: row.experience_level, field: row.field, skills: row.skills,
        skills_explicit: row.skills_explicit || [], skills_inferred: row.skills_inferred || [],
        skills_evidence: row.skills_evidence || null,
        posted_at: row.posted_at || null, posted_at_source: row.posted_at_source || null,
        ai_error: row.ai_error || null,
        description: row.description, raw: row.raw, status: row.status, content_key: row.content_key,
        status_reason: row.status_reason, confidence: row.confidence,
        last_seen_at: now.toISOString(), last_checked_at: row.last_checked_at, check_result: row.check_result
      };
      const rows = await rest('aggregated_jobs?on_conflict=fingerprint', {
        method: 'POST',
        headers: { Prefer: 'return=representation,resolution=ignore-duplicates' },
        body: JSON.stringify(payload)
      });
      return rows?.[0] || null;
    },

    async updateAggregated(id, patch) {
      await rest(`aggregated_jobs?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    },

    async touchAggregated(id, now) {
      await rest(`aggregated_jobs?id=eq.${id}`, {
        method: 'PATCH', body: JSON.stringify({ last_seen_at: now.toISOString() })
      });
    },

    async getAggregated(id) {
      const rows = await rest(`aggregated_jobs?select=*&id=eq.${encodeURIComponent(id)}`);
      return rows?.[0] || null;
    },

    async listMissingSkills(limit) {
      // Server-side filter, oldest first, and rows already marked as "the model found nothing"
      // are left out so a request can never spin on the same postings.
      const rows = (await rest(
        `aggregated_jobs?select=*&status=eq.published&or=(skills.is.null,skills.eq.%7B%7D)&ai_error=is.null&order=published_at.asc.nullslast&limit=${limit}`
      )) || [];
      return rows.filter((r) => String(r.description || '').length >= 80).slice(0, limit);
    },

    async setAiError(id, note) {
      await rest(`aggregated_jobs?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ ai_error: note }) });
    },

    // Skills only: the posting text, the dates and every other column stay untouched.
    async setSkills(id, patch, jobId) {
      await rest(`aggregated_jobs?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
      if (jobId) {
        await rest(`jobs?id=eq.${encodeURIComponent(jobId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            skills: patch.skills,
            skills_explicit: patch.skills_explicit,
            skills_inferred: patch.skills_inferred
          })
        });
      }
    },

    async publishedWithoutJob(limit) {      return (await rest(
        `aggregated_jobs?select=*&status=eq.published&job_id=is.null&limit=${limit}`
      )) || [];
    },

    async publishedForSource(sourceId) {
      return (await rest(
        `aggregated_jobs?select=id,fingerprint,job_id,missing_runs&source_id=eq.${encodeURIComponent(sourceId)}&status=eq.published`
      )) || [];
    },

    async setMissing(id, count) {
      await rest(`aggregated_jobs?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ missing_runs: count }) });
    },

    async stalePublished(days, limit) {
      const before = new Date(Date.now() - days * 86400000).toISOString();
      return (await rest(
        `aggregated_jobs?select=id,apply_url,source_url,job_id&status=eq.published` +
        `&or=(last_checked_at.is.null,last_checked_at.lt.${before})&limit=${limit}`
      )) || [];
    },

    async closeJob(jobId) {
      await rest(`jobs?id=eq.${jobId}`, { method: 'PATCH', body: JSON.stringify({ status: 'closed' }) });
    },

    // Reachability probe only: whether the attribution columns exist is proved by the
    // insert itself, whose error we record on the row.
    async publishReady() {
      try {
        await rest('jobs?select=id&limit=1');
        return true;
      } catch {
        return false;
      }
    },

    async audit(entry) {
      try {
        await rest('job_audit_log', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({
            actor_id: entry.actor_id || null, actor_email: entry.actor_email || null,
            action: entry.action, aggregated_job_id: entry.aggregated_job_id || null,
            job_id: entry.job_id || null, title: entry.title || null, company: entry.company || null,
            source_id: entry.source_id || null, note: entry.note || null,
            details: entry.details || null
          })
        });
      } catch { /* an audit write must never break the action it records */ }
    },

    async listAudit(limit) {
      return (await rest(`job_audit_log?select=at,action,actor_email,title,company,source_id,note,job_id&order=at.desc&limit=${limit || 50}`)) || [];
    },

    // Same job already published from another source: compared on content, never on URL.
    async duplicateContent(contentKey, excludeId) {
      if (!contentKey) return null;
      const rows = await rest(
        `aggregated_jobs?select=id,title,company,source_id,status&content_key=eq.${encodeURIComponent(contentKey)}` +
        `&status=in.(published,review)&id=neq.${encodeURIComponent(excludeId || '00000000-0000-0000-0000-000000000000')}&limit=1`
      );
      return rows?.[0] || null;
    },

    async rowsByStatus(statuses, limit) {
      return (await rest(
        `aggregated_jobs?select=*&status=in.(${statuses.join(',')})&order=first_seen_at.desc&limit=${limit || 50}`
      )) || [];
    },

    async reopenJob(jobId) {
      await rest(`jobs?id=eq.${jobId}`, { method: 'PATCH', body: JSON.stringify({ status: 'open' }) });
    },

    async sourceLabel(row) {
      if (row.source_label) return row.source_label;
      if (labelCache.has(row.source_id)) return labelCache.get(row.source_id);
      const rows = await rest(`job_sources?select=attribution,label&id=eq.${encodeURIComponent(row.source_id)}`);
      const label = rows?.[0]?.attribution || rows?.[0]?.label || row.source_id;
      labelCache.set(row.source_id, label);
      return label;
    },

    async publishJob(row) {
      row.source_label = await this.sourceLabel(row);
      // The source and its link go into the description as well as the columns, so the
      // credit is visible on the job even before the app renders the source badge.
      const footer = `\n\n—\nالمصدر: ${row.source_label}\n${row.source_url}`;
      const payload = {
        title: row.title, title_ar: row.title_ar || null,
        description: `${row.description}${footer}`, description_ar: `${row.description}${footer}`,
        company: row.company, city: row.city || 'Remote',
        work_mode: row.work_mode, job_type: row.job_type,
        experience_min_years: row.experience_min_years,
        salary_min: row.currency === 'EGP' ? row.salary_min : null,
        salary_max: row.currency === 'EGP' ? row.salary_max : null,
        skills: row.skills || [],
        skills_explicit: row.skills_explicit || [],
        skills_inferred: row.skills_inferred || [],
        posted_at: row.posted_at || null,
        source_label: row.source_label, source_url: row.source_url,
        source_kind: row.source_kind, external_id: row.external_id,
        apply_url: row.apply_url, is_remote: row.is_remote,
        remote_scope: row.remote_scope, aggregated_job_id: row.id
      };
      const id = await rest('rpc/aggregator_publish', { method: 'POST', body: JSON.stringify({ p: payload }) });
      return typeof id === 'string' ? id : (id?.id || null);
    }
  };
}

// Mahara (مهارة) — AI job aggregator edge function.
//
// One daily background run: pull jobs from sources that permit automated collection,
// structure them, drop duplicates, check that the apply link still works, and publish
// the verified ones into the normal jobs table with the original source credited.
//
// Source rules (hard):
//   - Only APIs and public feeds that allow this. Himalayas asks for credit + a link
//     back to their listing; the ATS job-board APIs are the employers' own published
//     postings and we always link to the employer's posting.
//   - Nothing behind a login, nothing scraped, nothing from a board that forbids it.
//   - A missing field stays empty. Salary is never invented and never converted.
//
// The file is written as plain JavaScript (valid TypeScript) so the exact same code can
// run here under Deno and in the local test harness under Node.

const UA = 'MaharaJobAggregator/1.0 (+https://kamalnjak563-ops.github.io/mahara/)';

// ------------------------------------------------------------------ location knowledge

const CITY_TO_GOV = {
  'cairo': 'Cairo', 'القاهرة': 'Cairo', 'maadi': 'Cairo', 'المعادي': 'Cairo',
  'nasr city': 'Cairo', 'مدينة نصر': 'Cairo', 'heliopolis': 'Cairo', 'مصر الجديدة': 'Cairo',
  'new cairo': 'Cairo', 'التجمع': 'Cairo', 'tagamoa': 'Cairo', 'zamalek': 'Cairo', 'الزمالك': 'Cairo',
  'downtown': 'Cairo', 'وسط البلد': 'Cairo', 'shubra': 'Cairo', 'شبرا': 'Cairo',
  'giza': 'Giza', 'الجيزة': 'Giza', 'mohandessin': 'Giza', 'المهندسين': 'Giza',
  'dokki': 'Giza', 'الدقي': 'Giza', 'sheikh zayed': 'Giza', 'الشيخ زايد': 'Giza',
  '6th of october': 'Giza', '6 october': 'Giza', 'اكتوبر': 'Giza', 'smart village': 'Giza',
  'alexandria': 'Alexandria', 'الإسكندرية': 'Alexandria', 'الاسكندرية': 'Alexandria', 'smouha': 'Alexandria',
  'mansoura': 'Dakahlia', 'المنصورة': 'Dakahlia', 'tanta': 'Gharbia', 'طنطا': 'Gharbia',
  'zagazig': 'Sharqia', 'الزقازيق': 'Sharqia', 'banha': 'Qalyubia', 'بنها': 'Qalyubia',
  'shibin': 'Menoufia', 'shebin': 'Menoufia', 'damanhour': 'Beheira', 'kafr el sheikh': 'Kafr El Sheikh',
  'port said': 'Port Said', 'بورسعيد': 'Port Said', 'suez': 'Suez', 'السويس': 'Suez',
  'ismailia': 'Ismailia', 'الإسماعيلية': 'Ismailia', 'damietta': 'Damietta', 'دمياط': 'Damietta',
  'fayoum': 'Fayoum', 'الفيوم': 'Fayoum', 'beni suef': 'Beni Suef', 'بني سويف': 'Beni Suef',
  'minya': 'Minya', 'المنيا': 'Minya', 'asyut': 'Asyut', 'أسيوط': 'Asyut', 'sohag': 'Sohag',
  'qena': 'Qena', 'قنا': 'Qena', 'luxor': 'Luxor', 'الأقصر': 'Luxor', 'aswan': 'Aswan', 'أسوان': 'Aswan',
  'hurghada': 'Red Sea', 'الغردقة': 'Red Sea', 'sharm el sheikh': 'South Sinai', 'شرم الشيخ': 'South Sinai',
  'marsa matrouh': 'Matrouh', 'el arish': 'North Sinai', 'العريش': 'North Sinai',
  '10th of ramadan': 'Sharqia', 'العاشر من رمضان': 'Sharqia', 'sadat city': 'Menoufia',
  'ain sokhna': 'Suez', 'العين السخنة': 'Suez', 'new administrative capital': 'Cairo',
  'العاصمة الإدارية': 'Cairo', 'el abageyah': 'Cairo', 'abageyah': 'Cairo'
};

const EG_RE = new RegExp(
  'egypt|مصر|cairo|القاهرة|alexandria|الإسكندرية|giza|الجيزة|maadi|nasr city|new cairo|heliopolis|' +
  'sheikh zayed|6th of october|smart village|mansoura|tanta|zagazig|port said|suez|ismailia|damietta|' +
  'fayoum|beni suef|minya|asyut|sohag|qena|luxor|aswan|hurghada|sharm el sheikh|abageyah|' +
  'العاصمة الإدارية|التجمع|مدينة نصر|المعادي|طنطا|المنصورة',
  'i'
);

const REMOTE_RE = /remote|anywhere|worldwide|work from home|عن بعد|عن بُعد| remotely/i;

// A location counts as Egypt only when the source itself says Egypt or an Egyptian city.
export function egyptLocation(text) {
  const raw = String(text || '').trim();
  if (!raw) return { isEgypt: false, city: null, governorate: null };
  const low = raw.toLowerCase();
  let city = null;
  let gov = null;
  for (const key of Object.keys(CITY_TO_GOV)) {
    if (low.includes(key)) { city = titleCase(key); gov = CITY_TO_GOV[key]; break; }
  }
  const isEgypt = EG_RE.test(raw);
  if (!isEgypt && !city) return { isEgypt: false, city: null, governorate: null };
  if (city && /egypt|مصر/i.test(city)) city = gov || null;
  return { isEgypt: true, city, governorate: gov };
}

function titleCase(s) {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

// ------------------------------------------------------------------ text helpers

export function stripHtml(html) {
  const char = (n) => {
    if (!Number.isFinite(n) || n <= 0 || n > 0x10ffff) return '';
    try { return String.fromCodePoint(n); } catch { return ''; }
  };
  // One decode layer: numeric entities first, then the named ones, with &amp; last so
  // "&amp;nbsp;" becomes "&nbsp;" and not a lost layer.
  const decode = (s) => String(s || '')
    .replace(/&#x([0-9a-f]{1,6});/gi, (_, h) => char(parseInt(h, 16)))
    .replace(/&#(\d{1,7});/g, (_, d) => char(parseInt(d, 10)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ensp;/gi, ' ')
    .replace(/&emsp;/gi, ' ')
    .replace(/&thinsp;/gi, ' ')
    .replace(/&shy;/gi, '')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&mdash;/gi, '\u2014')
    .replace(/&ndash;/gi, '\u2013')
    .replace(/&hellip;/gi, '\u2026')
    .replace(/&rsquo;/gi, '\u2019')
    .replace(/&lsquo;/gi, '\u2018')
    .replace(/&rdquo;/gi, '\u201d')
    .replace(/&ldquo;/gi, '\u201c')
    .replace(/&amp;/gi, '&');
  // Feeds that escape their HTML twice need more than one pass: decode, strip the tags
  // that appeared, decode again. Bounded, and it stops as soon as nothing changes.
  let s = String(html || '');
  for (let pass = 0; pass < 4; pass++) {
    const before = s;
    s = s
      .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/td|\/blockquote)\s*\/?>/gi, '\n')
      .replace(/<\/?[a-z][a-z0-9:-]*(\s[^<>]*)?\/?>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ');
    s = decode(s);
    if (s === before) break;
  }
  return s
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function slug(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

export function tokens(s) {
  return new Set(String(s || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06FF ]+/g, ' ')
    .split(/\s+/).filter((w) => w.length > 2));
}

export function jaccard(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

export function fingerprint(sourceId, externalId) {
  return `${sourceId}:${externalId}`;
}

export function contentKey(title, company) {
  const k = `${title || ''} | ${company || ''}`.toLowerCase().replace(/[^a-z0-9\u0621-\u064a]+/g, ' ').trim();
  return k || null;
}

export function simKey(title, company, city) {
  return `${slug(title)}|${slug(company)}|${slug(city || '')}`;
}

// ------------------------------------------------------------------ field taxonomy

export const FIELDS = ['it', 'engineering', 'sales', 'marketing', 'finance', 'support', 'design',
  'hr', 'operations', 'healthcare', 'education', 'legal', 'other'];

// A field is only assigned on real evidence. The title has to name it (and not point two
// ways), or the posting itself has to repeat it at least three times. Anything thinner is
// left empty rather than guessed, because a wrong field is worse than no field.
const FIELD_PATTERNS: Record<string, RegExp[]> = {
  it: [/software engineer|software developer|\bdeveloper\b|programmer|full[-\s]?stack|front[-\s]?end|back[-\s]?end|devops|site reliability|data (scien|engineer|analyst)|machine learning|\bml engineer\b|\bai engineer\b|analytics engineer|platform engineer|solutions engineer|systems (engineer|officer)|qa engineer|test automation|sysadmin|it support|information security|cyber ?security|security (engineer|specialist|analyst)|مبرمج|مطور|مهندس برمجيات/i],
  engineering: [/civil engineer|mechanical engineer|electrical engineer|structural engineer|site engineer|مهندس مدني|مهندس ميكانيكا|مهندس كهرباء/i],
  sales: [/\bsales\b|business development|account manager|account executive|key account|showroom (manager|supervisor)|store manager|retail|مبيعات|تطوير أعمال/i],
  marketing: [/\bmarketing\b|growth marketing|\bseo\b|social media|content (creator|writer|strategist|specialist)|copy ?writ|brand (manager|strategist)|media buyer|performance marketing|ugc|تسويق|محتوى/i],
  finance: [/accountant|accounting|bookkeep|\bfinance\b|financial (controller|analyst|reporting|planning|manager)|fp&a|fixed income|investment (analyst|associate|manager)|asset management|collections|credit control|\baudit|payroll|محاسب|مالية|مراجع/i],
  support: [/customer (care|support|service|experience|success|operations)|partner care|client success|\bcx\b|call center|help ?desk|technical support|خدمة العملاء|دعم فني/i],
  design: [/\bux\b|\bui\b|product design|graphic design|\bdesigner\b|\bcreative\b|art director|مصمم|تصميم/i],
  hr: [/recruit|talent (acquisition|partner)|\bhuman resources\b|people (ops|partner|solutions)|(?<![\/\w])hr(?![\/\w])|توظيف|موارد بشرية/i],
  operations: [/operations (manager|specialist|coordinator|associate|lead)|logistics|supply chain|procurement|warehouse|عمليات|لوجستيك|مشتريات/i],
  healthcare: [/\bnurse\b|physician|pharmacist|medical doctor|clinical|تمريض|طبيب|صيدلي/i],
  education: [/\bteacher\b|\btutor\b|instructor|مدرس|معلم/i],
  legal: [/\blawyer\b|legal counsel|paralegal|legal (advisor|specialist)|محامي|قانوني/i]
};

export function classifyField(title, description) {
  const t = String(title || ''), d = String(description || '');
  const titleHits: any[] = [], descHits: any[] = [];
  for (const field of Object.keys(FIELD_PATTERNS)) {
    let th = 0, dh = 0, pos = -1;
    for (const re of FIELD_PATTERNS[field]) {
      const m = re.exec(t);
      if (m) { th++; if (pos < 0 || m.index < pos) pos = m.index; }
      if (re.test(d)) dh++;
    }
    if (th) titleHits.push({ field, n: th, pos });
    if (dh) descHits.push({ field, n: dh });
  }
  titleHits.sort((a, b) => (b.n - a.n) || (a.pos - b.pos));
  if (titleHits.length) {
    const a = titleHits[0], b = titleHits[1];
    if (b && a.n === b.n && a.pos === b.pos) return null;   // the title points two ways
    return a.field;
  }
  descHits.sort((a, b) => b.n - a.n);
  if (descHits.length && descHits[0].n >= 3 && descHits[0].n >= 2 * (descHits[1] ? descHits[1].n : 0)) return descHits[0].field;
  return null;
}

const LEVEL_RULES = [
  ['intern', /\bintern(ship)?\b|\btrainee\b|\bمتدرب\b|\bتدريب\b/i],
  ['junior', /\bjunior\b|\bentry.level\b|\bfresh grad/i],
  ['senior', /\bsenior\b|\bsr\.?\b|\blead\b|\bprincipal\b|\bhead of\b|\bمدير\b|\bخبير\b/i]
];

export function classifyLevel(text) {
  const t = String(text || '');
  for (const [level, re] of LEVEL_RULES) if (re.test(t)) return level;
  return null;   // the posting never said, so we do not guess
}

// Years of experience, only when the text actually states a number.
export function yearsFromText(text) {
  const t = String(text || '');
  const m = t.match(/(\d{1,2})\s*\+?\s*(?:-|to)?\s*(?:\d{1,2})?\s*(?:years?|yrs?|سنوات|سنة)/i)
    || t.match(/(?:experience|خبرة)[^.\n]{0,20}?(\d{1,2})\s*(?:\+)?/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n >= 0 && n <= 40 ? n : null;
}

// Salary only from text that states it. Never converted between currencies.
export function salaryFromText(text) {
  const t = String(text || '');
  const m = t.match(/(?:egp|جنيه|ج\.م|le)\s*([\d,]{3,9})(?:\s*(?:-|–|to)\s*([\d,]{3,9}))?/i)
    || t.match(/([\d,]{3,9})(?:\s*(?:-|–|to)\s*([\d,]{3,9}))?\s*(?:egp|جنيه|ج\.م)\b/i);
  if (!m) return null;
  const min = parseInt(String(m[1]).replace(/,/g, ''), 10);
  const max = m[2] ? parseInt(String(m[2]).replace(/,/g, ''), 10) : min;
  if (!Number.isFinite(min)) return null;
  return { min, max: Number.isFinite(max) ? max : min, currency: 'EGP' };
}

const JOB_TYPE_MAP = [
  ['full', /full.?time|دوام كامل/i],
  ['part', /part.?time|دوام جزئي|جزء من الوقت/i],
  ['contract', /contract|freelance|consultant|temporary|contractor|تعاقد|عقد/i],
  ['intern', /intern|trainee|تدريب/i]
];

export function jobTypeFromText(text) {
  const t = String(text || '');
  for (const [type, re] of JOB_TYPE_MAP) if (re.test(t)) return type;
  return null;   // the posting never said, so we do not guess
}

// ------------------------------------------------------------------ source adapters
//
// Every adapter returns the same shape. A field the source does not state is left
// null: nothing is filled in by guesswork at this layer.

function blank(externalId, sourceUrl) {
  return {
    external_id: externalId, source_url: sourceUrl, apply_url: null,
    title: '', company: '', location_text: '', city: null, governorate: null,
    is_remote: false, remote_scope: null, job_type: null, work_mode: null,
    salary_min: null, salary_max: null, currency: null, salary_period: null,
    experience_level: null, experience_min_years: null, field: null,
    skills: [], skills_explicit: [], skills_inferred: [], skills_evidence: null,
    description: '', posted_at: null, posted_at_source: null, raw: null
  };
}

// ------------------------------------------------------------------ feed dates
//
// posted_at only ever carries the date the source itself states. When a feed has no
// date, or carries something that cannot be a posting date, the row keeps null: the
// ingest time is never written into posted_at.

const MIN_POSTED = Date.UTC(2000, 0, 1);

export function feedDate(v, nowMs = Date.now()) {
  if (v == null || v === '') return null;
  let ms = null;
  if (typeof v === 'number') ms = v > 1e12 ? v : v * 1000;
  else if (typeof v === 'string') {
    const s = v.trim();
    if (!s) return null;
    if (/^\d{10}$/.test(s)) ms = Number(s) * 1000;
    else if (/^\d{13}$/.test(s)) ms = Number(s);
    else ms = Date.parse(s);
  } else return null;
  if (!Number.isFinite(ms) || ms < MIN_POSTED) return null;   // 1970 placeholders and junk
  if (ms > nowMs + 2 * 86400000) return null;                 // a future date is not a posting date
  return new Date(ms).toISOString();
}

function setPosted(r, value, field) {
  const iso = feedDate(value);
  r.posted_at = iso;
  r.posted_at_source = iso ? field : null;
  return iso;
}

// ------------------------------------------------------------------ skill evidence
//
// Every skill the AI adds has to be checkable against the posting itself. An explicit
// skill must be named in the text. An inferred one must come with a quote copied from
// the text, and that quote has to be found there. Anything else is dropped, so a skill
// the posting does not support can never reach a row.

export function normText(s) {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0670\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064a')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u200b-\u200f\u202a-\u202e]/g, '')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim();
}

export function verifySkillClaims(text, claims, opts = {}) {
  const hay = normText(text);
  const max = opts.max || 8;
  const allowInferred = opts.allowInferred !== false;
  const explicit = [];
  const inferred = [];
  const evidence = [];
  const seen = new Set();
  let dropped = 0;
  for (const raw of Array.isArray(claims) ? claims : []) {
    const c = typeof raw === 'string' ? { name: raw, basis: 'explicit' } : raw;
    if (!c || typeof c !== 'object') { dropped++; continue; }
    const name = String(c.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (name.length < 2) { dropped++; continue; }
    const key = normText(name);
    const basis = c.basis === 'explicit' ? 'explicit' : c.basis === 'inferred' ? 'inferred' : null;
    if (!key || !basis || seen.has(key)) { dropped++; continue; }
    const quote = String(c.quote || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (basis === 'explicit') {
      if (!hay.includes(key)) { dropped++; continue; }
      explicit.push(name);
    } else {
      if (!allowInferred) { dropped++; continue; }
      if (quote.length < 8 || !hay.includes(normText(quote))) { dropped++; continue; }
      inferred.push(name);
    }
    seen.add(key);
    evidence.push({ skill: name, basis, quote: quote.slice(0, 160) });
  }
  return { explicit: explicit.slice(0, max), inferred: inferred.slice(0, max), evidence: evidence.slice(0, max * 2), dropped };
}

// Feed tags are kept as explicit skills; the AI adds to them without renaming them.
export function mergeSkills(base, verified, max = 10) {
  const out = [];
  const seen = new Set();
  const add = (s) => {
    const n = normText(s);
    if (!n || seen.has(n)) return;
    seen.add(n);
    out.push(String(s).trim());
  };
  (base || []).forEach(add);
  (verified.explicit || []).forEach(add);
  const ex = out.length;
  (verified.inferred || []).forEach(add);
  return {
    skills: out.slice(0, max),
    explicit: out.slice(0, Math.min(ex, max)),
    inferred: out.slice(ex, max)
  };
}

async function getJson(fetchImpl, url, opts) {
  const res = await fetchImpl(url, {
    ...opts,
    headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts && opts.headers) }
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

// Himalayas: free API, commercial use allowed with credit and a link back to the
// himalayas.app listing. Their country filter already means "open to applicants in
// Egypt", which is why these are labelled remote/open-to-Egypt and never Egypt-based.
export const himalayas = {
  id: 'himalayas',
  async fetch(source, ctx) {
    const pages = Number(source.config?.pages || 3);
    const out = [];
    for (let page = 1; page <= pages; page++) {
      const url = `https://himalayas.app/jobs/api/search?country=${encodeURIComponent(source.config?.country || 'EG')}` +
        `&sort=recent&page=${page}`;
      let data;
      try { data = await getJson(ctx.fetch, url); } catch (e) { if (page === 1) throw e; break; }
      const jobs = data.jobs || [];
      if (!jobs.length) break;
      for (const j of jobs) {
        const r = blank(j.guid || j.applicationLink || `${j.companySlug}-${slug(j.title)}`, j.guid || j.applicationLink);
        r.title = String(j.title || '').trim();
        r.company = String(j.companyName || '').trim();
        r.apply_url = j.applicationLink || null;
        r.location_text = (j.locationRestrictions || []).join(', ');
        r.is_remote = true;
        r.remote_scope = 'open to Egypt (remote)';
        r.work_mode = 'remote';
        r.job_type = /full/i.test(j.employmentType || '') ? 'full'
          : /contract|freelance/i.test(j.employmentType || '') ? 'contract'
          : /part/i.test(j.employmentType || '') ? 'part' : null;
        r.experience_level = j.seniority ? String(j.seniority).toLowerCase() : null;
        if (typeof j.minSalary === 'number') r.salary_min = j.minSalary;
        if (typeof j.maxSalary === 'number') r.salary_max = j.maxSalary;
        r.currency = j.currency || null;
        r.salary_period = j.salaryPeriod || null;
        r.description = stripHtml(j.description || j.excerpt || '');
        r.field = Array.isArray(j.parentCategories) && j.parentCategories.length
          ? classifyField(j.parentCategories.join(' ')) : null;
        setPosted(r, j.pubDate, 'himalayas:pubDate');
        r.raw = {
          guid: j.guid, expiryDate: j.expiryDate, seniority: j.seniority, categories: j.categories,
          locationRestrictions: j.locationRestrictions || []
        };
        if (r.title && r.company) out.push(r);
      }
    }
    return out;
  }
};

// Greenhouse / Lever / Ashby / Workable / SmartRecruiters: the employer's own public
// job board. We keep only postings whose location names Egypt and we always send the
// applicant to the employer's own posting.
export const ATS_NAMES = {
  ats_greenhouse: 'Greenhouse job board',
  ats_lever: 'Lever job board',
  ats_ashby: 'Ashby job board',
  ats_workable: 'Workable job board',
  ats_smartrecruiters: 'SmartRecruiters job board'
};

export const ats = {
  id: 'ats',
  async fetch(source, ctx) {
    const boards = source.config?.boards || [];
    const out = [];
    for (const board of boards) {
      try {
        const jobs = await atsBoard(source.id, board, ctx);
        for (const j of jobs) {
          const loc = egyptLocation(j.location_text);
          if (!loc.isEgypt) continue;
          j.city = loc.city; j.governorate = loc.governorate;
          j.country = 'EG';
          // name the employer and the board the posting lives on, not just "careers page"
          j.source_label = `${j.company} — ${ATS_NAMES[source.id] || 'careers page'}`;
          out.push(j);
        }
      } catch (e) {
        ctx.warn(`board ${board} failed: ${e.message}`);
      }
    }
    // The SmartRecruiters listing carries no job body; fetch it for the Egypt postings only.
    if (source.id === 'ats_smartrecruiters') {
      for (const j of out) {
        if ((j.description || '').length > 120) continue;
        try {
          const d = await getJson(ctx.fetch,
            `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(j.raw.board)}/postings/${encodeURIComponent(j.external_id)}`);
          j.description = stripHtml(
            d.jobAd?.sections?.jobDescription?.text || d.jobAd?.sections?.jobDescription?.html || '');
        } catch (e) { ctx.warn(`detail ${j.external_id} failed: ${e.message}`); }
      }
    }
    return out;
  }
};

async function atsBoard(sourceId, board, ctx) {
  const f = ctx.fetch;
  if (sourceId === 'ats_greenhouse') {
    const d = await getJson(f, `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`);
    return (d.jobs || []).map((j) => {
      const r = blank(String(j.id), j.absolute_url);
      r.title = j.title || '';
      r.company = j.company_name || titleCase(String(board).replace(/[-_]/g, ' '));
      r.location_text = j.location?.name || '';
      r.apply_url = j.absolute_url || null;
      r.description = stripHtml(j.content || '');
      setPosted(r, j.first_published || j.updated_at || j.created_at,
        j.first_published ? 'greenhouse:first_published' : j.updated_at ? 'greenhouse:updated_at' : 'greenhouse:created_at');
      r.raw = { board, updated_at: j.updated_at, metadata: j.metadata };
      return r;
    });
  }
  if (sourceId === 'ats_lever') {
    const d = await getJson(f, `https://api.lever.co/v0/postings/${encodeURIComponent(board)}?mode=json`);
    return (Array.isArray(d) ? d : []).map((j) => {
      const r = blank(String(j.id), j.hostedUrl);
      r.title = j.text || '';
      r.company = titleCase(String(board).replace(/[-_]/g, ' '));
      r.location_text = (j.categories?.allLocations || [j.categories?.location]).filter(Boolean).join(', ');
      r.apply_url = j.applyUrl || j.hostedUrl || null;
      r.job_type = /intern/i.test(j.categories?.commitment || '') ? 'intern'
        : /part/i.test(j.categories?.commitment || '') ? 'part'
        : /contract|temporary/i.test(j.categories?.commitment || '') ? 'contract' : 'full';
      r.work_mode = j.workplaceType ? String(j.workplaceType).toLowerCase() : null;
      r.description = stripHtml(j.descriptionPlain || j.description || '');
      setPosted(r, j.createdAt, 'lever:createdAt');
      r.raw = { board, commitment: j.categories?.commitment, team: j.categories?.team };
      return r;
    });
  }
  if (sourceId === 'ats_ashby') {
    const d = await getJson(f, `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`);
    return (d.jobs || []).map((j) => {
      const locs = [j.location, ...(j.secondaryLocations || []).map((s) => s.location)].filter(Boolean);
      const r = blank(String(j.id), j.jobUrl || `https://jobs.ashbyhq.com/${board}/${j.id}`);
      r.title = j.title || '';
      r.company = titleCase(String(board).replace(/[-_]/g, ' '));
      r.location_text = locs.join(', ');
      r.apply_url = j.applyUrl || j.jobUrl || null;
      r.is_remote = Boolean(j.isRemote);
      r.work_mode = j.workplaceType ? String(j.workplaceType).toLowerCase() : (j.isRemote ? 'remote' : null);
      r.job_type = /full/i.test(j.employmentType || '') ? 'full'
        : /contract/i.test(j.employmentType || '') ? 'contract'
        : /part/i.test(j.employmentType || '') ? 'part'
        : /intern/i.test(j.employmentType || '') ? 'intern' : null;
      const comp = j.compensation?.compensationTierSummary;
      if (comp) r.raw = { board, compensationTierSummary: comp };
      else r.raw = { board };
      r.description = stripHtml(j.descriptionPlain || j.descriptionHtml || '');
      setPosted(r, j.publishedAt, 'ashby:publishedAt');
      return r;
    });
  }
  if (sourceId === 'ats_workable') {
    const d = await getJson(f, `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(board)}?details=true`);
    return (d.jobs || []).map((j) => {
      const loc = j.location || {};
      const r = blank(j.shortcode || String(j.id), j.url || j.shortlink);
      r.title = j.title || '';
      r.company = d.name ? titleCase(String(d.name).replace(/[-_]/g, ' ')) : titleCase(board);
      r.location_text = [loc.city, loc.region, loc.country].filter(Boolean).join(', ');
      r.apply_url = j.url || j.shortlink || null;
      r.work_mode = loc.telecommuting ? 'remote' : null;
      r.job_type = /part/i.test(j.type || '') ? 'part' : /contract/i.test(j.type || '') ? 'contract' : 'full';
      r.description = stripHtml(j.description || '');
      setPosted(r, j.published_on || j.created_at, 'workable:published_on');
      r.raw = { board, department: j.department };
      return r;
    });
  }
  if (sourceId === 'ats_smartrecruiters') {
    const d = await getJson(f, `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(board)}/postings?limit=100`);
    const items = d.content || [];
    const out = [];
    for (const j of items) {
      const r = blank(String(j.id), j.ref);
      r.title = j.name || '';
      r.company = j.company?.name || titleCase(board);
      r.location_text = [j.location?.city, j.location?.region, j.location?.country].filter(Boolean).join(', ');
      r.apply_url = j.ref || null;
      r.is_remote = Boolean(j.location?.remote);
      r.work_mode = j.location?.remote ? 'remote' : null;
      r.job_type = /part/i.test(j.typeOfEmployment?.label || '') ? 'part'
        : /intern/i.test(j.typeOfEmployment?.label || '') ? 'intern' : 'full';
      setPosted(r, j.releasedDate, 'smartrecruiters:releasedDate');
      r.description = stripHtml(
        j.jobAd?.sections?.jobDescription?.text || j.jobAd?.sections?.jobDescription?.html || ''
      );
      r.raw = { board };
      out.push(r);
    }
    return out;
  }
  throw new Error(`unknown ats source ${sourceId}`);
}

// Jooble: partner REST API, key from jooble.org/api/about. Disabled until the key exists.
export const jooble = {
  id: 'jooble',
  enabled: (ctx) => Boolean(ctx.env.JOOBLE_API_KEY),
  async fetch(source, ctx) {
    const out = [];
    for (const q of (source.config?.queries || ['jobs'])) {
      const res = await ctx.fetch(`https://jooble.org/api/${ctx.env.JOOBLE_API_KEY}`, {
        method: 'POST',
        headers: { 'User-Agent': UA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords: q, location: source.config?.locale || 'Egypt', page: '1' })
      });
      if (!res.ok) throw new Error(`jooble HTTP ${res.status}`);
      const d = await res.json();
      for (const j of d.jobs || []) {
        const r = blank(String(j.id || slug(`${j.company}-${j.title}-${j.link}`)), j.link);
        r.title = j.title || '';
        r.company = j.company || '';
        r.location_text = j.location || '';
        r.apply_url = j.link || null;
        r.description = stripHtml(j.snippet || '');
        r.job_type = jobTypeFromText(j.type || '');
        const sal = salaryFromText(j.salary || '');
        if (sal) { r.salary_min = sal.min; r.salary_max = sal.max; r.currency = sal.currency; }
        setPosted(r, j.updated, 'jooble:updated');
        r.raw = { jooble_source: j.source, salary_text: j.salary || null };
        out.push(r);
      }
    }
    return out;
  }
};

// Careerjet: publisher API, free key from a Publisher account. Disabled until the key exists.
export const careerjet = {
  id: 'careerjet',
  enabled: (ctx) => Boolean(ctx.env.CAREERJET_API_KEY),
  async fetch(source, ctx) {
    const out = [];
    for (const kw of (source.config?.keywords || [''])) {
      const url = 'https://search.api.careerjet.net/v4/query?' + new URLSearchParams({
        locale_code: source.config?.locale || 'en_EG',
        keywords: kw, location: 'Egypt', page: '1', page_size: '99', sort: 'date',
        user_ip: '0.0.0.0', user_agent: UA
      });
      const auth = 'Basic ' + btoa(`${ctx.env.CAREERJET_API_KEY}:`);
      const d = await getJson(ctx.fetch, url, { headers: { Authorization: auth } });
      for (const j of d.jobs || []) {
        const r = blank(String(j.url || slug(`${j.company}-${j.title}`)), j.url);
        r.title = j.title || '';
        r.company = j.company || '';
        r.location_text = j.locations || j.location || '';
        r.apply_url = j.url || null;
        r.description = stripHtml(j.description || '');
        setPosted(r, j.date, 'careerjet:date');
        const sal = salaryFromText(j.salary || '');
        if (sal) { r.salary_min = sal.min; r.salary_max = sal.max; r.currency = sal.currency; }
        r.raw = { careerjet_site: j.site, salary_text: j.salary || null };
        out.push(r);
      }
    }
    return out;
  }
};

// ReliefWeb: free UN/NGO feed, needs an approved appname. Disabled until it exists.
export const reliefweb = {
  id: 'reliefweb',
  enabled: (ctx) => Boolean(ctx.env.RELIEFWEB_APPNAME),
  async fetch(source, ctx) {
    const params = new URLSearchParams();
    params.set('appname', ctx.env.RELIEFWEB_APPNAME);
    params.set('limit', '100');
    params.set('filter[field]', 'country');
    params.set('filter[value]', source.config?.country || 'Egypt');
    params.set('sort[]', 'date:desc');
    for (const f of ['title', 'source.name', 'source.url', 'url', 'date.created', 'body']) params.append('fields[include][]', f);
    const d = await getJson(ctx.fetch, `https://api.reliefweb.int/v2/jobs?${params}`);
    return (d.data || []).map((item) => {
      const f = item.fields || {};
      const r = blank(String(item.id), f.url);
      r.title = f.title || '';
      r.company = f.source?.[0]?.name || '';
      r.location_text = (source.config?.country || 'Egypt');
      r.apply_url = f.url || null;
      r.description = stripHtml(f.body || '');
      setPosted(r, f.date?.created, 'reliefweb:date.created');
      r.raw = { reliefweb_id: item.id };
      return r;
    });
  }
};

export const ADAPTERS = { himalayas, jooble, careerjet, reliefweb };

export function adapterFor(source) {
  if (ADAPTERS[source.id]) return ADAPTERS[source.id];
  if (String(source.id).startsWith('ats_')) return ats;
  return null;
}

// ------------------------------------------------------------------ AI extraction
//
// Gemini only reads the text the source already gave us and pulls out structure.
// It never returns a salary, and anything it returns has to appear in the text.

const AI_SCHEMA = {
  type: 'object',
  properties: {
    jobs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          i: { type: 'integer' },
          field: { type: 'string', enum: FIELDS },
          experience_level: { type: 'string', enum: ['intern', 'junior', 'mid', 'senior'] },
          experience_min_years: { type: 'integer' },
          skills: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                basis: { type: 'string', enum: ['explicit', 'inferred'] },
                quote: { type: 'string' }
              },
              required: ['name', 'basis']
            }
          }
        },
        required: ['i', 'field']
      }
    }
  },
  required: ['jobs']
};

export async function aiEnrich(batch, ctx) {
  const key = ctx.env.GEMINI_API_KEY || ctx.env.GOOGLE_API_KEY;
  if (!key || !batch.length) return batch;
  // The retired 2.x flash models return 404 for this key, and the failure was silent: the
  // pass just kept the rows as they were. flash-lite is the model the app's own AI path
  // uses, so the aggregator shares no quota bucket with CV analysis.
  const model = ctx.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const payload = batch.map((j, i) => ({
    i, title: j.title, company: j.company,
    text: String(j.description || '').slice(0, 1200)
  }));
  const prompt = [
    'You extract structured facts from job postings. Use ONLY the text given.',
    'If a fact is not stated, omit it. Never guess a number, a skill or a level.',
    'field: pick one from ' + FIELDS.join(', ') + '.',
    'experience_min_years: only if the text states a number of years.',
    'skills: at most 8, each {"name","basis","quote"}.',
    '  basis "explicit": the posting itself names the skill (React, Excel, SQL, تحليل بيانات).',
    '  basis "inferred": the posting does not name it but clearly requires it (it asks for REST APIs, so REST is inferred).',
    '  quote: copy the exact words from the text, unchanged, 5-20 words. For inferred this is the sentence you inferred from.',
    'A skill you cannot support with the text must not be listed at all. Prefer fewer, real skills over a long list.',
    'Return JSON: {"jobs":[{"i":0,"field":"it","experience_level":"mid","experience_min_years":3,"skills":[{"name":"React","basis":"explicit","quote":"strong React experience"}]}]}',
    JSON.stringify(payload)
  ].join('\n');
  const res = await ctx.fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: AI_SCHEMA }
      })
    }
  );
  if (!res.ok) {
    // A failed AI call must never look like "this posting had no skills": the rows say so,
    // the run log says so, and the admin sees it.
    for (const job of batch) job.ai_error = `gemini_http_${res.status}`;
    ctx.warn(`gemini HTTP ${res.status}`);
    return batch;
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  let parsed;
  try { parsed = JSON.parse(text); } catch {
    for (const job of batch) job.ai_error = 'gemini_bad_json';
    return batch;
  }
  for (const item of parsed.jobs || []) {
    const job = batch[item.i];
    if (!job) continue;
    const hay = `${job.title}\n${job.description}`.toLowerCase();
    // The AI does not set the field: it is assigned by classifyField on real evidence only.
    if (item.experience_level) job.experience_level = item.experience_level;
    if (Number.isInteger(item.experience_min_years) && job.experience_min_years == null) {
      // only accept the number when the text really contains it
      if (new RegExp(`\\b${item.experience_min_years}\\b`).test(hay)) job.experience_min_years = item.experience_min_years;
    }
    if (Array.isArray(item.skills)) {
      // Nothing is inferred from a posting that says almost nothing, and every claim
      // has to be found in the text before it is kept.
      const allowInferred = normText(job.description).length >= 60;
      const v = verifySkillClaims(`${job.title}\n${job.description}`, item.skills, { max: 8, allowInferred });
      const merged = mergeSkills(job.skills, v, 10);
      job.skills = merged.skills;
      job.skills_explicit = merged.explicit;
      job.skills_inferred = merged.inferred;
      job.skills_evidence = v.evidence;
      job.skills_dropped = v.dropped;
    }
    job.ai = true;
  }
  return batch;
}

// ------------------------------------------------------------------ link validation

const CLOSED_NOTICE = [
  /no longer accepting applications/i, /this job (posting )?has (expired|been closed)/i,
  /position has been filled/i, /job (is )?no longer available/i, /vacancy (is )?closed/i,
  /انتهت صلاحية/i, /لم يعد متاح/i, /تم إغلاق/i, /تم شغل الوظيفة/i, /الوظيفة مغلقة/i
];

// Only these results are proof the posting is gone. A 403, a 429, a 5xx or a timeout
// means we could not verify, which is a different thing from a closed job.
export const HARD_CLOSE = new Set(['http_404', 'http_410', 'redirect_home', 'closed_notice']);

export async function checkLink(url, ctx) {
  if (!url) return { result: 'error', detail: 'no url' };
  let res;
  try {
    res = await ctx.fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' }
    });
  } catch (e) {
    return { result: 'unverified', detail: String(e.message || e).slice(0, 120) };
  }
  if (res.status === 404) return { result: 'http_404', detail: 'HTTP 404' };
  if (res.status === 410) return { result: 'http_410', detail: 'HTTP 410' };
  if (res.status === 403 || res.status === 429 || res.status >= 500) {
    return { result: 'unverified', detail: `HTTP ${res.status}` };
  }
  if (res.status >= 400) return { result: 'error', detail: `HTTP ${res.status}` };

  const finalUrl = res.url || url;
  try {
    const a = new URL(url), b = new URL(finalUrl);
    const homePaths = ['', '/', '/jobs', '/careers', '/en', '/ar'];
    if (a.pathname.length > 3 && homePaths.includes(b.pathname) && a.pathname !== b.pathname) {
      return { result: 'redirect_home', detail: `${a.pathname} -> ${b.pathname}` };
    }
  } catch { /* relative or odd url: fall through to the body check */ }

  let body = '';
  try { body = (await res.text()).slice(0, 200000); } catch { /* ignore */ }
  const plain = stripHtml(body).slice(0, 60000);
  for (const re of CLOSED_NOTICE) {
    if (re.test(plain)) return { result: 'closed_notice', detail: String(re).slice(0, 60) };
  }
  return { result: 'ok', detail: null };
}

// ------------------------------------------------------------------ dedupe

export function isDuplicate(row, existing) {
  const fp = fingerprint(row.source_id, row.external_id);
  if (existing.byFingerprint.has(fp)) {
    const prev = existing.byFingerprint.get(fp);
    return { dup: true, reason: 'same source id', prev };
  }
  if (row.content_key && existing.byContentKey && existing.byContentKey.has(row.content_key)) {
    return { dup: true, reason: 'same job content from another source', prev: existing.byContentKey.get(row.content_key) };
  }
  const key = simKey(row.title, row.company, row.city);
  const same = existing.bySimKey.get(key);
  if (same) return { dup: true, reason: 'same title, company and city', prev: same };
  for (const other of existing.bySimKey.values()) {
    if (slug(other.company) !== slug(row.company)) continue;
    if (jaccard(other.title, row.title) >= 0.85) {
      return { dup: true, reason: 'near-identical title at the same company', prev: other };
    }
  }
  return { dup: false };
}

// ------------------------------------------------------------------ the run

export async function runPipeline(opts) {
  const ctx = {
    fetch: opts.fetch,
    env: opts.env || {},
    warn: opts.warn || ((m) => { (opts.warnings ||= []).push(m); }),
    warnings: opts.warnings || []
  };
  const db = opts.db;
  const now = opts.now ? opts.now() : new Date();
  const caps = {
    ai: Number(opts.env?.AI_EXTRACT_MAX ?? 40),
    linkCheck: Number(opts.env?.LINK_CHECK_MAX ?? 60),
    newPerSource: Number(opts.env?.NEW_PER_SOURCE_MAX ?? 80)
  };

  const sources = (await db.listSources()).filter((s) => s.enabled);
  const runId = await db.startRun(opts.trigger || 'cron');
  const stats = {
    fetched: 0, inserted: 0, duplicates: 0, needs_review: 0, expired: 0,
    failed_sources: 0, published: 0, per_source: {}, ai_used: 0, links_checked: 0, unverified: 0,
    link_results: {}
  };

  let publishReady = false;
  let publishWhy = null;
  try { publishReady = await db.publishReady(); } catch (e) { publishReady = false; publishWhy = String(e.message || e).slice(0, 200); }
  if (!publishReady) ctx.warn(`publishing off: ${publishWhy || 'attribution columns missing'}`);

  const collected = [];
  const seenBySource = {};   // source_id -> Set(fingerprint) of what the feed listed today
  for (const source of sources) {
    const adapter = adapterFor(source);
    const per = { fetched: 0, new: 0, dup: 0, review: 0, published: 0, expired: 0, error: null };
    stats.per_source[source.id] = per;
    if (!adapter) { per.error = 'no adapter'; stats.failed_sources++; continue; }
    if (adapter.enabled && !adapter.enabled(ctx)) {
      per.error = 'disabled: missing key';
      continue;
    }
    try {
      const raw = await adapter.fetch(source, ctx);
      per.fetched = raw.length;
      stats.fetched += raw.length;
      const seen = new Set();
      for (const r of raw) {
        const row = finalizeRow(source, r, now);
        if (!row) continue;
        seen.add(row.fingerprint);
        collected.push(row);
      }
      seenBySource[source.id] = seen;
      await db.touchSource(source.id, now);
    } catch (e) {
      per.error = e.message;
      stats.failed_sources++;
    }
  }

  // A job that has dropped out of its source's live feed twice in a row is closed:
  // the board no longer lists it, so we stop showing it and close the published row.
  for (const sourceId of Object.keys(seenBySource)) {
    const seen = seenBySource[sourceId];
    if (!seen.size) continue;
    let live = [];
    try { live = await db.publishedForSource(sourceId); } catch { live = []; }
    for (const row of live) {
      if (seen.has(row.fingerprint)) {
        if (row.missing_runs) await db.setMissing(row.id, 0);
        continue;
      }
      const next = (row.missing_runs || 0) + 1;
      if (next >= 2) {
        await db.updateAggregated(row.id, {
          status: 'expired', status_reason: 'no longer listed by the source', check_result: 'gone_from_feed', missing_runs: next
        });
        if (row.job_id) await db.closeJob(row.job_id);
        await db.audit({ action: 'expire', aggregated_job_id: row.id, job_id: row.job_id, note: 'المصدر شال الوظيفة من قائمته، اتشالت من الموقع' });
        stats.expired++;
        stats.per_source[sourceId] && (stats.per_source[sourceId].expired++);
      } else {
        await db.setMissing(row.id, next);
      }
    }
  }

  // Trim per source so one noisy feed cannot swamp the board.
  const bySource = {};
  for (const row of collected) (bySource[row.source_id] ||= []).push(row);
  const kept = [];
  for (const id of Object.keys(bySource)) {
    const rows = bySource[id];
    rows.sort((a, b) => String(b.posted_at || '').localeCompare(String(a.posted_at || '')));
    kept.push(...rows.slice(0, caps.newPerSource));
  }

  // What we already know, in one read per dimension.
  const fps = kept.map((r) => r.fingerprint);
  const existingRows = await db.findExisting(fps);
  const existing = { byFingerprint: new Map(), bySimKey: new Map(), byContentKey: new Map() };
  for (const e of existingRows) {
    existing.byFingerprint.set(e.fingerprint, e);
    if (e.sim_key) existing.bySimKey.set(e.sim_key, e);
    if (e.content_key) existing.byContentKey.set(e.content_key, e);
  }

  const fresh = [];
  for (const row of kept) {
    const d = isDuplicate(row, existing);
    if (d.dup) {
      stats.duplicates++;
      (stats.duplicates_sample ||= []).length < 12 &&
        stats.duplicates_sample.push({ title: row.title, company: row.company, source: row.source_id, reason: d.reason });
      stats.per_source[row.source_id].dup++;
      if (d.prev && d.prev.id) await db.touchAggregated(d.prev.id, now);
      continue;
    }
    existing.bySimKey.set(row.sim_key, row);
    if (row.content_key) existing.byContentKey.set(row.content_key, row);
    fresh.push(row);
  }

  // AI structure pass, in small batches, only for rows still missing structure.
  const needAi = fresh.filter((r) => !r.field || r.experience_min_years == null || (r.skills || []).length === 0);
  for (let i = 0; i < needAi.length && stats.ai_used < caps.ai; i += 8) {
    const batch = needAi.slice(i, Math.min(i + 8, caps.ai - stats.ai_used + i));
    if (!batch.length) break;
    try {
      await aiEnrich(batch, ctx);
      stats.ai_used += batch.length;
      const failed = batch.filter((r) => r.ai_error);
      if (failed.length) {
        stats.ai_failed = (stats.ai_failed || 0) + failed.length;
        ctx.warn(`ai failed on ${failed.length} rows: ${failed[0].ai_error}`);
      }
    } catch (e) { ctx.warn(`ai batch failed: ${e.message}`); break; }
  }

  // Link check the new rows, then a rolling re-check of what is already published.
  let budget = caps.linkCheck;
  for (const row of fresh) {
    if (!row.apply_url) { row.check_result = 'error'; row.status = 'review'; row.status_reason = 'no apply link'; continue; }
    if (row.source_kind === 'ats' || row.source_kind === 'remote_api') {
      // The feed we just read IS the source's live list: a posting in it is open, and a
      // listing that drops out of the feed is caught by the presence check above.
      row.check_result = 'listed_in_board';
      row.last_checked_at = now;
      continue;
    }
    if (budget <= 0) { row.check_result = 'unverified'; continue; }
    const r = await checkLink(row.apply_url, ctx);
    budget--; stats.links_checked++;
    stats.link_results[r.result] = (stats.link_results[r.result] || 0) + 1;
    row.check_result = r.result;
    row.last_checked_at = now;
    if (HARD_CLOSE.has(r.result)) {
      row.status = 'expired';
      row.status_reason = `apply link: ${r.result}`;
      stats.expired++;
      stats.per_source[row.source_id].expired++;
    } else if (r.result === 'unverified' || r.result === 'error') {
      stats.unverified = (stats.unverified || 0) + 1;
    }
  }

  // Rolling re-check of published rows that have gone stale.
  if (budget > 0) {
    const stale = await db.stalePublished(7, 60);
    for (const s of stale) {
      if (budget <= 0) break;
      const r = await checkLink(s.apply_url || s.source_url, ctx);
      budget--; stats.links_checked++;
      stats.link_results[r.result] = (stats.link_results[r.result] || 0) + 1;
      const patch = { last_checked_at: now, check_result: r.result };
      if (!HARD_CLOSE.has(r.result)) {
        await db.updateAggregated(s.id, patch);
      } else {
        patch.status = 'expired';
        patch.status_reason = `apply link: ${r.result}`;
        await db.updateAggregated(s.id, patch);
        if (s.job_id) await db.closeJob(s.job_id);
        await db.audit({ action: 'expire', aggregated_job_id: s.id, job_id: s.job_id, note: 'فحص دوري: الرابط مش راد، اتشالت من الموقع', details: { check: r.result } });
        stats.expired++;
      }
    }
  }

  // Persist, then publish the ones that pass.
  for (const row of fresh) {
    const inserted = await db.insertAggregated(row, now);
    if (!inserted) continue;
    stats.inserted++;
    stats.per_source[row.source_id].new++;
    if (row.status === 'review') { stats.needs_review++; stats.per_source[row.source_id].review++; continue; }
    // Publish and let the insert itself prove the attribution columns exist: any error
    // is caught here and recorded on the row instead of hiding the job silently.
    try {
      const jobId = await db.publishJob({ ...row, id: inserted.id });
      if (jobId) {
        await db.updateAggregated(inserted.id, { job_id: jobId, status: 'published', published_at: now, status_reason: null });
        stats.published++;
        stats.per_source[row.source_id].published++;
      } else {
        await db.updateAggregated(inserted.id, { status: 'review', status_reason: 'publish returned no id' });
        stats.needs_review++;
      }
    } catch (e) {
      const msg = String(e.message || e).slice(0, 200);
      await db.updateAggregated(inserted.id, { status: 'review', status_reason: `publish error: ${msg}` });
      stats.needs_review++;
      ctx.warn(`publish failed: ${msg}`);
    }
  }

  // Repair: anything marked published in the ledger but missing from the jobs board
  // (an earlier run that could not publish) gets another try, and any error is recorded.
  try {
    const orphans = await db.publishedWithoutJob(200);
    for (const o of orphans) {
      try {
        const jobId = await db.publishJob(o);
        if (jobId) {
          await db.updateAggregated(o.id, { job_id: jobId, published_at: now, status_reason: null });
          stats.published++;
          stats.repaired = (stats.repaired || 0) + 1;
        } else {
          await db.updateAggregated(o.id, { status: 'review', status_reason: 'publish returned no id' });
          stats.needs_review++;
        }
      } catch (e) {
        const msg = String(e.message || e).slice(0, 200);
        await db.updateAggregated(o.id, { status: 'review', status_reason: `publish error: ${msg}` });
        stats.needs_review++;
        ctx.warn(`publish failed: ${msg}`);
      }
    }
  } catch (e) {
    ctx.warn(`repair pass failed: ${String(e.message || e).slice(0, 160)}`);
  }

  await db.finishRun(runId, {
    status: stats.failed_sources === sources.length && sources.length > 0 ? 'error' : 'ok',
    fetched: stats.fetched, inserted: stats.inserted, duplicates: stats.duplicates,
    needs_review: stats.needs_review, expired: stats.expired, failed_sources: stats.failed_sources,
    per_source: stats.per_source, error: ctx.warnings.slice(0, 5).join(' | ') || null,
    finished_at: now
  });

  return { run_id: runId, publish_ready: publishReady, ...stats, warnings: ctx.warnings };
}

// Normalise one raw job into a row we are willing to store.
export function finalizeRow(source, r, now) {
  // The source's own expiry date is authoritative: a listing past it is closed.
  const expiry = r.raw && r.raw.expiryDate ? Date.parse(r.raw.expiryDate) : NaN;
  if (Number.isFinite(expiry) && expiry < now.getTime()) return null;

  const title = String(r.title || '').trim();
  const company = String(r.company || '').trim();
  if (!title || !company) return null;
  if (title.length > 200) return null;

  const loc = egyptLocation(r.location_text);
  const isRemote = Boolean(r.is_remote) || REMOTE_RE.test(r.location_text || '');
  if (!loc.isEgypt && !isRemote) return null;          // not for Egypt, not remote: skip
  if (!loc.isEgypt && isRemote && source.id.startsWith('ats_')) return null; // ATS: only Egypt locations

  // A remote job is only for Egypt when the source says Egypt may apply. Himalayas
  // answers that with its country filter; the empty restriction list means worldwide.
  if (isRemote && source.kind === 'remote_api') {
    const restricts = (r.raw && Array.isArray(r.raw.locationRestrictions)) ? r.raw.locationRestrictions : [];
    const allowsEgypt = restricts.length === 0 || restricts.some((c) => /egypt/i.test(String(c)));
    if (!allowsEgypt) return null;
  }

  const description = String(r.description || '').trim();
  const text = `${title}\n${description}`;
  const row = {
    source_id: source.id,
    source_label: r.source_label || source.attribution || source.label,
    source_kind: source.kind,
    external_id: String(r.external_id),
    fingerprint: fingerprint(source.id, r.external_id),
    sim_key: simKey(title, company, loc.city),
    content_key: contentKey(title, company),
    source_url: r.source_url || r.apply_url,
    apply_url: r.apply_url || null,
    title, company,
    city: loc.city || (isRemote ? 'Remote' : (loc.isEgypt ? 'Egypt' : null)),
    governorate: loc.governorate,
    country: 'EG',
    is_remote: isRemote,
    remote_scope: r.remote_scope || (isRemote ? 'open to Egypt (remote)' : null),
    job_type: r.job_type || jobTypeFromText(text),
    work_mode: r.work_mode || (isRemote ? 'remote' : null),   // not stated and not remote: leave it unknown
    salary_min: r.salary_min ?? null,
    salary_max: r.salary_max ?? null,
    currency: r.currency || null,
    salary_period: r.salary_period || null,
    experience_min_years: r.experience_min_years ?? yearsFromText(description),
    experience_level: r.experience_level || classifyLevel(text),
    field: r.field || classifyField(title, description),
    skills: (r.skills || []).slice(0, 10),
    skills_explicit: ((r.skills_explicit && r.skills_explicit.length) ? r.skills_explicit : (r.skills || [])).slice(0, 10),
    skills_inferred: (r.skills_inferred || []).slice(0, 10),
    skills_evidence: r.skills_evidence || null,
    description: description.slice(0, 12000),
    raw: r.raw || null,
    posted_at: r.posted_at || null,
    posted_at_source: r.posted_at_source || null
  };

  // Confidence: a job is published only when it is complete enough to be useful and
  // we can point the applicant at the original posting.
  let conf = 0;
  if (row.title) conf += 0.2;
  if (row.company) conf += 0.2;
  if (row.apply_url) conf += 0.2;
  if (row.description.length > 120) conf += 0.2;
  if (loc.isEgypt) conf += 0.1;
  if (row.field && row.field !== 'other') conf += 0.1;
  row.confidence = Math.round(conf * 100) / 100;

  const problems = [];
  if (!row.apply_url) problems.push('no apply link');
  if (row.description.length < 120) problems.push('thin description');
  if (!loc.isEgypt && !isRemote) problems.push('location unclear');
  if (row.company.length < 2) problems.push('company missing');

  row.status = problems.length ? 'review' : 'published';
  row.status_reason = problems.length ? problems.join(', ') : null;
  row.last_checked_at = null;
  row.check_result = null;
  return row;
}

// ------------------------------------------------------------------ HTTP entry point

async function isAuthorized(req, deps) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return false;
  const direct = [deps.env.AGGREGATOR_TOKEN, deps.env.SUPABASE_SERVICE_ROLE_KEY].filter(Boolean);
  if (direct.includes(token)) return true;
  // the shared cron token lives in a service-role-only table, so the daily schedule and
  // a manual curl can both authenticate without a dashboard secret
  try {
    if (deps.db && typeof deps.db.cronToken === 'function') {
      const stored = await deps.db.cronToken();
      if (stored && stored === token) return true;
    }
  } catch { /* fall through to the admin check */ }
  // an admin signed into the dashboard may also press the manual run button.
  // this path uses only the user's own token: /auth/v1/user proves who they are and
  // rpc/is_admin (security definer) answers from app_users, so the function needs no
  // service-role key to let an admin approve a job.
  const base = (deps.env.SUPABASE_URL || 'https://nwhlxlbcsupynpishlbx.supabase.co').replace(/\/$/, '');
  const key = deps.env.SUPABASE_ANON_KEY || deps.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return false;
  try {
    const u = await deps.fetch(`${base}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` }
    });
    if (!u.ok) return false;
    const user = await u.json();
    if (!user?.id) return false;
    const r = await deps.fetch(`${base}/rest/v1/rpc/is_admin`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}'
    });
    if (!r.ok) return false;
    return (await r.json()) === true;
  } catch {
    return false;
  }
}

async function actorFrom(req, deps) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const base = (deps.env.SUPABASE_URL || 'https://nwhlxlbcsupynpishlbx.supabase.co').replace(/\/$/, '');
  const key = deps.env.SUPABASE_ANON_KEY || deps.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !key) return { id: null, email: 'system' };
  try {
    const u = await deps.fetch(`${base}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } });
    if (!u.ok) return { id: null, email: 'system' };
    const user = await u.json();
    return { id: user?.id || null, email: user?.email || 'system' };
  } catch {
    return { id: null, email: 'system' };
  }
}

function json(obj, status, cors) {
  return new Response(JSON.stringify(obj), {
    status: status || 200, headers: { ...(cors || {}), 'Content-Type': 'application/json' }
  });
}

export function handler(deps) {
  return async (req) => {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    };
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (!(await isAuthorized(req, deps))) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } });
    }
    let body = {};
    try { body = await req.json(); } catch { /* empty body is fine */ }

    // Admin actions from the review queue. Every one of them is audited.
    const actor = await actorFrom(req, deps);
    const who = (extra) => ({ actor_id: actor.id, actor_email: actor.email, ...extra });
    try {
      if (body.action === 'publish' && body.id) {
        const row = await deps.db.getAggregated(body.id);
        if (!row) return json({ error: 'not found' }, 404, cors);
        if (row.job_id) return json({ job_id: row.job_id, already: true }, 200, cors);
        // the same job from a different URL must not go live twice
        const dup = await deps.db.duplicateContent(row.content_key, row.id);
        if (dup) {
          await deps.db.audit(who({ action: 'publish', aggregated_job_id: row.id, title: row.title, company: row.company, source_id: row.source_id, note: 'اتمنع النشر: نفس الوظيفة موجودة قبل كده', details: { duplicate_of: dup.id } }));
          return json({ error: 'duplicate: this job is already on the board', duplicate_of: dup.id }, 409, cors);
        }
        // a row read back from the ledger has no feed-only fields, so fill the ones jobs requires
        row.description = row.description || row.title;
        // posted_at is left exactly as the source gave it; if the source gave none, it stays null
        row.skills = row.skills || [];
        row.skills_explicit = row.skills_explicit || row.skills;
        row.skills_inferred = row.skills_inferred || [];
        const jobId = await deps.db.publishJob(row);
        if (!jobId) return json({ error: 'publish failed' }, 500, cors);
        await deps.db.updateAggregated(row.id, { job_id: jobId, status: 'published', status_reason: 'approved by admin', published_at: new Date() });
        await deps.db.audit(who({ action: 'publish', aggregated_job_id: row.id, job_id: jobId, title: row.title, company: row.company, source_id: row.source_id, note: 'اتنشرت بعد مراجعة الأدمن' }));
        return json({ job_id: jobId }, 200, cors);
      }
      if (body.action === 'reject' && body.id) {
        const row = await deps.db.getAggregated(body.id);
        if (!row) return json({ error: 'not found' }, 404, cors);
        await deps.db.updateAggregated(body.id, { status: 'rejected', status_reason: 'rejected by admin' });
        await deps.db.audit(who({ action: 'reject', aggregated_job_id: row.id, job_id: row.job_id, title: row.title, company: row.company, source_id: row.source_id, note: 'اترفضت من قائمة المراجعة' }));
        return json({ ok: true }, 200, cors);
      }
      if (body.action === 'skills') {
        // Fill empty skills from the posting text, for one row or a small batch. Only the
        // skills columns are written; the text and every other field stay as they are.
        const limit = Math.min(25, Math.max(1, Number(body.limit) || 10));
        const picked = body.id ? [await deps.db.getAggregated(body.id)] : await deps.db.listMissingSkills(limit);
        const aiCtx = { fetch: deps.fetch, env: deps.env, warn: () => {} };
        const rows = picked.filter(Boolean);
        const done = [];
        let dropped = 0;
        let skipped = 0;
        let aiErrors = 0;
        let aiErrorSample = null;
        // Eight postings per request: the same batching the daily pipeline uses, so the
        // quota is spent on postings rather than on round trips.
        for (let i = 0; i < rows.length; i += 8) {
          const batch = rows.slice(i, i + 8).map((row) => ({
            ...row, skills: [], skills_explicit: [], skills_inferred: [], skills_evidence: null, ai_error: null
          }));
          await aiEnrich(batch, aiCtx);
          for (const r of batch) {
            if (r.ai_error) { aiErrors++; aiErrorSample ||= r.ai_error; continue; }
            dropped += r.skills_dropped || 0;
            if (!(r.skills || []).length) { skipped++; await deps.db.setAiError(r.id, 'no_skills_found'); continue; }
            await deps.db.setSkills(r.id, {
              skills: r.skills,
              skills_explicit: r.skills_explicit || [],
              skills_inferred: r.skills_inferred || [],
              skills_evidence: r.skills_evidence || null
            }, r.job_id);
            done.push({ id: r.id, title: r.title, explicit: (r.skills_explicit || []).length, inferred: (r.skills_inferred || []).length });
          }
        }
        const failNote = aiErrors ? `، فشل الاتصال بالموديل على ${aiErrors} وظيفة (${aiErrorSample})` : '';
        await deps.db.audit(who({ action: 'skills', note: `استخراج مهارات لـ ${done.length} وظيفة، اترفض ${dropped} مهارة مش موجودة في نص الإعلان${failNote}`, details: { rows: done, dropped, skipped, ai_errors: aiErrors, ai_error: aiErrorSample } }));
        return json({ updated: done.length, dropped, skipped, ai_errors: aiErrors, ai_error: aiErrorSample, rows: done }, 200, cors);
      }
      if (body.action === 'edit' && body.id && body.patch) {
        const row = await deps.db.getAggregated(body.id);
        if (!row) return json({ error: 'not found' }, 404, cors);
        const allowed = ['title', 'company', 'city', 'governorate', 'field', 'job_type', 'work_mode',
          'experience_level', 'experience_min_years', 'remote_scope', 'is_remote'];
        const patch = {};
        for (const k of allowed) if (body.patch[k] !== undefined) patch[k] = body.patch[k];
        if (!Object.keys(patch).length) return json({ error: 'nothing to change' }, 400, cors);
        if (patch.title || patch.company) patch.content_key = contentKey(patch.title || row.title, patch.company || row.company);
        await deps.db.updateAggregated(row.id, patch);
        await deps.db.audit(who({ action: 'edit', aggregated_job_id: row.id, job_id: row.job_id, title: patch.title || row.title, company: patch.company || row.company, source_id: row.source_id, note: 'اتعدلت بيانات الوظيفة', details: { fields: Object.keys(patch) } }));
        return json({ ok: true, patch }, 200, cors);
      }
      // re-check one suspect row, or a batch, right now
      if (body.action === 'recheck') {
        const targets = [];
        if (body.id) {
          const one = await deps.db.getAggregated(body.id);
          if (!one) return json({ error: 'not found' }, 404, cors);
          targets.push(one);
        } else {
          targets.push(...(await deps.db.rowsByStatus(['review', 'published'], body.limit || 10)));
        }
        const out = { checked: 0, expired: 0, unverified: 0, ok: 0, details: [] };
        for (const row of targets) {
          const url = row.apply_url || row.source_url;
          if (!url) {
            await deps.db.updateAggregated(row.id, { check_result: 'error', status_reason: 'no apply link' });
            out.unverified++;
            out.details.push({ id: row.id, title: row.title, result: 'no_link' });
            continue;
          }
          const r = await checkLink(url, { fetch: deps.fetch, warn: () => {} });
          out.checked++;
          const patch = { last_checked_at: new Date(), check_result: r.result };
          if (HARD_CLOSE.has(r.result)) {
            patch.status = 'expired';
            patch.status_reason = `apply link: ${r.result}`;
            await deps.db.updateAggregated(row.id, patch);
            if (row.job_id) await deps.db.closeJob(row.job_id);
            await deps.db.audit(who({ action: 'expire', aggregated_job_id: row.id, job_id: row.job_id, title: row.title, company: row.company, source_id: row.source_id, note: 'الفحص: الرابط مش راد، اتشالت من الموقع', details: { check: r.result } }));
            out.expired++;
          } else if (r.result === 'unverified' || r.result === 'error') {
            await deps.db.updateAggregated(row.id, patch);
            await deps.db.audit(who({ action: 'recheck', aggregated_job_id: row.id, job_id: row.job_id, title: row.title, company: row.company, source_id: row.source_id, note: 'الفحص: الرابط مش متاح دلوقتي', details: { check: r.result, error: String(r.detail || '').slice(0, 200) } }));
            out.unverified++;
          } else {
            await deps.db.updateAggregated(row.id, patch);
            await deps.db.audit(who({ action: 'recheck', aggregated_job_id: row.id, job_id: row.job_id, title: row.title, company: row.company, source_id: row.source_id, note: 'الفحص: الوظيفة لسه مفتوحة', details: { check: r.result } }));
            out.ok++;
          }
          out.details.push({ id: row.id, title: row.title, result: r.result });
        }
        return json(out, 200, cors);
      }
    } catch (e) {
      return json({ error: String(e.message || e) }, 500, cors);
    }

    try {
      const out = await runPipeline({
        fetch: deps.fetch, env: deps.env, db: deps.db,
        trigger: body.trigger === 'manual' ? 'manual' : 'cron'
      });
      return new Response(JSON.stringify(out), { headers: { ...cors, 'Content-Type': 'application/json' } });
    } catch (e) {
      return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
    }
  };
}

if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function') {
  const env = Deno.env.toObject();
  Deno.serve(handler({ fetch: fetch, env, db: createSupabaseDb(env) }));
}
