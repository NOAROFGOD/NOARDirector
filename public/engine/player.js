'use strict';
// ตัวเล่น: ภาพ SVG ที่ AI วาด + คำบรรยาย ไม่มีคลังภาพหรือเอฟเฟกต์
(() => {
  const cv = document.getElementById('cv'), c = cv.getContext('2d');
  let story = null, shots = [], images = {}, total = 0;
  // ตัดบรรทัดไทย: ให้คะแนนจุดตัด (ช่องว่าง/วรรคตอน ดีที่สุด < หน้าคำเชื่อม < ขอบคำทั่วไป) ห้ามตัดก่อนสระ/วรรณยุกต์ หลังสระหน้า กลางชื่อตัวละคร และกลางเครื่องหมายคำพูด
  // ต้องตรงกับ shared/thai-break.ts (thaiWrap) — Intl.Segmenter แตก "สวยหรู" เป็น สวย|หรู และ "นายกล่อง" เป็น นายก|ล่อง
  const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  const FUNC = new Set(['ที่', 'ว่า', 'แต่', 'และ', 'แล้ว', 'ก็', 'จน', 'ซึ่ง', 'เพราะ', 'ถ้า', 'เมื่อ', 'ใน', 'กับ', 'ของ', 'จาก', 'เหมือน', 'เป็น', 'ให้', 'โดย', 'หรือ', 'ไป', 'มา', 'อยู่', 'กำลัง', 'จะ', 'ได้', 'ไม่', 'ยัง', 'ทั้ง', 'ทุก', 'ก่อน', 'หลัง', 'ตอน', 'จนกว่า', 'ทั้งที่', 'แม้']);
  const vis = (t) => t.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length;
  function breakPen(prev, next, inQuote, inName) {
    if (inName) return 99;
    if (/^[\u0E30\u0E32\u0E33\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0E2F\u0E46]/.test(next) || /[\u0E40-\u0E44]$/.test(prev)) return 99;
    let p = 5;
    if (/\s$/.test(prev) || /^\s/.test(next) || /["”’)\]」,.!?…]$/.test(prev.trim()) || /^["“‘(\[「]/.test(next)) p = 0;
    else if (FUNC.has(next)) p = 1;
    else if (vis(prev) <= 2 || vis(next) <= 2) p += 3;
    return inQuote && p > 0 ? p + 4 : p;
  }
  function thaiWrap(text, maxW, protect) {
    const tok = seg ? Array.from(seg.segment(text.replace(/\s+/g, ' ').trim()), (x) => x.segment) : text.split(/(\s+)/).filter(Boolean);
    const m = tok.length;
    if (!m) return [];
    const full = tok.join(''), starts = []; let at = 0;
    tok.forEach((t) => { starts.push(at); at += t.length; });
    const spans = [];
    (protect || []).filter((n) => n && n.length > 1).forEach((n) => { for (let i = full.indexOf(n); i >= 0; i = full.indexOf(n, i + n.length)) spans.push([i, i + n.length]); });
    const pen = (b) => {
      if (b <= 0 || b >= m) return 0;
      const pos = starts[b];
      return breakPen(tok[b - 1], tok[b], (full.slice(0, pos).match(/["“”]/g) || []).length % 2 === 1, spans.some(([x, y]) => pos > x && pos < y));
    };
    const piece = (i, j) => tok.slice(i, j).join('').trim();
    const w = (t) => c.measureText(t).width;
    const best = Array(m + 1).fill(1e9), from = Array(m + 1).fill(0);
    best[0] = 0;
    for (let j = 1; j <= m; j++) for (let i = j - 1; i >= 0; i--) {
      const t = piece(i, j);
      if (!t) continue;
      const width = w(t);
      if (width > maxW && j - i > 1) break;
      if (best[i] >= 1e9) continue;
      const last = j === m, cut = last ? 0 : pen(j);
      if (cut >= 99) continue;
      const fill = Math.max(0, 1 - width / maxW), cost = best[i] + 3 + cut + (last ? fill * fill : fill * fill * 8);
      if (cost < best[j]) { best[j] = cost; from[j] = i; }
    }
    if (best[m] >= 1e9) { // ไม่มีทางตัดสวย: ตัดตามความกว้างตรงๆ
      const out = []; let line = '';
      tok.forEach((t) => { if (line && w(line + t) > maxW) { out.push(line.trim()); line = t.trimStart(); } else line += t; });
      if (line.trim()) out.push(line.trim());
      return out;
    }
    const out = [];
    for (let j = m; j > 0; j = from[j]) out.unshift(piece(from[j], j));
    return out.filter(Boolean);
  }
  // แบ่งเป็นหน้า หน้าละไม่เกิน 2 บรรทัด
  function pages(text) {
    c.font = '800 64px Kanit, Prompt, sans-serif';
    const lines = thaiWrap(text, 900, story && story.names);
    const out = [];
    for (let i = 0; i < lines.length; i += 2) out.push(lines.slice(i, i + 2));
    return out;
  }
  // แถบมืดไล่ระดับใต้คำบรรยาย: อ่านง่ายบนทุกพื้นหลัง และไม่ต้องให้ภาพล่างสุดสว่างแข่งกับตัวหนังสือ
  function scrim() {
    const g = c.createLinearGradient(0, 1240, 0, 1920);
    g.addColorStop(0, 'rgba(8,6,18,0)'); g.addColorStop(0.45, 'rgba(8,6,18,.55)'); g.addColorStop(1, 'rgba(8,6,18,.82)');
    c.fillStyle = g; c.fillRect(0, 1240, 1080, 680);
  }
  function caption(lines, style, hl) {
    scrim();
    c.font = '800 64px Kanit, Prompt, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 8; c.strokeStyle = '#2a140c'; c.fillStyle = '#fff';
    lines.forEach((l, i) => {
      const y = 1536 + (i - (lines.length - 1) / 2) * 92;
      const line = l.trim(), at = hl ? line.indexOf(hl) : -1, full = c.measureText(line).width;
      if (at >= 0 && full <= 960) {
        const x = 540 - full / 2, pre = c.measureText(line.slice(0, at)).width, hw = c.measureText(hl).width;
        c.textAlign = 'left'; c.fillStyle = '#fff'; c.strokeText(line, x, y); c.fillText(line, x, y);
        if (style === 'red_pill') { c.fillStyle = '#d32f36'; c.fillRect(x + pre - 12, y - 45, hw + 24, 90); }
        c.fillStyle = style === 'red_pill' ? '#fff' : '#ffd84a'; c.fillText(hl, x + pre, y);
        c.textAlign = 'center';
        return;
      }
      if (hl) style = '';
      if (style === 'red_pill') {
        const w = Math.min(960, c.measureText(l.trim()).width) + 48;
        c.fillStyle = '#d32f36'; c.fillRect(540 - w / 2, y - 45, w, 90);
      }
      c.fillStyle = style === 'yellow_text' ? '#ffd84a' : '#fff';
      c.strokeText(l.trim(), 540, y, 960); c.fillText(l.trim(), 540, y, 960);
    });
  }
  // ทรานซิชันเข้าช็อต (vector.shots[i].trans): fade ซ้อนจาง, wipe ปัดจากซ้าย, dip ดับแล้วสว่าง; ไม่ระบุ = ตัดตรง
  // คำนวณจากเวลาอย่างเดียว: วาดช็อตก่อนหน้า ณ ท้ายช็อตเป็นฉากหลังของช่วงเปลี่ยน
  const TD = { fade: 0.3, wipe: 0.34, dip: 0.4 };
  function drawVector(i, t, v) {
    const j = Math.min(i, v.shots.length - 1), vs = v.shots[j], s = shots[i], dur = s.end - s.start, age = t - s.start;
    const td = i > 0 && j > 0 ? TD[vs.trans] || 0 : 0;
    const before = j > 0 ? v.shots[j - 1] : null;
    const stay = before && before.bg === vs.bg ? before.actors : null;
    if (!td || age >= td) return VectorPlayer.draw(c, images, vs, age, dur, 1080, 1920, { stay });
    const pv = v.shots[j - 1], pd = shots[i - 1].end - shots[i - 1].start, p = age / td;
    if (vs.trans === 'fade') {
      VectorPlayer.draw(c, images, pv, pd, pd);
      VectorPlayer.draw(c, images, vs, age, dur, 1080, 1920, { alpha: p, clear: false });
    } else if (vs.trans === 'wipe') {
      VectorPlayer.draw(c, images, pv, pd, pd);
      c.save(); c.beginPath(); c.rect(0, 0, 1080 * p, 1920); c.clip();
      VectorPlayer.draw(c, images, vs, age, dur, 1080, 1920, { clear: false });
      c.restore();
    } else {
      p < 0.5 ? VectorPlayer.draw(c, images, pv, pd, pd) : VectorPlayer.draw(c, images, vs, age, dur);
      c.save(); c.fillStyle = '#000'; c.globalAlpha = p < 0.5 ? p * 2 : (1 - p) * 2; c.fillRect(0, 0, 1080, 1920); c.restore();
    }
  }
  function draw(t) {
    t = Math.max(0, Math.min(t, total - 0.001));
    let i = 0; while (i + 1 < shots.length && t >= shots[i + 1].start) i++;
    const s = shots[i], dur = s.end - s.start, v = story.vector;
    c.globalAlpha = 1; c.fillStyle = '#1b2233'; c.fillRect(0, 0, 1080, 1920);
    if (v && v.shots.length) drawVector(i, t, v);
    const parts = s.say.split('|').map((x) => x.trim()).filter(Boolean).flatMap(pages);
    if (parts.length) caption(parts[Math.min(parts.length - 1, Math.floor((t - s.start) / dur * parts.length))], v && v.shots[i] && v.shots[i].sub, v && v.shots[i] && v.shots[i].hl);
    if (story.brand) { c.font = '700 34px Prompt, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(story.brand, 540, 92); }
  }
  window.OP = {
    async load(next, timing) {
      images = await VectorPlayer.load(next.vector ? next.vector.art : {});
      story = next; total = timing.total;
      const starts = timing.shots.map((x) => Math.max(0, x.t0 - 0.14));
      story.names = next.names || [];
      shots = next.shots.map((s, i) => ({ say: s.say, start: starts[i], end: starts[i + 1] ?? total }));
      return { errors: [], warnings: [], duration: total, shots: shots.length };
    },
    draw,
    duration: () => total,
  };
  window.ready = (async () => {
    for (const [file, family, weight] of [['Prompt-Thai-700.woff2', 'Prompt', '700'], ['Kanit-ExtraBold.ttf', 'Kanit', '800']]) {
      const f = new FontFace(family, `url(fonts/${file})`, { weight }); document.fonts.add(await f.load());
    }
    return true;
  })();
})();
