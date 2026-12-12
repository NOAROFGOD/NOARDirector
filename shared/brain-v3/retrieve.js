// NOAR Brain V3 — retrieval (pure ESM, zero dependencies, Workers/Pages/Node safe)
//
// Design rules
//  * Additive: nothing here touches existing NOAR code.
//  * Selective: returns a SMALL set (default ~12 items), never the whole brain.
//  * Diversity-aware: V3 has 50,000 rows but only 50 settings / 20 conflicts / 20 props /
//    10 emotions / 10 visual plans / 10 twists. Returning the top-N by score would give
//    near-duplicates, so scenarios are chosen with a greedy diversity (MMR-like) pass.
//  * Every returned item carries an id so the Admin panel can show exactly what was used.

const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'is', 'are']);

// Thai has no spaces. Use Intl.Segmenter when available; always add char n-grams as fallback.
function segmentWords(s) {
  const out = [];
  try {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      const seg = new Intl.Segmenter('th', { granularity: 'word' });
      for (const p of seg.segment(s)) if (p.isWordLike) out.push(p.segment.toLowerCase());
    }
  } catch (_) { /* ignore */ }
  if (!out.length) for (const w of s.toLowerCase().split(/[^\p{L}\p{N}]+/u)) if (w) out.push(w);
  return out;
}

export function tokenize(text) {
  const s = String(text || '').normalize('NFC');
  const words = segmentWords(s).filter((w) => w.length > 0 && !STOP.has(w));
  const grams = new Set(words);
  // Thai bigrams/trigrams over the raw string help when the segmenter splits oddly.
  const compact = s.replace(/\s+/g, '');
  for (let n = 2; n <= 3; n++) {
    for (let i = 0; i + n <= compact.length && grams.size < 400; i++) {
      const g = compact.slice(i, i + n).toLowerCase();
      if (/[\u0E00-\u0E7F]/.test(g)) grams.add(g);
    }
  }
  return grams;
}

function overlapScore(queryTokens, text, boost = 1) {
  if (!text) return 0;
  const hay = String(text).toLowerCase();
  let s = 0;
  for (const t of queryTokens) {
    if (t.length < 2) continue;
    if (hay.includes(t)) s += t.length >= 4 ? 2 : 1;
  }
  return s * boost;
}

// ---------------------------------------------------------------------------
// Loader: takes a `fetchJson(name)` function so it works with Pages assets,
// KV, R2, or fs. Results are memoised per isolate.
export function createBrain(fetchJson) {
  let cache = null;
  async function load() {
    if (cache) return cache;
    const [core, banks, v2, v3, manifest] = await Promise.all([
      fetchJson('core.json'), fetchJson('banks.json'), fetchJson('v2.json'),
      fetchJson('v3.json'), fetchJson('manifest.json'),
    ]);
    cache = { core, banks, v2, v3, manifest };
    return cache;
  }
  return { load, retrieve: (req, opts) => retrieve(load, req, opts), stats: async () => (await load()).manifest };
}

const DEFAULTS = {
  principles: 4,   // V1/V2 doctrine sections
  v2Entries: 3,    // V2 entries
  scenarios: 5,    // V3 scenarios (diverse)
  bankRows: 4,     // V1 banks (shot/prop/environment/dramatic/recipe) total
  seed: 1,
};

