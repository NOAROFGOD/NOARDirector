'use strict';
// สร้างภาพแค็ตตาล็อกและข้อมูลรายชื่อ ใช้โดย scripts/catalog.py
window.CATALOG = {
  data: () => ({
    models: Object.values(MODELS).map((m) => ({ id: m.id, cat: m.cat, th: m.th, kind: m.kind || 'thing', slot: m.slot, solemn: !!m.solemn })),
    bgs: Object.values(BGS).map((b) => ({ id: b.id, cat: b.cat, th: b.th })),
    fx: Object.values(FX).map((f) => ({ id: f.id, th: f.th })),
    huds: Object.values(HUDS).map((h) => ({ id: h.id, th: h.th })), trans: Object.values(TRANS).map((x) => ({ id: x.id, th: x.th })),
    moods: Object.keys(MOODS), poses: POSES, holds: Object.keys(HELD), slots: Object.keys(SLOTS),
    views: VIEWS, cams: CAMS, itemFx: ITEM_FX, enter: ENTER, sounds: SOUNDS, shotKeys: SHOT_KEYS, itemKeys: ITEM_KEYS,
  }),
  // entries = [{kind:'model'|'bg'|'pose'|'mood'|'hold', id}]  คืนภาพตารางเป็น dataURL
  sheet(entries, cols = 5) {
    const cw = 360, ch = entries[0].kind === 'bg' ? 640 : 420, rows = Math.ceil(entries.length / cols);
    const out = canvas(cols * cw, rows * ch), g = out.getContext('2d');
    g.fillStyle = '#22262e'; g.fillRect(0, 0, out.width, out.height);
    const tmp = canvas(W, H), tg = tmp.getContext('2d');
    entries.forEach((e, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      g.save(); g.beginPath(); g.rect(x + 4, y + 4, cw - 8, ch - 8); g.clip();
      if (e.kind === 'bg') {
        tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1; tg.clearRect(0, 0, W, H); tg.save(); BGS[e.id].draw(tg, 2.2); tg.restore();
        g.drawImage(tmp, x, y, cw, ch);
      } else {
        g.fillStyle = vgrad(g, y, y + ch, ['#d8ccb0', '#a89878']); g.fillRect(x, y, cw, ch);
        const m = MODELS[e.kind === 'model' ? e.id : e.model || 'man'];
        const opts = { face: 1, seed: 3, age: 9, mood: e.kind === 'mood' ? e.id : undefined, pose: e.kind === 'pose' ? e.id : undefined, hold: e.kind === 'hold' ? e.id : undefined, text: ['sign'].includes(e.id) ? 'ป้ายไม้' : undefined };
        const b = boxOf(m, { pose: opts.pose, text: opts.text }), bw = b[2] - b[0], bh = b[3] - b[1];
        const extra = e.kind === 'pose' || e.kind === 'hold' ? 1.34 : 1;
        const s = Math.min((cw - 36) / (bw * extra), (ch - 96) / (bh * extra));
        g.translate(x + cw / 2 - (b[0] + b[2]) / 2 * s, y + ch - 76 - b[3] * s); g.scale(s, s); g.globalAlpha = m.alpha ?? 1; m.draw(g, 1.1, opts);
      }
      g.restore();
      g.fillStyle = 'rgba(14,10,8,.82)'; g.fillRect(x + 4, y + ch - 58, cw - 8, 54);
      g.fillStyle = '#ffe27a'; fitFont(g, e.id, 34, cw - 20); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e.id, x + cw / 2, y + ch - 31);
    });
    return out.toDataURL('image/jpeg', 0.84);
  },
};
