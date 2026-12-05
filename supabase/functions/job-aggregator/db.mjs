// Supabase access for the aggregator. Everything goes through PostgREST with the
// service role key, so RLS never has to be widened for the ingest path.

export function createSupabaseDb(env) {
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
