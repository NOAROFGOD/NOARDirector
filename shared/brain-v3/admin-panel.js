// Framework-free Admin panel (works with any front-end; mobile-first).
// Mount ONLY inside your existing admin page, after your admin auth has passed:
//   import { mountBrainAdminPanel } from './brain/admin-panel.js';
//   mountBrainAdminPanel(document.getElementById('brain-admin'), { baseUrl: '/api/admin/brain' });
// The server enforces admin auth (403 otherwise); this file adds no public UI.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STAGE_LABEL = { think: 'Think', create: 'Create', critique: 'Critique', revise: 'Revise', qa: 'QA' };

function scoreBars(scores) {
  if (!scores) return '<div class="nb-muted">ไม่มีคะแนน</div>';
  return Object.entries(scores).map(([k, v]) => {
    const n = Math.max(0, Math.min(5, Number(v) || 0));
    return `<div class="nb-row"><span>${esc(k)}</span><span class="nb-bar"><i style="width:${n * 20}%"></i></span><b>${n}</b></div>`;
  }).join('');
}

function reportCard(r) {
  const fin = r.final || {};
  const status = r.skipped ? 'ปิดอยู่' : r.fellBack ? 'fallback' : 'ok';
  const crit = (r.stages || []).find((s) => s.stage === 'critique');
  const qa = [...(r.stages || [])].reverse().find((s) => s.stage === 'qa') || crit;
  const usage = (r.brainUsage || []).map((u) => `
    <details><summary>${esc(STAGE_LABEL[u.stage] || u.stage)} · ${esc(u.model || '')} · ${u.items.length} รายการ · ${u.ms}ms${u.matchedPrompt ? '' : ' · ไม่ตรงคำขอ (ใช้ชุดสำรอง)'}</summary>
      <ul>${u.items.map((i) => `<li><code>${esc(i.id)}</code> <span class="nb-muted">${esc(i.type)} · ${esc(i.title)}</span></li>`).join('')}</ul>
    </details>`).join('');
  return `<article class="nb-card">
    <header><b>${esc(r.promptPreview || '(ไม่มี prompt)')}</b>
      <span class="nb-tag nb-${status}">${status}</span></header>
    <div class="nb-muted">${esc(r.at)} · ใช้ ${esc(fin.label || '-')} · คะแนนเฉลี่ย ${fin.total ?? '-'}/5 · ${fin.totalMs ?? '-'}ms</div>
    ${r.ab ? `<div class="nb-ab">เทียบระบบเดิม: เดิม ${r.ab.baselineTotal} → ใช้ Brain ${r.ab.brainTotal} (${r.ab.delta >= 0 ? '+' : ''}${r.ab.delta})</div>` : ''}
    ${r.error ? `<div class="nb-err">${esc(r.error)}</div>` : ''}
    <h4>Brain ที่ถูกใช้</h4>${usage || '<div class="nb-muted">ไม่มี</div>'}
    ${(r.applied || []).length ? `<details><summary>ความรู้/กฎที่เปลี่ยนภาพจริง (${r.applied.length})</summary><ul>${r.applied.map((a) => `<li>ช็อต ${esc(a.n)}: ${esc(a.field)} = ${esc(a.to || '(เอาออก)')} <span class="nb-muted">${esc(a.card || a.rule)}</span></li>`).join('')}</ul></details>` : ''}
    <h4>คะแนนคุณภาพ</h4>${scoreBars(qa && qa.scores)}
    <h4>ขั้นตอน</h4>
    <div>${(r.stages || []).map((s) => `<span class="nb-chip ${s.valid === false ? 'bad' : ''}">${esc(STAGE_LABEL[s.stage] || s.stage)} ${s.ms ?? ''}ms</span>`).join('')}</div>
    ${(r.decisions || []).length ? `<div class="nb-muted">${r.decisions.map(esc).join(' · ')}</div>` : ''}
    ${crit && crit.issues && crit.issues.length ? `<details><summary>ปัญหาที่ Critique พบ (${crit.issues.length})</summary><ul>${crit.issues.map((i) => `<li><b>${esc(i.criterion)}</b>: ${esc(i.problem)} → ${esc(i.fix)}</li>`).join('')}</ul></details>` : ''}
    ${(qa && qa.qa || []).length ? `<details><summary>QA checks</summary><ul>${qa.qa.map((c) => `<li>${c.pass ? '✅' : '❌'} ${esc(c.id)} <span class="nb-muted">${esc(c.detail)}</span></li>`).join('')}</ul></details>` : ''}
  </article>`;
}

const CSS = `.nb-wrap{font:14px/1.5 system-ui,sans-serif;max-width:720px;margin:0 auto;padding:8px}
.nb-card{border:1px solid #8884;border-radius:12px;padding:12px;margin:10px 0}
.nb-card header{display:flex;justify-content:space-between;gap:8px}
.nb-muted{opacity:.7;font-size:12px}.nb-tag{font-size:11px;padding:2px 8px;border-radius:99px;border:1px solid #8886}
.nb-ok{color:#1a7f37}.nb-fallback{color:#b35900}.nb-err{color:#c62828;font-size:12px}
.nb-row{display:grid;grid-template-columns:140px 1fr 24px;gap:6px;align-items:center;font-size:12px}
.nb-bar{height:6px;border-radius:3px;background:#8883;overflow:hidden}.nb-bar i{display:block;height:100%;background:#2a6df4}
.nb-chip{display:inline-block;font-size:11px;padding:2px 8px;margin:2px;border-radius:99px;background:#8882}.nb-chip.bad{background:#c6282833}
.nb-ab{margin:6px 0;font-weight:600}h4{margin:10px 0 4px;font-size:13px}code{font-size:11px}`;

export async function mountBrainAdminPanel(el, { baseUrl = '/api/admin/brain', fetchImpl = fetch } = {}) {
  el.innerHTML = `<style>${CSS}</style><div class="nb-wrap">กำลังโหลด…</div>`;
  const wrap = el.querySelector('.nb-wrap');
  try {
    const [s, r] = await Promise.all([
      fetchImpl(`${baseUrl}/stats`, { credentials: 'include' }), fetchImpl(`${baseUrl}/reports?limit=20`, { credentials: 'include' }),
    ]);
    if (s.status === 403 || r.status === 403) { wrap.textContent = 'ไม่มีสิทธิ์ (Admin เท่านั้น)'; return; }
    const stats = (await s.json()).stats, reports = (await r.json()).reports;
    const c = stats.counts;
    wrap.innerHTML = `<h3>NOAR Brain V3</h3>
      <div class="nb-muted">Scenarios ${c.v3_scenarios.toLocaleString()} · V2 ${c.v2_entries} · การ์ดกำกับ ${c.craft_cards} · Expansion ${c.expansion_entries} · หมวดหลัก ${c.core_sections} · Bank ${Object.values(c.bank_rows).reduce((a, b) => a + b, 0).toLocaleString()}</div>
      ${reports.length ? reports.map(reportCard).join('') : '<p class="nb-muted">ยังไม่มีรายงาน</p>'}`;
  } catch (e) { wrap.textContent = 'โหลดไม่สำเร็จ: ' + e.message; }
}
