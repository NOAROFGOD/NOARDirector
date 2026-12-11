'use strict';
// เจดีย์ ไก่ ควัน ควาย ของเล่น รถเข็น ลานวัด
const C4 = (() => {
// ----- จากคลิป 4 -----
function chedi(c, x, y, s, o = {}) {
  const { dim = 0, old = false } = o;
  const body = old ? '#b9785a' : '#f2e8d2', gd = '#eab02a', d = (col) => (dim ? shade(col, -dim) : col);
  c.save(); c.translate(x, y); c.scale(s, s);
  const slab = (w, y0, h, col) => P(c, box(-w / 2, y0, w, h, 8), lgrad(c, -w / 2, 0, w / 2, 0, [d(shade(col, 0.24)), d(col), d(shade(col, -0.34))]), { sa: 0.24 });
  slab(430, -62, 66, body); slab(360, -112, 54, body); slab(300, -156, 48, body); slab(270, -172, 20, gd);
  P(c, (c) => { c.moveTo(-130, -170); c.bezierCurveTo(-138, -240, -92, -256, -86, -330); c.bezierCurveTo(-80, -400, -40, -420, 0, -420); c.bezierCurveTo(40, -420, 80, -400, 86, -330); c.bezierCurveTo(92, -256, 138, -240, 130, -170); c.closePath(); }, lgrad(c, -120, 0, 120, 0, [d(shade(body, 0.3)), d(body), d(shade(body, -0.38))]), { sa: 0.28, sy: 14 });
  slab(190, -236, 18, gd); slab(110, -468, 52, body); slab(132, -480, 16, gd);
  for (let i = 0; i < 8; i++) { const w = 96 - i * 10, yy = -480 - (i + 1) * 28; P(c, ell(0, yy + 12, w / 2, 17), lgrad(c, -w / 2, 0, w / 2, 0, [d('#ffe890'), d(gd), d('#8a5a08')]), { sa: 0.2 }); }
  P(c, (c) => { c.moveTo(-13, -700); c.quadraticCurveTo(-6, -760, 0, -830); c.quadraticCurveTo(6, -760, 13, -700); c.closePath(); }, d(gd));
  if (old) { const R = rng(23); for (let i = 0; i < 90; i++) { const px = -190 + R() * 380, py = -20 - R() * 380; if (Math.abs(px) > 210 - (-py) * 0.34) continue; c.beginPath(); ell(px, py, 6 + R() * 16, 4 + R() * 8)(c); c.fillStyle = i % 3 ? 'rgba(66,96,34,.62)' : 'rgba(60,26,14,.4)'; c.fill(); } }
  c.restore();
  if (!dim) sparkle(c, x, y - 836 * s, 24 * s, 0.9);
}
function rooster(c, x, y, s, face = 1, v = 0) {
  const body = ['#e8e2d4', '#c8401c', '#e8a41c', '#2c5a8a'][v % 4], tail = ['#1c5a46', '#241c34', '#a82c1c'];
  c.save(); c.translate(x, y); c.scale(s * face, s);
  P(c, box(-66, -4, 132, 30, 8), vgrad(c, -4, 26, ['#e8b84a', '#8a5a14']), { sa: 0.28 });
  [-18, 20].forEach((dx) => { limb(c, [[dx, -46], [dx + 4, -6]], '#e8a428', 11); line(c, [[dx - 8, -2], [dx + 20, -2]], '#c8821c', 6); });
  for (let i = 0; i < 6; i++) { const col = tail[i % 3]; c.beginPath(); c.moveTo(-46, -74); c.quadraticCurveTo(-92 - i * 8, -196 + i * 14, -132 - i * 4, -92 + i * 12); c.strokeStyle = col; c.lineWidth = 17 - i; c.lineCap = 'round'; c.stroke(); }
  vol(c, (c) => { c.moveTo(-62, -86); c.quadraticCurveTo(-54, -34, 6, -36); c.quadraticCurveTo(62, -40, 62, -96); c.quadraticCurveTo(66, -146, 44, -158); c.quadraticCurveTo(22, -116, -10, -112); c.quadraticCurveTo(-48, -116, -62, -86); }, body, 4, -84, 78);
  vol(c, (c) => { c.moveTo(-38, -92); c.quadraticCurveTo(4, -108, 30, -82); c.quadraticCurveTo(6, -46, -46, -64); c.closePath(); }, shade(body, -0.22), -6, -76, 44);
  [[46, -186], [60, -196], [74, -186]].forEach(([px, py]) => vol(c, ell(px, py, 12, 14), '#d82c20', px, py, 14));
  vol(c, ell(56, -158, 30, 28), body, 56, -158, 32);
  P(c, poly([[80, -166], [112, -152], [80, -144]]), '#f2b428', { sa: 0.15 });
  vol(c, ell(76, -134, 8, 15), '#d82c20', 76, -134, 15);
  c.beginPath(); ell(64, -164, 8, 9)(c); c.fillStyle = '#fff'; c.fill(); c.beginPath(); ell(66, -163, 4.5, 5)(c); c.fillStyle = '#180c06'; c.fill();
  c.restore();
}
function roosterRow(c, y, s, n, x0, x1, seed) { for (let i = 0; i < n; i++) rooster(c, lerp(x0, x1, n > 1 ? i / (n - 1) : 0.5), y + (i % 2) * 14 * s, s, i < n / 2 ? 1 : -1, i + seed); }
function smoke(c, x, y, t, a, n = 14, spread = 130, seed = 3) {
  if (a <= 0) return;
  const R = rng(seed);
  for (let i = 0; i < n; i++) { const ph = (t * (0.24 + R() * 0.2) + R()) % 1, px = x + (R() - 0.5) * spread + Math.sin(ph * 5 + i) * 40 * ph, py = y - ph * 420, r = 26 + ph * 80; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fillStyle = rgrad(c, px, py, 2, r, [`rgba(244,238,226,${0.5 * a * (1 - ph)})`, 'rgba(244,238,226,0)']); c.fill(); }
}
function crackers(c, x, y0, y1, t, burn) {
  line(c, [[x, y0 - 70], [x, y1]], '#8a6a30', 7);
  const front = lerp(y1, y0, clamp(burn) * 0.72);
  for (let i = 0; i < 26; i++) { const y = y0 + i * (y1 - y0) / 26; if (burn > 0 && y > front) continue; const m = i % 2 ? 1 : -1; c.save(); c.translate(x + m * 24, y); c.rotate(m * 0.75); P(c, box(-12, -26, 24, 52, 7), lgrad(c, -12, 0, 12, 0, ['#ff7a54', '#d8281c', '#7a100c']), { sa: 0.22 }); line(c, [[-11, -16], [11, -16]], '#f6c63c', 5); c.restore(); }
  if (burn <= 0) return;
  const R = rng(Math.floor(t * 18) + Math.round(x));
  glow(c, x, front + 40, 260, 'rgba(255,190,70,.8)');
  for (let k = 0; k < 4; k++) { const px = x + (R() - 0.5) * 220, py = front + (R() - 0.2) * 190; P(c, (c) => { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, d = i % 2 ? 16 : 40 + R() * 56; c.lineTo(px + Math.cos(a) * d, py + Math.sin(a) * d); } c.closePath(); }, rgrad(c, px, py, 2, 80, ['#ffffff', '#ffe26a', '#ff6a1c']), { shadow: false }); }
  for (let i = 0; i < 40; i++) { const ph = (t * 2.2 + i / 40) % 1, a = i * 2.4, d = 60 + ph * 260; c.save(); c.globalAlpha = 1 - ph; c.translate(x + Math.cos(a) * d, front + 40 + Math.sin(a) * d * 0.7 + ph * ph * 160); c.rotate(i + ph * 9); c.fillStyle = i % 3 ? '#e8301c' : '#ffd24a'; c.fillRect(-9, -5, 18, 10); c.restore(); }
  smoke(c, x, front + 60, t, 0.9, 12, 160, Math.round(x));
}
function buffalo(c, x, y, s, t, o = {}) {
  const { face = 1, mode = 'stand' } = o;
  const buck = mode === 'buck', tired = mode === 'tired';
  const rot = buck ? 0.2 + 0.09 * Math.sin(t * 11) : 0, drop = tired ? 74 : 0;
  const hide = '#5c5662', dark = '#3a3440', horn = '#d8ccb0', tip = buck ? [-352, -262] : [-336, -150];
  c.save(); c.translate(x, y); c.scale(s * face, s);
  c.fillStyle = 'rgba(25,10,4,.32)'; c.beginPath(); c.ellipse(20, 8, 330, 36, 0, 0, TAU); c.fill();
  c.translate(130, 0); c.rotate(rot); c.translate(-130, 0);
  const hoof = (fx, fy) => P(c, box(fx - 28, fy - 18, 56, 30, 10), '#2a2028', { sa: 0.2 });
  if (tired) { [[-150, -26], [-60, -18], [110, -20], [200, -28]].forEach(([fx, fy], i) => { limb(c, [[fx - 30, -90], [fx + (i < 2 ? 30 : 40), fy]], i % 2 ? hide : dark, 48); hoof(fx + 56, fy); }); }
  else {
    const kick = buck ? Math.sin(t * 11) * 40 : 0;
    [[-160, 1], [-84, 0], [84, 1], [156, 0]].forEach(([fx, far], i) => { const back_ = i < 2, ex = fx + (back_ && buck ? -56 - kick : back_ ? -8 : 6), ey = -8 - (back_ && buck ? 40 : 0); limb(c, [[fx, -150], [fx + (back_ ? -26 : 4), -76 - (back_ && buck ? 30 : 0)], [ex, ey]], far ? dark : hide, 46); hoof(ex, ey); });
  }
  const sw = Math.sin(t * (buck ? 12 : 2.4)) * 14;
  limb(c, [[-218, -236 + drop], [tip[0] + 40, tip[1] - 22 + drop + sw * 0.4], [tip[0], tip[1] + drop]], hide, 22);
  P(c, (c) => { const [px, py] = [tip[0], tip[1] + drop]; c.moveTo(px + 14, py - 14); c.quadraticCurveTo(px - 48, py - 6, px - 40, py + 54); c.quadraticCurveTo(px - 6, py + 24, px + 18, py + 8); c.closePath(); }, '#201a24');
  vol(c, (c) => { c.moveTo(-228, -220 + drop); c.bezierCurveTo(-240, -340 + drop, -110, -346 + drop, -40, -312 + drop); c.bezierCurveTo(30, -300 + drop, 70, -380 + drop, 160, -346 + drop); c.bezierCurveTo(240, -310 + drop, 250, -190 + drop, 190, -118 + drop); c.bezierCurveTo(60, -60 + drop, -100, -76 + drop, -180, -112 + drop); c.bezierCurveTo(-224, -140 + drop, -226, -180 + drop, -228, -220 + drop); }, hide, 0, -230 + drop, 240);
  line(c, [[-150, -150 + drop], [-96, -200 + drop], [-110, -270 + drop]], 'rgba(20,12,24,.3)', 8);
  const hy = tired ? drop + 66 : buck ? -14 : 0;
  c.save(); c.translate(0, hy);
  const hornPath = (dx, dy) => (c) => { c.moveTo(262 + dx, -306 + dy); c.bezierCurveTo(230 + dx, -420 + dy, 130 + dx, -430 + dy, 76 + dx, -372 + dy); c.bezierCurveTo(150 + dx, -386 + dy, 196 + dx, -360 + dy, 216 + dx, -282 + dy); c.closePath(); };
  P(c, hornPath(70, -4), shade(horn, -0.3));
  limb(c, [[150, -260], [262, -250]], hide, 130);
  vol(c, ell(284, -236, 92, 86, -0.25), hide, 284, -236, 100);
  vol(c, ell(342, -188, 68, 52, -0.25), '#9a8c94', 342, -188, 72);
  [[356, -204], [386, -182]].forEach(([px, py]) => { c.beginPath(); ell(px, py, 10, 13, -0.3)(c); c.fillStyle = '#2a1c26'; c.fill(); });
  P(c, hornPath(0, 0), lgrad(c, 76, -420, 260, -300, [shade(horn, -0.2), horn, shade(horn, 0.3)]), { sa: 0.28 });
  for (let i = 0; i < 4; i++) line(c, [[150 + i * 26, -392 + i * 18], [158 + i * 24, -372 + i * 18]], 'rgba(90,70,40,.5)', 4);
  vol(c, ell(206, -258, 46, 20, 0.5), hide, 206, -258, 46); c.beginPath(); ell(204, -256, 28, 10, 0.5)(c); c.fillStyle = '#b8808a'; c.fill();
  if (tired) { line(c, [[272, -250], [296, -240], [320, -254]], '#17101a', 8); const k = Math.sin(t * 8) * 7; vol(c, ell(340, -128 + k, 20, 34, 0.15), '#e0606c', 340, -128 + k, 36); }
  else { c.beginPath(); ell(296, -258, 24, 24)(c); c.fillStyle = '#fff'; c.fill(); c.beginPath(); ell(303, -255, buck ? 9 : 13, buck ? 9 : 14)(c); c.fillStyle = buck ? '#8c1408' : '#17101a'; c.fill(); if (buck) line(c, [[260, -296], [330, -272]], '#17101a', 13); else line(c, [[270, -290], [318, -292]], '#17101a', 8); }
  line(c, [[316, -158], [344, -150], [374, -162]], '#2a1c26', 7);
  c.restore();
  if (buck) smoke(c, 400, -150, t * 3, 0.8, 8, 60, 12);
  if (tired) for (let i = 0; i < 4; i++) { const k = (t * 1.3 + i / 4) % 1, px = 180 + i * 50 + k * 40, py = -330 + drop + k * 90; c.globalAlpha = 1 - k; P(c, (c) => { c.moveTo(px, py - 26); c.quadraticCurveTo(px + 18, py + 8, px, py + 12); c.quadraticCurveTo(px - 18, py + 8, px, py - 26); }, '#c4ecff', { shadow: false }); c.globalAlpha = 1; }
  c.restore();
  const rx = (tip[0] - 130) * Math.cos(rot) - (tip[1] + drop) * Math.sin(rot) + 130, ry = (tip[0] - 130) * Math.sin(rot) + (tip[1] + drop) * Math.cos(rot);
  return [x + rx * s * face, y + ry * s];
}
function slingshot(c, x, y, s, rot = 0, band = '#d8342c') {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  limb(c, [[0, 62], [0, -30]], '#9a6430', 26); limb(c, [[0, -30], [-40, -66], [-52, -118]], '#9a6430', 22); limb(c, [[0, -30], [40, -66], [52, -118]], '#b0763c', 22);
  [-1, 1].forEach((m) => { line(c, [[m * 52, -112], [m * 16, -66]], band, 9); line(c, [[m * 55, -104], [m * 40, -104]], '#3a2410', 9); });
  vol(c, ell(0, -62, 20, 13), '#6a4222', 0, -62, 22);
  c.restore();
}
function wheel(c, x, y, r, rot = 0, color = '#8a5a33') {
  c.save(); c.translate(x, y);
  const ring = (rr, col, w) => { c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  c.save(); c.translate(6, 9); ring(r - 12, 'rgba(25,10,4,.28)', 24); c.restore();
  c.rotate(rot);
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8; limb(c, [[0, 0], [Math.cos(a) * (r - 14), Math.sin(a) * (r - 14)]], shade(color, 0.05), 12); }
  ring(r - 12, shade(color, -0.35), 26); ring(r - 12, color, 17); ring(r - 7, shade(color, 0.28), 4); ring(r - 1, '#3c2412', 5);
  vol(c, ell(0, 0, 22, 22), '#e0a437', 0, 0, 24);
  c.restore();
}
function pushcart(c, x, y, s, t, o = {}) {
  const { spin = 0, tone = 'dark' } = o;
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(25,10,4,.32)'; c.beginPath(); c.ellipse(0, 6, 240, 28, 0, 0, TAU); c.fill();
  wheel(c, 78, -78, 62, spin, '#5e3d22');
  limb(c, [[-170, -124], [-290, -170]], '#7a4e2a', 20); limb(c, [[-282, -170], [-322, -170]], '#5a381c', 24);
  P(c, box(-190, -140, 390, 44, 10), vgrad(c, -140, -96, ['#d0985a', '#8a5a30']), { sa: 0.3 }); P(c, box(-200, -154, 410, 20, 8), '#e8c070');
  [[-110, -204, 60, '#c8a468'], [8, -200, 66, '#b89054'], [120, -196, 54, '#d0b078'], [-52, -272, 50, '#c0985c'], [66, -268, 46, '#ccaa70']].forEach(([px, py, r, col]) => { vol(c, ell(px, py, r, r * 0.82), col, px, py, r); line(c, [[px - 18, py - r * 0.68], [px, py - r * 0.5], [px + 18, py - r * 0.68]], '#6a4a24', 8); });
  wheel(c, -66, -68, 72, spin);
  c.restore();
}
function pen(c, y, t) {
  const posts = [90, 250, 410, 670, 830, 990];
  [[90, 410], [670, 990]].forEach(([a, b]) => [-170, -95].forEach((dy) => limb(c, [[a - 30, y + dy], [b + 30, y + dy + 10]], '#9a6a3a', 24)));
  posts.forEach((x, i) => { limb(c, [[x, y], [x + (i % 2 ? 6 : -4), y - 220]], '#7a4e2a', 34); vol(c, ell(x, y - 224, 19, 9), '#d0a468', x, y - 224, 20); });
  rope(c, [250, y - 120], [330, y + 60], 70, 12);
}
function weeds(c, a, t) {
  if (a <= 0) return;
  c.save(); c.globalAlpha *= a;
  const R = rng(77);
  for (let i = 0; i < 16; i++) { const x = R() * 1100, y0 = 360 + R() * 380, len = 160 + R() * 300, sw = Math.sin(t * 1.2 + i) * 14; line(c, [[x, y0], [x + 30 + sw, y0 + len * 0.5], [x - 10 + sw, y0 + len]], '#3c5a24', 9); for (let k = 1; k < 7; k++) { c.beginPath(); ell(x + (k % 2 ? 24 : -8) + sw * k / 7, y0 + len * k / 7, 22, 11, k % 2 ? 0.6 : -0.6)(c); c.fillStyle = k % 2 ? '#52762c' : '#3c5a24'; c.fill(); } }
  for (let i = 0; i < 34; i++) { const x = -60 + R() * 1200, y = 940 + R() * 620, hh = 60 + R() * 150; for (let k = -3; k <= 3; k++) line(c, [[x + k * 7, y], [x + k * 18, y - hh * 0.6], [x + k * 34 + Math.sin(t * 1.4 + i) * 8, y - hh + Math.abs(k) * 12]], k % 2 ? '#6a7a30' : '#4c5a24', 8); }
  c.restore();
}
function fireflies(c, t, n, a = 1) {
  const R = rng(64);
  for (let i = 0; i < n; i++) { const x = R() * 1080 + Math.sin(t * (0.5 + R()) + i) * 60, y = 500 + R() * 900 + Math.cos(t * 0.8 + i * 2) * 50, k = (0.5 + 0.5 * Math.sin(t * 3 + i * 1.7)) * a; glow(c, x, y, 34, 'rgba(220,255,140,.8)', k); c.beginPath(); c.arc(x, y, 4.5, 0, TAU); c.fillStyle = `rgba(250,255,200,${k})`; c.fill(); }
}
function chips(c, x, y, t, tone, dir = 1) {
  const R = rng(41);
  for (let i = 0; i < 22; i++) { const ph = (t * (1.2 + R()) + R()) % 1, vx = dir * (60 + R() * 320), vy = 140 + R() * 320, px = x + vx * ph, py = y - vy * ph + 640 * ph * ph; c.save(); c.globalAlpha = 1 - ph * ph; c.translate(px, py); c.rotate(ph * 11 + i); P(c, poly([[-18, -4], [4, -10], [20, 2], [-4, 9]]), shade(WOOD[tone][0], 0.18), { sa: 0.2 }); c.restore(); }
}
function sitMat(c, x, y, w) { P(c, poly([[x - w, y - 40], [x + w, y - 40], [x + w + 80, y + 70], [x - w - 80, y + 70]]), vgrad(c, y - 40, y + 70, ['#d8b46a', '#9a7436']), { sa: 0.3 }); for (let i = -8; i <= 8; i++) line(c, [[x + i * w / 8.5, y - 36], [x + i * (w + 80) / 8.5, y + 66]], 'rgba(90,58,20,.35)', 4); }
function bush(c, x, y, r, base, seed) {
  const R = rng(seed);
  P(c, (c) => { for (let j = 0; j < 9; j++) { const a = j / 9 * TAU; ell(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.36, r * 0.4, r * 0.3)(c); } ell(x, y, r * 0.8, r * 0.5)(c); }, rgrad(c, x - r * 0.3, y - r * 0.5, 3, r * 1.3, [shade(base, 0.25), base, shade(base, -0.35)]), { sa: 0.2, edge: false });
  for (let i = 0; i < 26; i++) { const a = R() * TAU, d = Math.sqrt(R()); c.beginPath(); ell(x + Math.cos(a) * d * r * 0.85, y + Math.sin(a) * d * r * 0.5, r * 0.11, r * 0.055, -0.8 + R() * 1.6)(c); c.fillStyle = R() > 0.5 ? shade(base, 0.2) : shade(base, -0.25); c.fill(); }
}
function bucket(c, x, y, t) {
  const sw = Math.sin(t * 7 + x) * 6;
  line(c, [[x, y - 120], [x - 34 + sw, y - 40]], '#8a6a30', 7); line(c, [[x, y - 120], [x + 34 + sw, y - 40]], '#8a6a30', 7);
  P(c, poly([[x - 52 + sw, y - 44], [x + 52 + sw, y - 44], [x + 40 + sw, y + 40], [x - 40 + sw, y + 40]]), lgrad(c, x - 50, 0, x + 50, 0, ['#d0a468', '#9a6a3a', '#5a3a1c']), { sa: 0.28 });
  [-26, 20].forEach((dy) => line(c, [[x - 47 + sw, y + dy], [x + 47 + sw, y + dy]], '#5a3a14', 8));
  P(c, ell(x + sw, y - 44, 52, 12), '#8fd0dc', { shadow: false });
}
function dust(c, x, y, t, n = 14, spread = 360) { const R = rng(52); for (let i = 0; i < n; i++) { const ph = (t * (0.9 + R()) + R()) % 1, px = x + (R() - 0.5) * spread - ph * 90, py = y - ph * 120 * R(), r = 18 + ph * 48; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fillStyle = `rgba(232,204,156,${0.55 * (1 - ph)})`; c.fill(); } }
return { chedi, rooster, roosterRow, smoke, crackers, buffalo, slingshot, pushcart, pen, weeds, fireflies, chips, sitMat, bucket, dust };
})();
