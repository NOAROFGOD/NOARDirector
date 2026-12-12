// NOAR Brain V3 — Think → Create → Critique → Revise → QA
//
// Safety contract (so the existing system cannot break):
//  1. Disabled by default (options.enabled !== true  -> straight call to baseGenerate).
//  2. Fail-open: ANY error / timeout / invalid result falls back to the original generator's output.
//  3. The existing output format is never changed: `validate(output)` (your existing validator) gates
//     every candidate. A revision that fails validation is discarded.
//  4. Brain details + quality report go ONLY into `adminReport`. Public callers must use
//     `toPublicResponse()` which strips it. Show it only behind your admin auth.
//  5. The model is never asked to reveal chain-of-thought; "Think" returns a compact plan JSON.

import { formatBrainContext } from './retrieve.js';

export const CRITERIA = [
  'intent_fit', 'causality', 'originality', 'character_truth', 'visual_readability',
  'thai_plausibility', 'prop_use', 'pacing', 'continuity', 'renderer_validity',
];

export function extractJson(text) {
  if (!text) return null;
  const s = String(text).replace(/```json|```/gi, '').trim();
  try { return JSON.parse(s); } catch (_) { /* fall through */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (_) { /* ignore */ } }
  return null;
}

function withTimeout(promise, ms, label) {
  let t;
  const timer = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`timeout:${label}`)), ms); });
  return Promise.race([promise, timer]).finally(() => clearTimeout(t));
}

function scoreTotal(c) {
  if (!c || !c.scores) return -1;
  let t = 0, n = 0;
  for (const k of CRITERIA) { const v = Number(c.scores[k]); if (Number.isFinite(v)) { t += Math.max(0, Math.min(5, v)); n++; } }
  return n ? +(t / n).toFixed(2) : -1; // average 0..5
}

