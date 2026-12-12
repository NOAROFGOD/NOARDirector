// Admin-only access to Brain usage + QA reports. FAIL-CLOSED: without an admin check, every call is 403.
//
// deps.isAdmin(request, env) -> boolean | Promise<boolean>   (plug in your EXISTING admin auth)
// deps.store: { put(report), list(limit) }  (KV / D1 / memory). Defaults to a small in-memory ring.

export function createMemoryStore(max = 50) {
  const ring = [];
  return {
    async put(r) { ring.unshift(r); if (ring.length > max) ring.pop(); },
    async list(limit = 20) { return ring.slice(0, limit); },
  };
}

// Keep reports small: never store full scripts here, only ids, scores, timings, decisions.
export function slimReport(report, meta = {}) {
  const r = report || {};
  return {
    id: meta.id || crypto.randomUUID(),
    at: r.startedAt || new Date().toISOString(),
    promptPreview: String(meta.prompt || '').slice(0, 120),
    fellBack: !!r.fellBack, error: r.error || null, skipped: r.skipped || null,
    final: r.final || null, ab: r.ab || null, decisions: r.decisions || [],
    brainUsage: (r.brainUsage || []).map((u) => ({ stage: u.stage, model: u.model, ms: u.ms, matchedPrompt: u.matchedPrompt, items: u.items })),
    stages: (r.stages || []).map((s) => ({ stage: s.stage, ms: s.ms, valid: s.valid, total: s.total, scores: s.scores,
      issues: (s.issues || []).slice(0, 6), qa: s.qa && s.qa.map((c) => ({ id: c.id, pass: c.pass, detail: c.detail })) })),
  };
}

export async function handleAdminBrain(request, env, deps) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  let ok = false;
  try { ok = !!(deps && deps.isAdmin && await deps.isAdmin(request, env)); } catch (_) { ok = false; }
  if (!ok) return json({ error: 'forbidden' }, 403);

  const url = new URL(request.url);
  if (url.pathname.endsWith('/stats')) return json({ stats: await deps.brain.stats(), flags: deps.flags || {} });
  if (url.pathname.endsWith('/reports')) {
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    return json({ reports: await deps.store.list(limit) });
  }
  return json({ error: 'not_found' }, 404);
}