// request: { prompt, genre?, setting?, mood?, props?:[], stage?: 'think'|'create'|'critique'|'revise'|'qa' }
async function retrieve(load, request, options = {}) {
  const t0 = Date.now();
  const opt = { ...DEFAULTS, ...options };
  const { core, banks, v2, v3 } = await load();
  const q = [request.prompt, request.genre, request.setting, request.mood, ...(request.props || [])]
    .filter(Boolean).join(' ');
  const qt = tokenize(q);
  const used = { principles: [], v2: [], scenarios: [], banks: [] };

  // --- 1. principles (V1 sections + V2 doctrine). Stage-specific always-on picks + scored picks.
  const stageSections = {
    think: ['S02', 'S03', 'S26', 'S27'],
    create: ['S04', 'S06', 'S09', 'S10'],
    critique: ['S21', 'S22', 'S17', 'S25'],
    revise: ['S22', 'S09', 'S04'],
    qa: ['S19', 'S21', 'S17'],
  };
  const pinned = new Set(stageSections[request.stage] || []);
  const scored = core.sections.map((s) => ({
    s, score: overlapScore(qt, s.title, 3) + overlapScore(qt, s.text.slice(0, 1200)) + (pinned.has(s.id) ? 6 : 0),
  })).sort((a, b) => b.score - a.score);
  for (const { s, score } of scored.slice(0, opt.principles)) {
    used.principles.push({ id: s.id, title: s.title, score, text: s.text.slice(0, 900) });
  }

  // --- 2. V2 entries: score on context/definition/skill; cap per skill for diversity.
  const v2Scored = v2.entries.map((e) => {
    const hay = (e.f.CONTEXT || '') + ' ' + (e.f.DEFINITION || '') + ' ' + e.skill + ' ' + (e.f.AUDIENCE_LENS || '');
    return { e, score: overlapScore(qt, hay) };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  const skillSeen = new Set();
  for (const { e, score } of v2Scored) {
    if (used.v2.length >= opt.v2Entries) break;
    if (skillSeen.has(e.skill)) continue;
    skillSeen.add(e.skill);
    used.v2.push({
      id: e.id, domain: e.domain, skill: e.skill, score,
      text: [e.f.DEFINITION, e.f['SCENE FACTS'], e.f.AVOID, e.f.WARNING].filter(Boolean).join('\n').slice(0, 700),
    });
  }

  // --- 3. V3 scenarios, diversity-aware greedy selection.
  const F = v3.fields; const col = Object.fromEntries(F.map((f, i) => [f, i]));
  const vocabScore = {};
  for (const f of ['setting', 'trigger', 'conflict', 'conflict_detail', 'prop', 'prop_function', 'emotion', 'acting']) {
    vocabScore[f] = v3.vocab[f].map((v) => overlapScore(qt, v, f === 'setting' || f === 'prop' ? 2 : 1));
  }
  // Candidate pass: score all rows cheaply via vocab lookup (50k * 8 lookups is fine).
  const cands = [];
  let h = (opt.seed >>> 0) || 1;
  for (let i = 0; i < v3.rows.length; i++) {
    const r = v3.rows[i];
    let sc = 0;
    for (const f in vocabScore) sc += vocabScore[f][r[col[f]]];
    // deterministic tiny jitter so ties don't always pick the lowest ids
    h = (Math.imul(h ^ i, 2654435761) >>> 0);
    if (sc > 0) cands.push({ i, sc: sc + (h % 100) / 1000 });
  }
  // If the prompt matched nothing, fall back to a deterministic spread across the library.
  if (!cands.length) for (let k = 0; k < 400; k++) cands.push({ i: (k * 125 + (opt.seed % 125)) % v3.rows.length, sc: 0 });
  cands.sort((a, b) => b.sc - a.sc);
  const pool = cands.slice(0, 600);
  // Normalise scores to 0..1 so that diversity can actually compete with keyword overlap.
  const maxSc = pool.length ? Math.max(1e-9, pool[0].sc) : 1;
  for (const c of pool) c.n = c.sc / maxSc;
  // Axes the prompt already pinned (e.g. it names the setting or the prop) must stay on-topic, so
  // novelty is only rewarded on axes the prompt did NOT decide.
  const pinnedAxis = (f) => vocabScore[f] && vocabScore[f].some((v) => v > 0);
  const axes = ['conflict', 'emotion', 'visual_plan', 'twist', 'setting', 'prop'].filter((a) => !((a === 'setting' || a === 'prop') && pinnedAxis(a)));
  const seenAxis = Object.fromEntries(axes.map((a) => [a, new Set()]));
  while (used.scenarios.length < opt.scenarios && pool.length) {
    let bestK = 0, bestV = -Infinity;
    for (let k = 0; k < pool.length; k++) {
      const r = v3.rows[pool[k].i];
      let novelty = 0;
      for (const a of axes) if (!seenAxis[a].has(r[col[a]])) novelty++;
      const val = pool[k].n + novelty * 0.35;
      if (val > bestV) { bestV = val; bestK = k; }
    }
    const pick = pool.splice(bestK, 1)[0];
    const r = v3.rows[pick.i];
    for (const a of axes) seenAxis[a].add(r[col[a]]);
    const rec = { id: 'NOAR-SIM-' + String(pick.i + 1).padStart(5, '0'), score: +pick.sc.toFixed(2) };
    for (const f of F) rec[f] = v3.vocab[f][r[col[f]]];
    used.scenarios.push(rec);
  }

  // --- 4. V1 banks: match mood / location / beat / prop object against the prompt.
  const bankKinds = ['dramatic', 'prop', 'shot', 'environment'];
  const per = Math.max(1, Math.floor(opt.bankRows / bankKinds.length));
  for (const kind of bankKinds) {
    const rows = banks[kind] || [];
    const best = rows.map((r) => ({
      r, score: Object.values(r.tags).reduce((s, v) => s + overlapScore(qt, v, 2), 0),
    })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, per);
    for (const { r, score } of best) {
      used.banks.push({ id: `${kind.toUpperCase()}-${String(r.n).padStart(5, '0')}`, kind, score, tags: r.tags, text: r.body.join('\n').slice(0, 500) });
    }
  }

  const total = used.principles.length + used.v2.length + used.scenarios.length + used.banks.length;
  return { used, summary: { total, ms: Date.now() - t0, matchedPrompt: cands.some((c) => c.sc > 0) } };
}

// Compact text block that is injected into model prompts. Bounded in size on purpose.
export function formatBrainContext(result, { maxChars = 6000 } = {}) {
  const u = result.used;
  const parts = [];
  parts.push('[NOAR BRAIN — ความรู้ที่ค้นมาให้ ใช้เป็นแนวทาง ห้ามคัดลอกตรง ๆ และห้ามขัดกับ schema/renderer หลัก]');
  if (u.principles.length) parts.push('หลักการ:\n' + u.principles.map((p) => `• (${p.id}) ${p.title}: ${p.text.replace(/\s+/g, ' ').slice(0, 420)}`).join('\n'));
  if (u.v2.length) parts.push('กรณี/ทักษะ:\n' + u.v2.map((e) => `• (${e.id}) ${e.skill}: ${e.text.replace(/\s+/g, ' ').slice(0, 360)}`).join('\n'));
  if (u.scenarios.length) parts.push('เมล็ดสถานการณ์ (ดัดแปลงให้เข้ากับเรื่อง ไม่ใช่เนื้อเรื่องสำเร็จรูป):\n' + u.scenarios.map((s) =>
    `• (${s.id}) ที่=${s.setting}; เหตุ=${s.trigger}; ขัดแย้ง=${s.conflict_detail}; พร็อพ=${s.prop} (${s.prop_function}); อารมณ์=${s.emotion}; ภาพ=${s.visual_plan}; ${s.twist}`).join('\n'));
  if (u.banks.length) parts.push('ตัวช่วยกำกับ:\n' + u.banks.map((b) => `• (${b.id}) ${Object.entries(b.tags).map(([k, v]) => `${k}=${v}`).join(', ')} :: ${b.text.replace(/\s+/g, ' ').slice(0, 220)}`).join('\n'));
  let s = parts.join('\n\n');
  if (s.length > maxChars) s = s.slice(0, maxChars) + '\n…(ตัดเพื่อจำกัดขนาด)';
  return s;
}