const LEAK = [/\[NOAR BRAIN/i, /NOAR-SIM-\d{5}/, /chain[- ]of[- ]thought/i, /<think>/i];

export function qaChecks({ output, text, validate, plan, brainTerms }) {
  const checks = [];
  let valid = true, validMsg = 'no validator supplied';
  if (validate) {
    try { const r = validate(output); valid = r === true || (r && r.ok !== false); validMsg = valid ? 'ok' : (r && r.error) || 'invalid'; }
    catch (e) { valid = false; validMsg = String(e.message || e); }
  } else { valid = !!text && text.length > 0; validMsg = valid ? 'non-empty' : 'empty'; }
  checks.push({ id: 'existing_validator', pass: valid, detail: validMsg });
  const leak = LEAK.find((re) => re.test(text || ''));
  checks.push({ id: 'no_brain_or_reasoning_leak', pass: !leak, detail: leak ? String(leak) : 'ok' });
  const hit = (brainTerms || []).filter((t) => t && (text || '').includes(t));
  checks.push({ id: 'brain_applied', pass: true, detail: `${hit.length}/${(brainTerms || []).length} brain terms appear in output`, info: true, hit });
  return { checks, valid: checks.filter((c) => !c.info).every((c) => c.pass), applied: hit };
}

export function toPublicResponse(res) {
  if (!res || typeof res !== 'object') return res;
  const { adminReport, _brain, ...rest } = res;
  return rest;
}

/**
 * @param {object} p
 * @param {object} p.request           user request (must contain .prompt)
 * @param {object} p.brain             createBrain(...) instance
 * @param {(stage:object)=>Promise<string>} p.callModel  {stage,model,system,user,json} -> text
 * @param {(request)=>Promise<{output:any,text:string}>} p.baseGenerate  EXISTING generator (fallback + baseline)
 * @param {(output)=>boolean|{ok:boolean,error?:string}} [p.validate]    EXISTING validator
 * @param {(output:any)=>string} [p.toText]  output -> string for critique (default JSON.stringify / String)
 * @param {(text:string)=>any} [p.parseOutput] model text -> output object (default: JSON if parsable else text)
 * @param {string} [p.baseSystem]      EXISTING system prompt, passed through untouched
 */
export async function runBrainPipeline(p) {
  const o = { enabled: false, maxRevisions: 1, qaRescore: true, ab: false, budgetMs: 90000, stageTimeoutMs: 40000,
    models: { think: 'gemma', create: 'gemma', critique: 'glm', revise: 'gemma', qa: 'glm' }, ...(p.options || {}) };
  const toText = p.toText || ((x) => (typeof x === 'string' ? x : JSON.stringify(x)));
  const parseOutput = p.parseOutput || ((t) => extractJson(t) ?? t);
  const started = Date.now();
  const report = { version: 'brain-v3', startedAt: new Date(started).toISOString(), stages: [], brainUsage: [], decisions: [], fellBack: false };

  if (!o.enabled) return { ...(await p.baseGenerate(p.request)), adminReport: { ...report, skipped: 'disabled' } };

  const left = () => o.budgetMs - (Date.now() - started);
  const call = async (stage, model, system, user, json) => {
    if (left() < 2000) throw new Error('budget_exhausted');
    const t0 = Date.now();
    const text = await withTimeout(p.callModel({ stage, model, system, user, json }), Math.min(o.stageTimeoutMs, left()), stage);
    return { text, ms: Date.now() - t0 };
  };
  const useBrain = async (stage, extra) => {
    const r = await p.brain.retrieve({ ...p.request, ...extra, stage });
    report.brainUsage.push({ stage, model: o.models[stage], ms: r.summary.ms, matchedPrompt: r.summary.matchedPrompt,
      items: [...r.used.principles.map((x) => ({ type: 'principle', id: x.id, title: x.title })),
        ...r.used.v2.map((x) => ({ type: 'v2', id: x.id, title: x.skill })),
        ...r.used.scenarios.map((x) => ({ type: 'scenario', id: x.id, title: `${x.setting} / ${x.conflict}` })),
        ...r.used.banks.map((x) => ({ type: 'bank', id: x.id, title: x.kind }))] });
    return r;
  };

  let best = null; // {output,text,critique,total,label}
  try {
    // ---------------- 1. THINK (compact plan, no chain-of-thought)
    const r1 = await useBrain('think');
    const think = await call('think', o.models.think,
      'คุณคือผู้กำกับวางแผนบท ตอบเป็น JSON เท่านั้น ห้ามเปิดเผยเหตุผลภายในยาว ๆ',
      `${formatBrainContext(r1, { maxChars: 4500 })}\n\nคำขอ: ${p.request.prompt}\n\nสรุปเป็น JSON: {"goal":"","audience_takeaway":"","beats":["..."],"prop_payoffs":["..."],"risks":["..."],"brain_ids_used":["..."]}`, true);
    const plan = extractJson(think.text);
    report.stages.push({ stage: 'think', ms: think.ms, ok: !!plan, plan });

    // ---------------- 2. CREATE (existing system prompt untouched; brain appended as extra context)
    const r2 = await useBrain('create', { setting: plan && plan.goal, props: plan && plan.prop_payoffs });
    const createUser = `${p.request.prompt}\n\n${formatBrainContext(r2)}\n\nแผน (ใช้เป็นแนวทาง): ${plan ? JSON.stringify(plan).slice(0, 1500) : '(ไม่มี)'}\n\nสร้างผลลัพธ์ตามรูปแบบเดิมของระบบทุกประการ`;
    const created = await call('create', o.models.create, p.baseSystem || '', createUser, false);
    let draftOut = parseOutput(created.text);
    let draftText = toText(draftOut);
    const brainTerms = [...new Set(r2.used.scenarios.flatMap((s) => [s.setting, s.prop]).concat(r2.used.banks.map((b) => b.tags.object).filter(Boolean)))];
    const qa0 = qaChecks({ output: draftOut, text: draftText, validate: p.validate, plan, brainTerms });
    report.stages.push({ stage: 'create', ms: created.ms, valid: qa0.valid, qa: qa0.checks });
    if (qa0.valid) best = { output: draftOut, text: draftText, label: 'draft', qa: qa0 };

    // ---------------- 3. CRITIQUE
    const critiqueOnce = async (stage, text) => {
      const r = await useBrain(stage);
      const c = await call(stage, o.models[stage],
        'คุณคือผู้ตรวจบท ให้คะแนน 0-5 แต่ละเกณฑ์อย่างเข้มงวด ตอบเป็น JSON เท่านั้น',
        `${formatBrainContext(r, { maxChars: 3000 })}\n\nเกณฑ์: ${CRITERIA.join(', ')}\n\nบทที่ตรวจ:\n${text.slice(0, 6000)}\n\nตอบ: {"scores":{"intent_fit":0,...},"issues":[{"criterion":"","problem":"","fix":""}]}`, true);
      const parsed = extractJson(c.text);
      return { ms: c.ms, critique: parsed, total: scoreTotal(parsed) };
    };
    if (!best) throw new Error('draft_invalid');
    const crit = await critiqueOnce('critique', draftText);
    best.critique = crit.critique; best.total = crit.total;
    report.stages.push({ stage: 'critique', ms: crit.ms, total: crit.total, scores: crit.critique && crit.critique.scores, issues: (crit.critique && crit.critique.issues) || [] });

    // ---------------- 4. REVISE (only if there is something to fix)
    const weak = (crit.critique && crit.critique.issues || []).length > 0 && crit.total >= 0 && crit.total < 4.6;
    let current = best;
    for (let i = 0; i < o.maxRevisions && weak && left() > 8000; i++) {
      const r4 = await useBrain('revise');
      const rev = await call('revise', o.models.revise, p.baseSystem || '',
        `${formatBrainContext(r4, { maxChars: 3500 })}\n\nบทเดิม:\n${current.text.slice(0, 6000)}\n\nปัญหาที่พบ:\n${JSON.stringify(crit.critique.issues).slice(0, 1800)}\n\nแก้เฉพาะจุดที่มีปัญหา คงรูปแบบ output เดิมทุกประการ`, false);
      const out = parseOutput(rev.text); const txt = toText(out);
      const qa1 = qaChecks({ output: out, text: txt, validate: p.validate, plan, brainTerms });
      report.stages.push({ stage: 'revise', ms: rev.ms, valid: qa1.valid, qa: qa1.checks });
      if (!qa1.valid || txt.length < current.text.length * 0.6) { report.decisions.push('revision_rejected_invalid_or_too_short'); break; }

      // ---------------- 5. QA (deterministic checks above + re-score so we KEEP the revision only if it is better)
      let total = current.total;
      if (o.qaRescore) {
        const rs = await critiqueOnce('qa', txt);
        total = rs.total;
        report.stages.push({ stage: 'qa', ms: rs.ms, total: rs.total, scores: rs.critique && rs.critique.scores });
      }
      if (total > current.total) { current = { output: out, text: txt, label: 'revised', total, qa: qa1 }; report.decisions.push(`revision_kept ${best.total}->${total}`); }
      else { report.decisions.push(`revision_discarded ${best.total} vs ${total}`); break; }
    }
    best = current;

    // ---------------- optional A/B baseline (Admin test only: costs extra calls)
    if (o.ab && left() > 8000) {
      const base = await p.baseGenerate(p.request);
      const bt = toText(base.output ?? base.text);
      const bc = await critiqueOnce('qa', bt);
      report.ab = { baselineTotal: bc.total, brainTotal: best.total, delta: +(best.total - bc.total).toFixed(2) };
    }

    report.final = { label: best.label, total: best.total, totalMs: Date.now() - started, applied: best.qa.applied };
    return { output: best.output, text: best.text, adminReport: report };
  } catch (err) {
    report.fellBack = true; report.error = String(err && err.message || err);
    if (best && best.output !== undefined && best.qa && best.qa.valid) {
      report.final = { label: best.label + '(partial)', totalMs: Date.now() - started };
      return { output: best.output, text: best.text, adminReport: report };
    }
    const base = await p.baseGenerate(p.request); // original behaviour
    report.final = { label: 'baseline_fallback', totalMs: Date.now() - started };
    return { ...base, adminReport: report };
  }
}
