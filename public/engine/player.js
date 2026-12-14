'use strict';
// ตัวเล่น: ภาพ SVG ที่ AI วาด + คำบรรยาย ไม่มีคลังภาพหรือเอฟเฟกต์
(() => {
  const cv = document.getElementById('cv'), c = cv.getContext('2d');
  let story = null, shots = [], images = {}, total = 0;
  // ตัดคำไทยด้วย Intl.Segmenter แล้วแบ่งเป็นหน้า หน้าละไม่เกิน 2 บรรทัด
  const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  function pages(text) {
    c.font = '800 64px Kanit, Prompt, sans-serif';
    const words = seg ? Array.from(seg.segment(text), (x) => x.segment) : text.split(/(\s+)/);
    const lines = [''];
    for (const w of words) {
      const last = lines[lines.length - 1];
      if (last.trim() && c.measureText(last + w).width > 920) lines.push(w.trimStart());
      else lines[lines.length - 1] = last + w;
    }
    const out = [];
    for (let i = 0; i < lines.length; i += 2) out.push(lines.slice(i, i + 2));
    return out;
  }
  function caption(lines, style, hl) {
    c.font = '800 64px Kanit, Prompt, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 8; c.strokeStyle = '#2a140c'; c.fillStyle = '#fff';
    lines.forEach((l, i) => {
      const y = 1500 + (i - (lines.length - 1) / 2) * 92;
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
