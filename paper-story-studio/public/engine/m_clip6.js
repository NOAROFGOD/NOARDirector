'use strict';
// ทะเล เรือสำเภา เปล งู ทุ่งนา เศรษฐี แผนที่ สถูป
const C6 = (() => {
// ----- จากคลิป 6 -----
const gv = (c, y0, y1) => vgrad(c, y0, y1, ['#fff4b0', '#f2b822', '#a86a08']);
const SEA = {
  day: { sky: ['#3f7fb8', '#7ab8de', '#c4e4ea', '#f2f2da'], cloud: '#f7f4ec', water: ['#7ccad2', '#2a86a0', '#0c3a58'], wave: ['#5ab4c4', '#2c84a2', '#14587a'], isle: '#6a9a8c' },
  dawn: { sky: ['#8f86a8', '#e9a46b', '#f8d9a2', '#fdf0cc'], cloud: '#f6d3b4', water: ['#b8cab4', '#4e8a94', '#163a50'], wave: ['#7aaeaa', '#3c7a88', '#1c4c62'], isle: '#8a7a88' },
  evening: { sky: ['#33244e', '#8c3f4e', '#e0682c', '#fcc060'], cloud: '#c8735c', water: ['#e89458', '#7a4a66', '#1c1838'], wave: ['#a85e62', '#5a3a62', '#28224a'], isle: '#4a2e48' },
  storm: { sky: ['#0a1020', '#232e42', '#3c4a5c', '#586874'], cloud: '#38445a', water: ['#4a6a74', '#1e3a4a', '#08141e'], wave: ['#33545e', '#1c3844', '#0c1e2a'], isle: '#26323e' },
  hot: { sky: ['#6aa8d0', '#a8d4dc', '#f4e8b8', '#fff2c0'], cloud: '#fdf6dc', water: ['#d8e8c8', '#5aa8aa', '#14586a'], wave: ['#8cc4bc', '#4c98a0', '#246878'], isle: '#8aa89c' },
};
function waveBand(c, y, amp, color, t, speed, phase = 0) {
  const path = (c) => { c.moveTo(-420, H + 400); for (let x = -420; x <= 1500; x += 30) c.lineTo(x, y + Math.sin(x * 0.014 + t * speed + phase) * amp + Math.sin(x * 0.031 - t * speed * 1.4 + phase * 2) * amp * 0.45); c.lineTo(1500, H + 400); c.closePath(); };
  P(c, path, vgrad(c, y - amp, y + 420, [shade(color, 0.18), color, shade(color, -0.42)]), { sy: -8, sa: 0.18, edge: false });
  c.beginPath(); for (let x = -420; x <= 1500; x += 30) { const yy = y + Math.sin(x * 0.014 + t * speed + phase) * amp + Math.sin(x * 0.031 - t * speed * 1.4 + phase * 2) * amp * 0.45 + 5; if (x === -420) c.moveTo(x, yy); else c.lineTo(x, yy); } c.strokeStyle = 'rgba(236,252,248,.55)'; c.lineWidth = 5; c.stroke();
}
function sea(c, t, mood = 'day', hz = 820, o = {}) {
  const M = SEA[mood], { calm = 1, isle = true } = o;
  c.fillStyle = vgrad(c, -100, hz, M.sky); c.fillRect(-420, -700, W + 840, hz + 720);
  if (mood === 'dawn' || mood === 'evening') { const sy = hz - (mood === 'dawn' ? 220 : 130), sx = 800; glow(c, sx, sy, 560, 'rgba(255,190,90,.6)'); c.save(); c.translate(sx, sy); c.rotate(t * 0.04); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 18; i++) { c.rotate(TAU / 18); c.fillStyle = 'rgba(255,214,140,.07)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-52, -800); c.lineTo(52, -800); c.fill(); } c.restore(); P(c, ell(sx, sy, 100, 100), rgrad(c, sx - 20, sy - 20, 5, 120, ['#fffbe0', '#ffd470', '#f89040']), { shadow: false }); }
  if (mood === 'hot') { glow(c, 560, 150, 760, 'rgba(255,236,150,.85)'); P(c, ell(560, 150, 130, 130), rgrad(c, 530, 120, 5, 160, ['#ffffff', '#fff2a0', '#ffb838']), { shadow: false }); }
  [[40, 270, 1.35, 10], [640, 130, 1.1, 15], [900, 440, 0.72, 6], [270, 520, 0.55, 12]].forEach(([x, y, s, v]) => { if (mood !== 'hot') cloud(c, ((x + t * v * (mood === 'storm' ? 6 : 1) + 400) % 1700) - 380, y + (hz - 820) * 0.6, s * (mood === 'storm' ? 1.5 : 1), M.cloud); });
  if (isle) [[110, 190, 80], [330, 120, 44], [980, 160, 60]].forEach(([x, w, h]) => { c.beginPath(); c.moveTo(x - w, hz + 4); c.quadraticCurveTo(x - w * 0.4, hz - h, x, hz - h * 0.9); c.quadraticCurveTo(x + w * 0.5, hz - h * 0.7, x + w, hz + 4); c.fillStyle = M.isle; c.fill(); });
  c.fillStyle = vgrad(c, hz, H, M.water); c.fillRect(-420, hz, W + 840, H - hz + 500);
  const R = rng(5); for (let i = 0; i < 90; i++) { const yy = hz + 12 + Math.pow(R(), 1.4) * 760, d = (yy - hz) / 760, w = 26 + 170 * d * (0.4 + R()), x = ((R() * 1700 + t * (16 + 64 * d)) % 1700) - 330, bend = (4 + 10 * d) * calm + 2; line(c, [[x, yy], [x + w / 2, yy - bend], [x + w, yy]], `rgba(255,244,220,${0.14 + 0.24 * R()})`, 2 + 3.5 * d); }
  twinkle(c, t, 13, mood === 'storm' ? 0 : 20, 40, hz + 20, 1000, 520, 10);
}
function junk(c, x, y, s, t, o = {}) {
  const { sail = 1, tilt = 0, dim = 0 } = o;
  const col = (h) => (dim ? shade(h, -dim) : h);
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
  [[-170, 640, 270], [150, 540, 230]].forEach(([mx, mh, sw], i) => {
    limb(c, [[mx, -110], [mx, -110 - mh]], col('#6a4222'), 30);
    P(c, (c) => { c.moveTo(mx, -110 - mh - 4); c.quadraticCurveTo(mx + 70, -110 - mh - 36 + Math.sin(t * 5 + i) * 14, mx + 150, -110 - mh - 8 + Math.sin(t * 5 + i + 1) * 22); c.lineTo(mx, -110 - mh + 40); c.closePath(); }, col(i ? '#e0a424' : '#d8342c'), { sa: 0.25 });
    const top = -110 - mh + 56, bot = top + (mh - 170) * (0.16 + 0.84 * sail), belly = (18 + Math.sin(t * 1.6 + i) * 8) * sail;
    const path = (c) => { c.moveTo(mx - sw * 0.62, top + 30); c.lineTo(mx + sw * 0.72, top - 10); c.quadraticCurveTo(mx + sw + belly, (top + bot) / 2, mx + sw * 0.82, bot); c.lineTo(mx - sw * 0.78, bot + 6); c.quadraticCurveTo(mx - sw * 0.5 + belly, (top + bot) / 2, mx - sw * 0.62, top + 30); };
    P(c, path, lgrad(c, mx - sw, 0, mx + sw, 0, [col('#c8542c'), col('#e8884a'), col('#f4b872'), col('#c8602e')]), { sa: 0.35, sy: 14 });
    c.save(); c.beginPath(); path(c); c.clip(); for (let k = 1; k < 7; k++) { const yy = lerp(top, bot, k / 7); line(c, [[mx - sw - 30, yy + 18], [mx, yy + 4 + belly * 0.4], [mx + sw + 40, yy - 12]], col('#7a2e16'), 9); line(c, [[mx - sw - 30, yy + 30], [mx, yy + 16 + belly * 0.4], [mx + sw + 40, yy]], 'rgba(255,230,180,.3)', 5); } c.restore();
  });
  const hull = (c) => { c.moveTo(-440, -270); c.quadraticCurveTo(-330, -230, -300, -140); c.quadraticCurveTo(0, -96, 290, -128); c.quadraticCurveTo(400, -150, 490, -210); c.quadraticCurveTo(450, -20, 330, 70); c.quadraticCurveTo(0, 130, -330, 70); c.quadraticCurveTo(-420, -50, -440, -270); };
  P(c, hull, vgrad(c, -270, 110, [col('#b8743a'), col('#8a4a22'), col('#3c1c0c')]), { sa: 0.35, sy: 14 });
  c.save(); c.beginPath(); hull(c); c.clip(); for (let k = 0; k < 6; k++) line(c, [[-470, -150 + k * 40], [0, -80 + k * 40], [520, -170 + k * 40]], 'rgba(30,12,4,.4)', 6); c.restore();
  line(c, [[-436, -262], [-330, -214], [-300, -140]], col('#f0b92e'), 16); line(c, [[-300, -140], [0, -98], [290, -128]], col('#f0b92e'), 16); line(c, [[290, -128], [400, -150], [486, -208]], col('#f0b92e'), 16);
  c.beginPath(); ell(380, -90, 34, 24)(c); c.fillStyle = col('#f6f0e0'); c.fill(); c.beginPath(); ell(386, -90, 15, 15)(c); c.fillStyle = '#1c0e08'; c.fill();
  c.restore();
}
function spray(c, x, y, t, a = 1, n = 26, spread = 500) { const R = rng(33); for (let i = 0; i < n; i++) { const ph = (t * (0.8 + R()) + R()) % 1, px = x + (R() - 0.5) * spread, py = y - Math.sin(ph * Math.PI) * (60 + R() * 150); c.globalAlpha = a * (1 - ph); c.beginPath(); c.arc(px, py, 5 + R() * 10, 0, TAU); c.fillStyle = '#eafcff'; c.fill(); } c.globalAlpha = 1; }
function deck(c, t, mood = 'day', o = {}) {
  const { sail = 1, floor = 1180 } = o;
  sea(c, t, mood, 760);
  junk(c, 330, floor + 130, 1.35, t, { sail, dim: mood === 'storm' ? 0.4 : 0 });
  P(c, box(-420, floor, W + 840, 1200, 0), vgrad(c, floor, floor + 760, mood === 'storm' ? ['#5a3a24', '#24140c'] : ['#c88a4c', '#6a3c1c']), { sy: -10, sa: 0.3 });
  for (let i = -8; i <= 16; i++) line(c, [[i * 110 - 100, floor + 8], [(i * 110 - 100 - 540) * 1.9 + 540, floor + 900]], 'rgba(40,18,4,.4)', 6);
  for (let i = -3; i <= 11; i++) { const x = i * 150 - 20; limb(c, [[x, floor + 6], [x, floor - 116]], '#7a4a24', 28); }
  limb(c, [[-420, floor - 116], [1500, floor - 116]], '#a8682e', 36);
}
function orb(c, x, y, r, t, k = 1) {
  if (k <= 0) return;
  c.save(); c.globalAlpha *= k;
  glow(c, x, y, r * 5, 'rgba(170,230,255,.75)', 0.75 + 0.25 * Math.sin(t * 4));
  c.save(); c.translate(x, y); c.rotate(t * 0.4); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { c.rotate(TAU / 14); c.fillStyle = 'rgba(190,240,255,.14)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-r * 0.3, -r * (i % 2 ? 4.4 : 3)); c.lineTo(r * 0.3, -r * (i % 2 ? 4.4 : 3)); c.fill(); } c.restore();
  P(c, ell(x, y, r, r), rgrad(c, x - r * 0.35, y - r * 0.4, r * 0.05, r * 1.25, ['#ffffff', '#c4f2ff', '#4aa8d8', '#1c5a98']), { sa: 0.25 });
  c.beginPath(); ell(x - r * 0.36, y - r * 0.42, r * 0.24, r * 0.16, -0.6)(c); c.fillStyle = '#fff'; c.fill();
  sparkle(c, x + r * 0.5, y - r * 0.55, r * 0.7, 0.5 + 0.5 * Math.sin(t * 6));
  c.restore();
}
function babyHead(c, x, y, r, t) {
  const skin = '#d89a6c';
  vol(c, ell(x, y, r, r * 0.96), skin, x, y, r);
  c.beginPath(); c.moveTo(x - r * 0.5, y - r * 0.72); c.quadraticCurveTo(x, y - r * 1.3, x + r * 0.45, y - r * 0.76); c.quadraticCurveTo(x, y - r * 0.9, x - r * 0.5, y - r * 0.72); c.fillStyle = '#2b1f1c'; c.fill();
  [-1, 1].forEach((m) => { const ex = x + m * r * 0.38; line(c, [[ex - r * 0.18, y - r * 0.06], [ex, y + r * 0.08], [ex + r * 0.18, y - r * 0.06]], '#33180e', r * 0.07); line(c, [[ex - r * 0.2, y - r * 0.34], [ex, y - r * 0.42], [ex + r * 0.2, y - r * 0.34]], '#3c241a', r * 0.05); c.beginPath(); ell(x + m * r * 0.52, y + r * 0.28, r * 0.22, r * 0.15)(c); c.fillStyle = rgrad(c, x + m * r * 0.52, y + r * 0.28, 1, r * 0.24, ['rgba(215,70,60,.45)', 'rgba(215,70,60,0)']); c.fill(); });
  vol(c, ell(x, y + r * 0.2, r * 0.12, r * 0.09), skin, x, y + r * 0.2, r * 0.12, { shadow: false, edge: false });
  line(c, [[x - r * 0.18, y + r * 0.48], [x, y + r * 0.6 + Math.sin(t * 2) * r * 0.02], [x + r * 0.18, y + r * 0.48]], '#6a241a', r * 0.07);
}
function cradle(c, x, y, s, t, o = {}) {
  const { gem = 0, ax = 520, ay = -520 } = o;
  const sw = Math.sin(t * 1.7) * 14;
  [-1, 1].forEach((m) => rope(c, [x + m * ax * s, y + ay * s], [x + m * 250 * s + sw, y - 190 * s], 30 * s, 15 * s));
  c.save(); c.translate(x + sw, y); c.scale(s, s);
  P(c, (c) => { c.moveTo(-256, -196); c.quadraticCurveTo(0, -60, 256, -196); c.quadraticCurveTo(200, -80, 150, -30); c.quadraticCurveTo(0, 0, -150, -30); c.quadraticCurveTo(-200, -80, -256, -196); }, '#7a3a24', { sa: 0.2 });
  babyHead(c, -92, -112, 74, t);
  const body = (c) => { c.moveTo(-256, -196); c.quadraticCurveTo(-170, -96, -128, -62); c.quadraticCurveTo(-40, -112, 60, -130); c.quadraticCurveTo(170, -146, 256, -196); c.bezierCurveTo(230, -20, 130, 66, 0, 70); c.bezierCurveTo(-130, 66, -230, -20, -256, -196); };
  P(c, body, vgrad(c, -190, 70, ['#e8d4a4', '#c8a868', '#8a6a34']), { sa: 0.35, sy: 16 });
  c.save(); c.beginPath(); body(c); c.clip(); for (let i = -6; i <= 6; i++) line(c, [[i * 46, -200], [i * 34 + 20, 90]], i % 2 ? 'rgba(168,52,36,.5)' : 'rgba(70,90,110,.4)', i % 2 ? 14 : 8); c.restore();
  line(c, [[-250, -188], [-170, -104], [-126, -64]], 'rgba(90,60,24,.6)', 8); line(c, [[-128, -62], [20, -140], [250, -190]], 'rgba(255,240,200,.55)', 8);
  c.restore();
  orb(c, x + sw + 36 * s, y - 138 * s, 40 * s, t, gem);
}
function snakeBody(c, pts, w0, w1) {
  const n = pts.length, w = (i) => lerp(w0, w1, i / (n - 1));
  for (let i = 0; i < n - 1; i++) line(c, [[pts[i][0] + 8, pts[i][1] + 12], [pts[i + 1][0] + 8, pts[i + 1][1] + 12]], 'rgba(30,14,4,.2)', w(i) + 4);
  for (let i = 0; i < n - 1; i++) line(c, [pts[i], pts[i + 1]], '#2c2410', w(i) + 8);
  for (let i = 0; i < n - 1; i++) line(c, [pts[i], pts[i + 1]], '#6e6428', w(i));
  for (let i = 0; i < n - 1; i++) line(c, [[pts[i][0] - w(i) * 0.14, pts[i][1] - w(i) * 0.18], [pts[i + 1][0] - w(i) * 0.14, pts[i + 1][1] - w(i) * 0.18]], '#98903c', w(i) * 0.38);
  for (let i = 3; i < n - 2; i += 4) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d, h = w(i) * 0.44; line(c, [[ax + nx * h, ay + ny * h], [ax + (bx - ax) * 0.7, ay + (by - ay) * 0.7], [ax - nx * h, ay - ny * h]], '#e8d47a', Math.max(3, w(i) * 0.13)); }
}
function snakeHead(c, x, y, s, face, t) {
  c.save(); c.translate(x, y); c.scale(s * face, s);
  vol(c, (c) => { c.moveTo(-30, 130); c.bezierCurveTo(-140, 60, -110, -70, -10, -74); c.bezierCurveTo(60, -76, 90, -30, 80, 10); c.bezierCurveTo(70, 60, 30, 90, 30, 130); c.closePath(); }, '#6e6428', -14, 0, 120);
  P(c, (c) => { c.moveTo(-6, 124); c.bezierCurveTo(-48, 70, -26, 10, 20, 8); c.bezierCurveTo(52, 30, 24, 80, 24, 124); c.closePath(); }, '#e4cc74', { shadow: false });
  for (let i = 0; i < 5; i++) line(c, [[-24 + i * 3, 34 + i * 20], [2 + i * 2, 44 + i * 20], [30 - i, 34 + i * 20]], 'rgba(110,86,24,.6)', 5);
  vol(c, ell(38, -40, 66, 42, 0.12), '#7c722e', 38, -40, 68);
  c.beginPath(); ell(50, -52, 17, 17)(c); c.fillStyle = '#ffe27a'; c.fill(); c.beginPath(); ell(55, -50, 7, 11)(c); c.fillStyle = '#1c1004'; c.fill(); c.beginPath(); ell(47, -57, 4, 4)(c); c.fillStyle = '#fff'; c.fill();
  line(c, [[30, -72], [52, -76], [74, -64]], '#2c2410', 9); line(c, [[48, -18], [76, -16], [100, -30]], '#2c2410', 6);
  const f = Math.max(0, Math.sin(t * 9)); if (f > 0.2) { line(c, [[98, -26], [98 + 46 * f, -18]], '#c82418', 8); line(c, [[98 + 46 * f, -18], [118 + 56 * f, -34]], '#c82418', 5); line(c, [[98 + 46 * f, -18], [120 + 56 * f, -2]], '#c82418', 5); }
  c.restore();
}
const TURNS = 2.5;
function coilAt(cx, cy, u, t) { const a = u * TAU + Math.PI; return [cx + Math.cos(a) * (292 - u * 8), cy + u * 44 + Math.sin(a) * 78 + Math.sin(t * 2 + u * 6) * 5]; }
function coil(c, cx, cy, t, front) {
  const N = 170;
  let run = [], from = 0;
  const flush = () => { if (run.length > 1) snakeBody(c, run, lerp(22, 80, from / N), lerp(22, 80, (from + run.length) / N)); run = []; };
  for (let i = 0; i <= N; i++) { const u = i / N * TURNS, isFront = Math.sin(u * TAU + Math.PI) > -0.12; if (isFront === front) { if (!run.length) from = i; run.push(coilAt(cx, cy, u, t)); } else flush(); }
  flush();
}
function coiledSnake(c, cx, cy, t, layer_) {
  if (layer_ === 'back') { coil(c, cx, cy, t, false); return; }
  coil(c, cx, cy, t, true);
  const end = coilAt(cx, cy, TURNS, t), hx = cx + 250 + Math.sin(t * 1.6) * 16, hy = cy - 330 + Math.cos(t * 2.1) * 10, pts = [];
  for (let i = 0; i <= 18; i++) { const k = i / 18, u = (1 - k) ** 2, v = 2 * (1 - k) * k, z = k * k; pts.push([u * end[0] + v * (cx + 430) + z * hx, u * end[1] + v * (cy - 130) + z * (hy + 110)]); }
  snakeBody(c, pts, 80, 62); snakeHead(c, hx, hy, 1.12, -1, t);
}
function riceRow(c, y, h, n, t, seed, x0 = -80, x1 = 1160) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, (i + R() * 0.8) / n), yy = y + R() * 24, sw = Math.sin(t * 1.5 + i * 0.7) * h * 0.06;
    for (let k = -3; k <= 3; k++) { const tx = x + k * h * 0.13 + sw, ty = yy - h * (0.9 - Math.abs(k) * 0.07) * (0.85 + R() * 0.3); line(c, [[x + k * 4, yy], [x + k * h * 0.05, yy - h * 0.7], [tx, ty]], k % 2 ? '#a8982c' : '#7a8228', Math.max(3, h * 0.035)); for (let j = 0; j < 3; j++) { c.beginPath(); ell(tx + j * Math.sign(k || 1) * h * 0.025, ty + j * h * 0.055, h * 0.022, h * 0.045, Math.sign(k || 1) * 0.5)(c); c.fillStyle = j % 2 ? '#f6cc48' : '#e0a82c'; c.fill(); } }
  }
}
function paddy(c, t, mood = 'day', o = {}) {
  const { trees = false } = o;
  landscape(c, mood, t, { horizon: 700, river: false, tree: false, huts: true }); bank(c, 710, mood, t);
  riceRow(c, 880, 110, 30, t, 7); riceRow(c, 990, 150, 24, t, 19);
  dirtGround(c, 1040, mood === 'evening' ? 'evening' : 'day', t, 43);
  if (trees) { bigTree(c, 20, 1230, 1.0, mood, t); bigTree(c, 1070, 1230, 1.05, mood, t); }
}
function sheaves(c, x, y, s, t) {
  const bob = Math.sin(t * 9) * 5;
  limb(c, [[x - 200 * s, y + bob + 6], [x, y + bob - 10], [x + 200 * s, y + bob + 6]], '#b0803c', 18 * s);
  [-1, 1].forEach((m) => { const px = x + m * 190 * s, py = y + bob; line(c, [[px, py], [px, py + 40 * s]], '#8a6a30', 6 * s); for (let k = -5; k <= 5; k++) line(c, [[px, py + 40 * s], [px + k * 9 * s, py + 110 * s], [px + k * 17 * s, py + (150 - Math.abs(k) * 6) * s]], k % 2 ? '#f0c440' : '#c89428', 9 * s); line(c, [[px - 24 * s, py + 62 * s], [px + 24 * s, py + 62 * s]], '#7a4a1c', 11 * s); });
}
function necklace(c, x, y, s) { line(c, [[x - 30 * s, y - 150 * s], [x, y - 108 * s], [x + 34 * s, y - 150 * s]], '#f6c63c', 9 * s); vol(c, ell(x + 2 * s, y - 112 * s, 13 * s, 15 * s), '#f2b822', x, y - 112 * s, 15 * s); }
function bigHand(c, x, y, s, skin, sleeve, dir = 1) {
  c.save(); c.translate(x, y); c.scale(s * dir, s);
  limb(c, [[640, -330], [330, -200], [150, -96]], sleeve, 180);
  line(c, [[190, -200], [110, -50]], '#f6c63c', 30);
  limb(c, [[150, -96], [70, -50]], skin, 116);
  vol(c, ell(40, -34, 94, 78, -0.4), skin, 40, -34, 100);
  [[-52, -70, -112, -18, -92, 52], [-18, -48, -56, 24, -28, 84], [28, -30, 8, 46, 42, 86], [70, -24, 74, 38, 94, 60]].forEach((p) => { limb(c, [[p[0], p[1]], [p[2], p[3]], [p[4], p[5]]], skin, 56); line(c, [[p[4] - 8, p[5] - 8], [p[4] + 2, p[5] + 4]], 'rgba(255,232,214,.75)', 13); });
  c.restore();
}
function ledger(c, x, y, s, tear, text = 'บัญชีหนี้') {
  [-1, 1].forEach((m) => {
    c.save(); c.translate(x + m * tear * 150 * s, y + tear * tear * 130 * s); c.rotate(m * tear * 0.38); c.scale(s, s);
    const zig = []; for (let i = 0; i <= 10; i++) zig.push([(i % 2 ? 18 : -14), -170 + i * 34]);
    const path = (c) => { c.moveTo(m * 200, -170); c.lineTo(zig[0][0], zig[0][1]); zig.forEach(([px, py]) => c.lineTo(px, py)); c.lineTo(m * 200, 170); c.closePath(); };
    P(c, path, vgrad(c, -170, 170, ['#fdf2d4', '#ead4a0', '#c8a870']), { sa: 0.35, sy: 14 });
    c.save(); c.beginPath(); path(c); c.clip(); for (let r = 0; r < 4; r++) { const yy = -40 + r * 54; line(c, [[-180, yy + 18], [180, yy + 18]], 'rgba(120,84,40,.45)', 3); for (let k = 0; k < 12; k++) { const px = -170 + k * 28; line(c, [[px, yy], [px + 12, yy - 20 + (k % 3) * 6]], '#5a3414', 6); } } c.font = '800 66px Prompt'; c.textAlign = 'center'; c.fillStyle = '#a8200e'; c.fillText(text, 0, -84); c.restore();
    c.restore();
  });
}
function bigJar(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(25,10,4,.35)'; c.beginPath(); c.ellipse(6, 8, 230, 40, 0, 0, TAU); c.fill();
  vol(c, (c) => { c.moveTo(-140, -360); c.bezierCurveTo(-270, -300, -250, -60, -130, 0); c.lineTo(130, 0); c.bezierCurveTo(250, -60, 270, -300, 140, -360); c.closePath(); }, '#9a4e28', 0, -200, 250);
  line(c, [[-222, -230], [0, -190], [222, -230]], 'rgba(255,214,150,.5)', 12); line(c, [[-206, -120], [0, -80], [206, -120]], 'rgba(60,20,6,.5)', 10);
  P(c, ell(0, -362, 156, 56), '#b8683a', { sa: 0.25 }); P(c, ell(0, -362, 126, 40), '#241008', { shadow: false });
  line(c, [[-60, -352], [-26, -344], [-34, -330]], '#8a5a3a', 5); line(c, [[-26, -344], [20, -350], [52, -336]], '#8a5a3a', 5); line(c, [[40, -366], [70, -354]], '#8a5a3a', 4);
  c.restore();
}
function shell(c, x, y, s, full = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  vol(c, (c) => { c.moveTo(-52, 0); c.quadraticCurveTo(-48, 56, 0, 58); c.quadraticCurveTo(48, 56, 52, 0); c.closePath(); }, '#6a4222', 0, 24, 56);
  P(c, ell(0, 0, 52, 15), '#a87a4a', { sa: 0.15 }); c.beginPath(); ell(0, 0, 42, 10)(c); c.fillStyle = full ? '#c4f4fa' : '#3a2010'; c.fill();
  limb(c, [[44, 6], [110, -22]], '#a8783a', 14);
  c.restore();
}
function rays(c, x, y, t, a) { c.save(); c.translate(x, y); c.rotate(t * 0.12); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 24; i++) { c.rotate(TAU / 24); c.fillStyle = `rgba(255,226,140,${0.11 * a})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(-56, -1400); c.lineTo(56, -1400); c.fill(); } c.restore(); }
function stupa(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const slab = (w, y0, h, col) => P(c, box(-w / 2, y0, w, h, 8), lgrad(c, -w / 2, 0, w / 2, 0, [shade(col, 0.24), col, shade(col, -0.34)]), { sa: 0.24 });
  slab(520, -60, 66, '#f2e8d2'); slab(420, -118, 60, '#f2e8d2'); slab(340, -142, 26, '#eab02a'); slab(300, -300, 160, '#f2e8d2');
  P(c, (c) => { c.moveTo(-62, -146); c.lineTo(-62, -232); c.quadraticCurveTo(0, -300, 62, -232); c.lineTo(62, -146); c.closePath(); }, '#eab02a'); P(c, (c) => { c.moveTo(-42, -146); c.lineTo(-42, -222); c.quadraticCurveTo(0, -270, 42, -222); c.lineTo(42, -146); c.closePath(); }, vgrad(c, -270, -146, ['#6a1a10', '#2a0a06']), { shadow: false });
  slab(360, -322, 26, '#eab02a');
  vol(c, (c) => { c.moveTo(-136, -322); c.bezierCurveTo(-142, -392, -96, -410, -90, -480); c.bezierCurveTo(-82, -548, -40, -566, 0, -566); c.bezierCurveTo(40, -566, 82, -548, 90, -480); c.bezierCurveTo(96, -410, 142, -392, 136, -322); c.closePath(); }, '#f2e8d2', 0, -440, 170);
  slab(196, -392, 18, '#eab02a'); slab(116, -616, 54, '#f2e8d2');
  for (let i = 0; i < 8; i++) { const w = 100 - i * 10, yy = -616 - (i + 1) * 28; P(c, ell(0, yy + 12, w / 2, 17), gv(c, yy - 5, yy + 29), { sa: 0.2 }); }
  P(c, (c) => { c.moveTo(-13, -836); c.quadraticCurveTo(-6, -896, 0, -966); c.quadraticCurveTo(6, -896, 13, -836); c.closePath(); }, '#eab02a');
  c.restore();
}
return { SEA, waveBand, sea, junk, spray, deck, orb, cradle, snakeBody, snakeHead, coiledSnake, riceRow, paddy, sheaves, necklace, bigHand, ledger, bigJar, shell, rays, stupa };
})();
