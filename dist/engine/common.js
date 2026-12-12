'use strict';
// ของใช้ร่วมของฉาก (ยกมาจากคลิปที่ทำจริง)
function cam(c, fx, fy, z, sx = 540, sy = 960) { c.translate(sx, sy); c.scale(z, z); c.translate(-fx, -fy); }
const BASE = 1215, BS = 1.28;
const HEAD = BASE - 548 * BS;
function templeRoom(c, t, floorTo = 2250, pose = 'mara') {
  c.fillStyle = vgrad(c, -300, 1250, ['#4a100f', '#8e2c22', '#e9cfa8', '#c99f78']); c.fillRect(-300, -600, W + 600, 1860);
  c.fillStyle = vgrad(c, -400, 130, ['#3d0d0c', '#7c2420']); c.fillRect(-300, -600, W + 600, 730);
  for (let i = 0; i < 22; i++) { const x = -270 + i * 78; P(c, poly([[x, 130], [x + 39, 192], [x + 78, 130]]), vgrad(c, 130, 192, ['#f6c548', '#a8730f']), { sa: 0.2 }); }
  P(c, box(-300, 108, W + 600, 28, 4), vgrad(c, 108, 136, ['#ffe27a', '#b07a12']));
  [-40, 970].forEach((x) => { P(c, box(x, 130, 150, 1150, 10), lgrad(c, x, 0, x + 150, 0, ['#c0463a', '#8e2a24', '#4c100f'])); [240, 1110].forEach((y) => P(c, box(x - 16, y, 182, 56, 10), vgrad(c, y, y + 56, ['#ffe27a', '#9a6a10']))); });
  // เรือนแก้วหลายชั้น
  const arch = (r) => (c) => { c.moveTo(540 - r, 1190); c.lineTo(540 - r, 620); c.bezierCurveTo(540 - r, 330, 540 - r * 0.36, 260, 540, 150 - (r - 430) * 1.2); c.bezierCurveTo(540 + r * 0.36, 260, 540 + r, 330, 540 + r, 620); c.lineTo(540 + r, 1190); c.closePath(); };
  for (let i = 0; i <= 26; i++) { const a = Math.PI + (i / 26) * Math.PI, x = 540 + Math.cos(a) * 468, y = 620 + Math.sin(a) * 440 * (1 + 0.24 * Math.pow(Math.max(0, -Math.sin(a)), 6)); P(c, poly([[x - 22, y + 18], [x + Math.cos(a) * 58, y + Math.sin(a) * 74], [x + 22, y + 18]]), rgrad(c, x, y, 2, 70, ['#fff0a0', '#e0a21c', '#8c5a08']), { sa: 0.2 }); }
  P(c, arch(470), gold(c, 100, 1190), { sa: 0.3, sy: 14 });
  P(c, arch(436), '#5a1210', { sa: 0.25 });
  P(c, arch(414), vgrad(c, 160, 1190, ['#c9902a', '#8c5a10']), { sa: 0.2 });
  P(c, arch(396), rgrad(c, 540, 560, 60, 760, ['#e9814a', '#a8382a', '#5a1212', '#340a0c']), { sa: 0.3 });
  c.save(); c.beginPath(); arch(396)(c); c.clip(); const R = rng(44); for (let i = 0; i < 90; i++) sparkle(c, 140 + R() * 800, 180 + R() * 900, 5 + R() * 9, 0.18 + 0.25 * Math.abs(Math.sin(t * (0.4 + R()) + i)), '#ffd870'); c.restore();
  chatra(c, 84, 1255, 1.12, '#f0e0bc'); chatra(c, 996, 1255, 1.12, '#e8ac28');
  c.fillStyle = vgrad(c, 1255, 1920, ['#9a4a38', '#3a1612']); c.fillRect(-300, 1255, W + 600, floorTo - 1255);
  c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = vgrad(c, 1255, 1560, ['rgba(255,180,90,.34)', 'rgba(255,180,90,0)']); c.beginPath(); c.moveTo(300, 1255); c.lineTo(780, 1255); c.lineTo(960, Math.min(1700, floorTo)); c.lineTo(120, Math.min(1700, floorTo)); c.fill(); c.restore();
  for (let i = 0; i < 6 && 1330 + i * i * 22 + i * 40 < floorTo; i++) line(c, [[-300, 1330 + i * i * 22 + i * 40], [1400, 1330 + i * i * 22 + i * 40]], 'rgba(255,210,170,.1)', 4);
  buddha(c, 540, BASE, BS, { t, base: false, pose });
  // ฐานชุกชี
  P(c, box(90, BASE - 16, 900, 52, 16), vgrad(c, BASE - 16, BASE + 36, ['#fff0a0', '#e8a81e', '#8c5a08']), { sa: 0.3, sy: 14 });
  P(c, box(130, BASE + 36, 820, 74, 12), vgrad(c, BASE + 36, BASE + 110, ['#b0382c', '#58110f']));
  for (let i = 0; i < 11; i++) { const x = 158 + i * 70; P(c, (c) => { c.moveTo(x, BASE + 46); c.quadraticCurveTo(x + 6, BASE + 84, x + 32, BASE + 102); c.quadraticCurveTo(x + 58, BASE + 84, x + 64, BASE + 46); c.closePath(); }, vgrad(c, BASE + 46, BASE + 102, ['#ffe27a', '#a8720e']), { sa: 0.18 }); }
  candle(c, 150, BASE - 4, t, 1, 1.15); candle(c, 930, BASE - 4, t, 4, 1.15); flowers(c, 292, BASE + 6, 1.1); flowers(c, 788, BASE + 6, 1.1);
  glow(c, 540, 1180, 520, 'rgba(255,170,60,.22)');
  twinkle(c, t, 19, 14, 120, 200, 840, 800, 24);
}
function clipWater(c, y, t) {
  c.beginPath(); c.moveTo(-400, -600); c.lineTo(1500, -600); c.lineTo(1500, y);
  for (let x = 1500; x >= -400; x -= 40) c.lineTo(x, y + Math.sin(x * 0.045 + t * 3) * 6);
  c.closePath(); c.clip();
}
function above(c, y, t, fn) { c.save(); clipWater(c, y, t); fn(); c.restore(); }
function glowFigure(c, x, y, s, t, pose = 'samadhi', alpha = 1, cut = null) {
  c.save(); c.globalAlpha *= alpha; glow(c, x, y - 360 * s, 620 * s, 'rgba(255,196,76,.55)');
  c.save(); c.translate(x, y - 548 * s); c.rotate(t * 0.12); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 24; i++) { c.rotate(TAU / 24); const len = (i % 2 ? 520 : 400) * s; c.fillStyle = rgrad(c, 0, 0, 140 * s, len, ['rgba(255,214,120,.2)', 'rgba(255,214,120,0)']); c.beginPath(); c.moveTo(0, 0); c.lineTo(-30 * s, -len); c.lineTo(30 * s, -len); c.fill(); } c.restore();
  c.save(); if (cut !== null) clipWater(c, cut, t); buddha(c, x, y, s, { pose, t, halo: false, base: false, shine: false }); c.restore();
  twinkle(c, t, Math.round(x), 7, x - 280 * s, y - 880 * s, 560 * s, 720 * s, 22); c.restore();
}
function waterFront(c, y, x0, x1, mood, t, alpha = 0.94) {
  const mx = (x0 + x1) / 2, half = (x1 - x0) / 2, dim = mood === 'night' ? 0.62 : 1, R = rng(Math.round(mx) + 3);
  for (let i = 0; i < 9; i++) {
    const yy = y + 18 + i * 19 + i * i, span = half * (0.8 - i * 0.055);
    for (let j = 0; j < 4; j++) {
      const w = span * (0.1 + R() * 0.34), x = mx + (R() - 0.5) * 1.8 * span + Math.sin(t * 2.2 + i * 1.3 + j * 2) * 20, a = Math.max(0, 0.62 - i * 0.062) * alpha * dim * (0.6 + 0.4 * Math.sin(t * 3 + i + j * 1.7));
      line(c, [[x - w / 2, yy], [x, yy - 5], [x + w / 2, yy]], `rgba(255,${196 + j * 14},${80 + j * 30},${Math.max(0.05, a)})`, Math.max(3, 10 - i * 0.8));
    }
  }
  line(c, [[mx - half * 0.72, y + 3], [mx, y + 12], [mx + half * 0.72, y + 3]], `rgba(255,246,222,${0.75 * alpha * dim})`, 6);
  for (let i = 0; i < 4; i++) { const k = (t * 0.5 + i / 4) % 1, rw = half * (0.6 + k * 0.75); c.beginPath(); c.ellipse(mx, y + 14 + i * 5, rw, 16 + k * 34, 0, 0.03 * Math.PI, 0.97 * Math.PI); c.strokeStyle = `rgba(255,243,214,${0.45 * (1 - k) * alpha * dim})`; c.lineWidth = 5; c.stroke(); }
}
function splash(c, x, y, k, spread = 260, seed = 2) {
  if (k <= 0 || k >= 1) return;
  const R = rng(seed);
  for (let i = 0; i < 44; i++) { const vx = (R() - 0.5) * 2 * spread, vy = 200 + R() * 360; const px = x + vx * k, py = y - vy * k + 520 * k * k, r = 8 + R() * 13; c.globalAlpha = 1 - k; P(c, ell(px, py, r, r * 1.35, vx / 600), rgrad(c, px - r * 0.3, py - r * 0.5, 1, r * 1.5, ['#ffffff', '#d4f2f4', '#7fc0cc']), { shadow: false }); }
  c.globalAlpha = 1;
}
function bubbles(c, x, y, t, k, seed = 9) {
  const R = rng(seed);
  for (let i = 0; i < 20; i++) { const ph = (t * (0.5 + R() * 0.6) + R()) % 1, px = x + (R() - 0.5) * 340, py = y + 60 - ph * 200, r = 8 + R() * 18; c.beginPath(); c.arc(px, py, r, 0, TAU); c.strokeStyle = `rgba(240,255,250,${k * (1 - ph)})`; c.lineWidth = 5; c.stroke(); c.beginPath(); c.arc(px - r * 0.3, py - r * 0.3, r * 0.25, 0, TAU); c.fillStyle = `rgba(255,255,255,${k * (1 - ph)})`; c.fill(); }
}
function crew(c, list, t, extra) { list.forEach((o, i) => villager(c, { ...LOOKS[o.l % LOOKS.length], t, seed: i * 1.7 + o.l, ...o, ...(extra ? extra(o, i) : {}) })); }
function temple(c, x, y, s, dim = false) {
  const wall = dim ? '#8d7a72' : '#f6e6c6', roof = dim ? '#54282a' : '#b23c2a', trim = dim ? '#8a6a2a' : '#f0b92e';
  P(c, box(x - 286 * s, y - 38 * s, 572 * s, 40 * s, 6), vgrad(c, y - 38 * s, y, ['#caa478', '#8a6844'])); P(c, box(x - 232 * s, y - 262 * s, 464 * s, 228 * s, 4), vgrad(c, y - 262 * s, y - 30 * s, [shade(wall, -0.28), wall, shade(wall, -0.08)]));
  [-232, -114, -4, 106, 216].forEach((dx) => P(c, box(x + (dx - 8) * s, y - 258 * s, 20 * s, 222 * s, 4), lgrad(c, x + (dx - 8) * s, 0, x + (dx + 12) * s, 0, [shade(wall, 0.4), shade(wall, -0.22)]), { sa: 0.16 }));
  [-170, -60, 50, 160].forEach((dx) => { P(c, box(x + (dx - 30) * s, y - 196 * s, 60 * s, 160 * s, 22 * s), trim); P(c, box(x + (dx - 21) * s, y - 184 * s, 42 * s, 148 * s, 16 * s), vgrad(c, y - 184 * s, y - 36 * s, ['#4c1210', '#8e2c22']), { shadow: false }); line(c, [[x + dx * s, y - 180 * s], [x + dx * s, y - 40 * s]], 'rgba(255,210,140,.3)', 3 * s); });
  [[0, 312, 250, 408], [-1, 244, 334, 492]].forEach(([i, w, y0, y1]) => {
    const tri = poly([[x - w * s, y - y0 * s], [x, y - y1 * s], [x + w * s, y - y0 * s]]);
    P(c, tri, vgrad(c, y - y1 * s, y - y0 * s, i ? [shade('#c8502e', dim ? -0.5 : 0.1), shade('#c8502e', dim ? -0.55 : -0.2)] : [shade(roof, 0.15), shade(roof, -0.3)]), { sa: 0.28 });
    c.save(); c.beginPath(); tri(c); c.clip(); for (let r = 0; r < 9; r++) line(c, [[x - w * s, y - (y0 + r * 19) * s], [x + w * s, y - (y0 + r * 19) * s]], 'rgba(40,6,2,.25)', 3 * s); c.restore();
    line(c, [[x - w * s, y - y0 * s], [x, y - y1 * s], [x + w * s, y - y0 * s]], shade(trim, -0.35), 18 * s); line(c, [[x - w * s, y - (y0 + 4) * s], [x, y - (y1 + 4) * s], [x + w * s, y - (y0 + 4) * s]], trim, 10 * s);
    [-1, 1].forEach((m) => P(c, (c) => { c.moveTo(x + m * w * s, y - y0 * s); c.quadraticCurveTo(x + m * (w + 56) * s, y - (y0 + 2) * s, x + m * (w + 48) * s, y - (y0 + 62) * s); c.quadraticCurveTo(x + m * (w + 26) * s, y - (y0 + 16) * s, x + m * (w - 12) * s, y - (y0 + 16) * s); }, trim));
    P(c, (c) => { c.moveTo(x - 13 * s, y - (y1 - 6) * s); c.quadraticCurveTo(x - 6 * s, y - (y1 + 64) * s, x + 40 * s, y - (y1 + 102) * s); c.quadraticCurveTo(x + 15 * s, y - (y1 + 42) * s, x + 15 * s, y - (y1 - 4) * s); }, trim);
  });
}
function ropePile(c, x, y, s, broken = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(25,10,4,.3)'; c.beginPath(); c.ellipse(10, 16, 160, 42, 0, 0, TAU); c.fill();
  for (let i = 0; i < 5; i++) { const draw = (color, w, dy) => { c.beginPath(); c.ellipse(Math.sin(i * 2.3) * 22, -i * 18 + dy, 138 - i * 14, 40 - i * 3, Math.sin(i) * 0.12, 0, TAU); c.strokeStyle = color; c.lineWidth = w; c.stroke(); }; draw('rgba(30,12,6,.28)', 30, 9); draw('#6e4a22', 27, 0); draw(i % 2 ? '#c69a5a' : '#b88a4a', 20, -3); c.save(); c.setLineDash([5, 20]); draw('#7c5528', 19, -2); c.setLineDash([]); draw('rgba(255,232,180,.6)', 4, -8); c.restore(); }
  if (broken) [[-155, -10, -300, 34], [115, -40, 285, -6], [20, -88, 130, -170]].forEach(([a, b, d, e]) => { rope(c, [a, b], [d, e], 34, 18); for (let k = -3; k <= 3; k++) line(c, [[d, e], [d + (d > a ? 40 : -40), e + k * 10]], k % 2 ? '#e0bc7e' : '#b88a4a', 5); });
  c.restore();
}
function paperTag(c, x, y, text, size = 46, k = 1) {
  if (k <= 0) return;
  c.save(); c.translate(x, y); c.scale(back(k), back(k)); c.font = `700 ${size}px Prompt, Kanit`; const w = c.measureText(text).width + 48;
  P(c, box(-w / 2, -size * 0.82, w, size * 1.64, 14), vgrad(c, -size, size, ['#fffaf0', '#f2dfb8']), { sa: 0.28 }); c.fillStyle = '#4a2a16'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 3); c.restore();
}
function medallion(c, x, y, pose, name, k, t) {
  if (k <= 0) return;
  c.save(); c.translate(x, y); c.scale(back(k) * 1.22, back(k) * 1.22);
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; P(c, ell(Math.cos(a) * 174, Math.sin(a) * 174, 16, 16), '#e8a81e', { sa: 0.15 }); }
  P(c, ell(0, 0, 176, 176), gold(c, -176, 176), { sa: 0.35, sy: 14 }); P(c, ell(0, 0, 154, 154), rgrad(c, -30, -50, 10, 210, ['#d0603c', '#8e2620', '#3d0c0c']), { shadow: false });
  c.save(); c.beginPath(); c.arc(0, 0, 150, 0, TAU); c.clip(); glow(c, 0, -30, 160, 'rgba(255,190,80,.5)'); buddha(c, 0, pose === 'bowl' ? 215 : 150, pose === 'bowl' ? 0.38 : 0.37, { pose, t, base: false, halo: false, shine: false }); c.restore();
  twinkle(c, t, Math.round(x), 4, -120, -140, 240, 200, 18);
  c.restore(); paperTag(c, x, y + 240, name, 46, k);
}
function darken(c, a, color = '#101a36') { if (a <= 0) return; c.save(); c.globalAlpha *= a; c.fillStyle = color; c.fillRect(-400, -700, 1900, 3100); c.restore(); }
function rain(c, t, a) {
  if (a <= 0) return;
  const R = rng(97);
  c.save(); c.globalAlpha *= a;
  for (let i = 0; i < 170; i++) { const x = ((R() * 1500 - t * 520) % 1500 + 1500) % 1500 - 200, y = (R() * 2100 + t * (1500 + R() * 700)) % 2100 - 100; line(c, [[x, y], [x - 20, y + 62]], `rgba(205,228,255,${0.3 + R() * 0.35})`, 2 + R() * 2.5); }
  c.restore();
}
function bolt(c, x, y, k, seed = 4) {
  if (k <= 0 || k >= 1) return;
  const R = rng(seed), pts = [[x, -100]];
  for (let i = 1; i <= 8; i++) pts.push([x + (R() - 0.5) * 150, -100 + (y + 100) * i / 8]);
  c.save(); c.globalAlpha = 1 - k; c.shadowColor = '#bcd8ff'; c.shadowBlur = 60; line(c, pts, '#e8f4ff', 15); line(c, pts, '#ffffff', 6); c.restore();
  c.save(); c.globalAlpha = 0.28 * Math.max(0, 1 - k * 3); c.fillStyle = '#eaf4ff'; c.fillRect(-400, -700, 1900, 3100); c.restore();
}
function paperBack(c, t, seed = 61, trees = true) {
  c.fillStyle = vgrad(c, -200, 1900, ['#cfa66e', '#f4e2ba', '#e8cb98', '#a87a4a']); c.fillRect(-300, -600, W + 600, 2900);
  const R = rng(seed); for (let i = 0; i < 160; i++) { c.beginPath(); ell(R() * W, R() * H, 10 + R() * 70, 8 + R() * 36, R() * 3)(c); c.fillStyle = R() > 0.5 ? 'rgba(130,85,40,.09)' : 'rgba(255,245,215,.1)'; c.fill(); }
  if (trees) for (let i = 0; i < 52; i++) { const x = -40 + R() * 1160, y = 190 + R() * 1060, r = 20 + R() * 34; if (Math.abs(x - 560) < 330 && y > 330) continue; P(c, (c) => { c.moveTo(x - r, y); c.quadraticCurveTo(x - r * 0.2, y - r * 1.5, x, y - r * 1.3); c.quadraticCurveTo(x + r * 0.4, y - r * 1.2, x + r, y); c.closePath(); }, i % 3 ? '#8f9e56' : '#a89a60', { sa: 0.18 }); }
}
function burst(c, x, y, text, k, size = 108) {
  if (k <= 0) return;
  c.save(); c.translate(x, y); c.scale(back(k), back(k)); c.rotate(-0.12);
  P(c, (c) => { for (let i = 0; i < 22; i++) { const a = i * Math.PI / 11, d = i % 2 ? 128 : 220; c.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.68); } c.closePath(); }, rgrad(c, 0, 0, 20, 215, ['#ffffff', '#fff0a8', '#ffb438']), { sa: 0.3, sy: 14 });
  c.font = `800 ${size}px Prompt, Kanit`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 14; c.strokeStyle = '#fff6da'; c.strokeText(text, 0, 8); c.fillStyle = '#b22a18'; c.fillText(text, 0, 8); c.restore();
}
function dirtGround(c, y, mood, t, seed = 18) {
  const col = mood === 'night' ? ['#47485a', '#2c2a3c', '#121120'] : mood === 'evening' ? ['#8c643a', '#5a3a24', '#2a1812'] : ['#d0ae70', '#9a7840', '#4e3a1e'];
  P(c, (c) => { c.moveTo(-300, y - 20); c.quadraticCurveTo(300, y + 26, 560, y + 8); c.quadraticCurveTo(880, y - 24, 1400, y - 6); c.lineTo(1400, H + 300); c.lineTo(-300, H + 300); }, vgrad(c, y - 30, y + 640, col), { sy: -10, sa: 0.3 });
  groundDetail(c, -150, y + 60, 1400, 560, mood, t, seed, 60);
}
