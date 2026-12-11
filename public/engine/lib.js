'use strict';
// เครื่องมือวาดการ์ตูนกระดาษตัดแบบมีมิติ: รูปทรง ตัวละคร องค์พระ ฉาก
const W = 1080, H = 1920, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
const back = (k) => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const seg = (t, a, b) => clamp((t - a) / (b - a));
function rng(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 233280 + 12345) % 2147483647; return s / 2147483647; }; }
function canvas(w, h) { const k = document.createElement('canvas'); k.width = Math.ceil(w); k.height = Math.ceil(h); return k; }
// ปรับสีให้สว่าง (k>0 อมทองอุ่น) หรือเข้ม (k<0 อมน้ำตาล)
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255], to = k > 0 ? [255, 238, 208] : [42, 16, 10];
  const a = Math.abs(k); return '#' + rgb.map((v, i) => Math.round(v + (to[i] - v) * a).toString(16).padStart(2, '0')).join('');
}

// ---------- พื้นฐานกระดาษ ----------
// เงานุ่มใต้ชิ้นกระดาษ + ขอบรับแสงและขอบเงา ให้ดูเป็นชั้นมีความหนา
function P(c, path, fill, o = {}) {
  const { shadow = true, sx = 5, sy = 9, sa = 0.2, stroke, lw = 3, edge = shadow } = o;
  const m = c.getTransform(), k = Math.hypot(m.a, m.b);
  c.save();
  if (shadow) { c.shadowColor = `rgba(30,10,4,${Math.min(0.6, sa * 2)})`; c.shadowBlur = 14 * k; c.shadowOffsetX = sx * k * 0.9; c.shadowOffsetY = sy * k * 0.9; }
  c.beginPath(); path(c); c.fillStyle = fill; c.fill(); c.restore();
  if (edge) {
    const dir = m.a < 0 ? -1 : 1;
    c.save(); c.beginPath(); path(c); c.clip(); c.lineJoin = 'round';
    c.translate(3 * dir, 4); c.beginPath(); path(c); c.strokeStyle = 'rgba(255,240,205,.34)'; c.lineWidth = 4.5; c.stroke();
    c.translate(-9 * dir, -13); c.beginPath(); path(c); c.strokeStyle = 'rgba(45,14,2,.16)'; c.lineWidth = 13; c.stroke(); c.restore();
  }
  if (stroke) { c.beginPath(); path(c); c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
const ell = (x, y, rx, ry, rot = 0) => (c) => { c.moveTo(x + Math.cos(rot) * Math.max(0.1, rx), y + Math.sin(rot) * Math.max(0.1, rx)); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); };
const box = (x, y, w, h, r = 0) => (c) => c.roundRect(x, y, w, h, r);
const poly = (pts) => (c) => { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); };
function line(c, pts, color, lw, cap = 'round') {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 3) c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
  else for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.strokeStyle = color; c.lineWidth = lw; c.lineCap = cap; c.lineJoin = 'round'; c.stroke();
}
function lgrad(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => (Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s))); return g; }
const vgrad = (c, y0, y1, stops) => lgrad(c, 0, y0, 0, y1, stops);
function rgrad(c, x, y, r0, r1, stops) { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((s, i) => (Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s))); return g; }
function glow(c, x, y, r, color, alpha = 1) {
  c.save(); c.globalAlpha *= alpha; c.globalCompositeOperation = 'lighter';
  c.fillStyle = rgrad(c, x, y, 0, r, [color, 'rgba(0,0,0,0)']); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
}
function sparkle(c, x, y, r, alpha = 1, color = '#fff6cf') {
  c.save(); c.globalAlpha *= clamp(alpha); c.translate(x, y); c.fillStyle = color; c.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * 0.18 : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  c.closePath(); c.fill(); c.restore();
}
function twinkle(c, t, seed, n, x, y, w, h, r = 16) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) { const px = x + R() * w, py = y + R() * h, ph = R() * TAU, sp = 1.5 + R() * 2; const a = Math.pow(Math.max(0, Math.sin(t * sp + ph)), 3); sparkle(c, px, py, r * (0.5 + R()), a); }
}

// ---------- ท้องฟ้าและธรรมชาติ ----------
const MOOD = {
  dawn: { sky: ['#8f86a8', '#e9a46b', '#f8d9a2', '#fdf0cc'], cloud: '#f6d3b4', mt: ['#a98f9c', '#7e8488'], palm: '#6f8458', water: ['#a9c2b4', '#5d8a8a', '#2f5058'], ground: ['#9aa552', '#6f7036', '#3f3c20'], leaf: ['#33602f', '#4f8238', '#82ac4a'], haze: '#fbe6bc' },
  day: { sky: ['#3f7fb8', '#74b0d6', '#bcdde8', '#eef3de'], cloud: '#f7f4ec', mt: ['#8fb4c0', '#6d9a94'], palm: '#5f9a55', water: ['#a6d2d2', '#4f97a4', '#235264'], ground: ['#a4b552', '#77802f', '#434a22'], leaf: ['#2b5c2c', '#43832f', '#7fb443'], haze: '#dcedde' },
  evening: { sky: ['#3d2c55', '#8c3f4e', '#d9632c', '#f8b45c'], cloud: '#c8735c', mt: ['#80495e', '#573752'], palm: '#43303c', water: ['#e08a58', '#7d4a5e', '#2a1f3a'], ground: ['#8a6a36', '#5a3f26', '#2e1c18'], leaf: ['#26321f', '#415029', '#7a6a30'], haze: '#f0a860' },
  night: { sky: ['#080d24', '#141c40', '#27325e', '#4a5784'], cloud: '#2f3a68', mt: ['#2d375f', '#1e2747'], palm: '#16203c', water: ['#48598a', '#1f2b52', '#0a1028'], ground: ['#2c3a4a', '#1a2232', '#0b0e18'], leaf: ['#0f2030', '#1b3442', '#335660'], haze: '#5a6a9a' },
};
function cloudPath(x, y, s) {
  return (c) => [[0, 0, 92, 58], [72, -34, 78, 66], [150, -6, 86, 52], [64, 18, 175, 36], [-70, 14, 70, 34], [218, 18, 60, 28]].forEach(([dx, dy, rx, ry]) => ell(x + dx * s, y + dy * s, rx * s, ry * s)(c));
}
function cloud(c, x, y, s, color) {
  P(c, cloudPath(x + 26 * s, y + 22 * s, s * 0.96), shade(color, -0.2), { edge: false, sa: 0.06 });
  P(c, cloudPath(x, y, s), vgrad(c, y - 100 * s, y + 55 * s, [shade(color, 0.7), color, shade(color, -0.12)]), { sa: 0.07, edge: false });
  [[62, -52, 46, 30], [-8, -22, 52, 26], [150, -26, 44, 24]].forEach(([dx, dy, rx, ry]) => { c.beginPath(); ell(x + dx * s, y + dy * s, rx * s, ry * s)(c); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill(); });
}
function palm(c, x, y, h, color, lean = 0, sway = 0) {
  const tx = x + lean + sway, ty = y - h, w = h * 0.052, mx = x + lean * 0.18, my = y - h * 0.55;
  line(c, [[x, y], [mx, my], [tx, ty]], shade(color, -0.28), w);
  line(c, [[x - w * 0.18, y], [mx - w * 0.18, my], [tx - w * 0.1, ty]], shade(color, 0.12), w * 0.42);
  for (let i = 1; i < 12; i++) { const k = i / 12, a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, d = k * k, px = a * x + b * mx + d * tx, py = a * y + b * my + d * ty; line(c, [[px - w * 0.5, py], [px + w * 0.5, py - w * 0.15]], shade(color, -0.42), Math.max(1, w * 0.14)); }
  const angles = [-3.3, -2.75, -2.2, -1.65, -1.05, -0.45, 0.12];
  angles.forEach((a, i) => {
    const L = h * (0.36 + 0.07 * (i % 2)), ex = tx + Math.cos(a) * L + sway, ey = ty + Math.sin(a) * L * 0.5 + L * 0.34;
    const qx = tx + Math.cos(a) * L * 0.55, qy = ty + Math.sin(a) * L * 0.62 - L * 0.16, top = [], bottom = [];
    for (let j = 0; j <= 14; j++) { const k = j / 14, u = (1 - k) * (1 - k), v = 2 * (1 - k) * k, z = k * k, px = u * tx + v * qx + z * ex, py = u * ty + v * qy + z * ey, wd = Math.sin(Math.PI * Math.min(0.96, k + 0.04)) * L * 0.17; top.push([px, py - wd * 0.32]); bottom.push([px - (j % 2) * 4, py + (j % 2 ? wd : wd * 0.25)]); }
    c.beginPath(); poly(top.concat(bottom.reverse()))(c); c.fillStyle = i % 2 ? shade(color, 0.08) : shade(color, -0.12); c.fill();
    line(c, [[tx, ty], [qx, qy], [ex, ey]], shade(color, 0.3), Math.max(1, h * 0.006));
  });
  [[-1, 8], [9, 14], [-11, 15]].forEach(([dx, dy]) => { c.beginPath(); ell(tx + dx * h / 260, ty + dy * h / 260, h * 0.026, h * 0.03)(c); c.fillStyle = shade(color, -0.35); c.fill(); });
}
function hut(c, x, y, s, wall = '#b8966a', roof = '#8a6a40') {
  [-74, -26, 26, 74].forEach((dx) => line(c, [[x + dx * s, y + 4], [x + dx * s, y - 52 * s]], shade(wall, -0.5), 9 * s));
  P(c, box(x - 96 * s, y - 52 * s, 192 * s, 12 * s, 3), shade(wall, -0.3));
  P(c, box(x - 86 * s, y - 132 * s, 172 * s, 82 * s, 3), vgrad(c, y - 132 * s, y - 50 * s, [shade(wall, -0.35), wall]));
  for (let i = -7; i <= 7; i++) line(c, [[x + i * 11.5 * s, y - 128 * s], [x + i * 11.5 * s, y - 54 * s]], 'rgba(60,30,10,.18)', 2.5 * s);
  P(c, box(x - 18 * s, y - 112 * s, 36 * s, 62 * s, 2), '#3d281a'); P(c, box(x + 40 * s, y - 106 * s, 30 * s, 28 * s, 2), '#4a3222');
  line(c, [[x - 30 * s, y + 4], [x - 12 * s, y - 50 * s]], shade(wall, -0.4), 5 * s); line(c, [[x - 4 * s, y + 4], [x + 14 * s, y - 50 * s]], shade(wall, -0.4), 5 * s);
  for (let i = 1; i < 4; i++) line(c, [[x + (-30 + i * 4.5) * s, y + (4 - i * 13.5) * s], [x + (-4 + i * 4.5) * s, y + (4 - i * 13.5) * s]], shade(wall, -0.4), 4 * s);
  for (let i = 0; i < 4; i++) {
    const w0 = (126 - i * 27) * s, w1 = (104 - i * 29) * s, y0 = y - (122 + i * 24) * s, y1 = y0 - 30 * s;
    P(c, (c) => { c.moveTo(x - w1, y1); c.lineTo(x + w1, y1); c.lineTo(x + w0, y0); for (let j = 12; j >= -12; j--) c.lineTo(x + (j / 12) * w0, y0 + (j % 2 ? 9 : 0) * s); c.closePath(); }, i % 2 ? shade(roof, 0.12) : roof, { sa: 0.14 });
  }
  line(c, [[x - 24 * s, y - 218 * s], [x + 24 * s, y - 218 * s]], shade(roof, -0.3), 8 * s);
}

const CACHE = new Map();
function cached(key, make) { if (!CACHE.has(key)) CACHE.set(key, make()); return CACHE.get(key); }
// ฉากไกล: ภูเขา แนวไม้ ตาล บ้าน (วาดครั้งเดียว เบลอนิดให้ดูลึก)
function farLayer(mood, huts) {
  return cached(`far-${mood}-${huts}`, () => {
    const M = MOOD[mood], sharp = canvas(1720, 720), c = sharp.getContext('2d'), hz = 660; c.translate(320, 0);
    const ridge = (pts, fill) => { c.beginPath(); c.moveTo(-320, hz); c.lineTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i += 2) c.quadraticCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); c.lineTo(1400, hz); c.closePath(); c.fillStyle = fill; c.fill(); };
    ridge([[-320, 520], [-60, 330], [200, 500], [520, 190], [850, 480], [1130, 340], [1400, 540]], vgrad(c, 200, hz, [M.mt[0], shade(M.mt[0], mood === 'night' ? -0.1 : 0.45)]));
    c.save(); c.globalAlpha = 0.35; line(c, [[520, 268], [470, 380], [380, 470]], '#fff', 10); line(c, [[525, 270], [610, 390], [720, 470]], shade(M.mt[0], -0.35), 12); c.restore();
    ridge([[-320, 590], [-40, 470], [240, 600], [600, 520], [900, 610], [1160, 490], [1400, 600]], vgrad(c, 470, hz, [M.mt[1], shade(M.mt[1], mood === 'night' ? -0.15 : 0.3)]));
    const R = rng(21);
    for (let i = 0; i < 24; i++) palm(c, -300 + i * 72 + R() * 40, hz - 14, 130 + R() * 110, shade(M.palm, mood === 'night' ? 0.08 : 0.28), -30 + R() * 60, 0);
    c.fillStyle = vgrad(c, 400, hz, ['rgba(0,0,0,0)', M.haze]); c.globalAlpha = 0.55; c.fillRect(-320, 400, 1720, hz - 400); c.globalAlpha = 1;
    for (let i = 0; i < 150; i++) { const x = -320 + i * 11.6 + R() * 14, y = hz - 6 - R() * 30; c.beginPath(); ell(x, y, 16 + R() * 18, 12 + R() * 14)(c); c.fillStyle = shade(M.palm, -0.16 + R() * 0.3); c.fill(); }
    for (let i = 0; i < 9; i++) palm(c, -260 + i * 195 + R() * 70, hz - 4, 190 + R() * 160, M.palm, -50 + R() * 100, 0);
    if (huts) { const night = mood === 'night', wall = night ? '#232c4a' : '#bb9a6c', roof = night ? '#1a2038' : '#8d6a3e'; hut(c, 130, hz - 2, 0.84, wall, roof); hut(c, 330, hz - 6, 0.48, wall, roof); hut(c, 905, hz - 4, 0.64, wall, roof); if (night) [[162, hz - 72], [920, hz - 58]].forEach(([x, y]) => { glow(c, x, y, 60, 'rgba(255,170,60,.8)'); c.fillStyle = '#ffc766'; c.fillRect(x - 8, y - 8, 16, 16); }); }
    P(c, (c) => { c.moveTo(-320, hz - 6); for (let x = -320; x <= 1400; x += 80) c.quadraticCurveTo(x + 40, hz - 18 + 8 * Math.sin(x), x + 80, hz - 6); c.lineTo(1400, hz + 8); c.lineTo(-320, hz + 8); }, shade(M.ground[1], mood === 'night' ? 0 : 0.12), { shadow: false });
    const soft = canvas(1720, 720), s = soft.getContext('2d'); s.filter = 'blur(1.6px)'; s.drawImage(sharp, 0, 0); return soft;
  });
}

function treeSprite(mood) {
  return cached(`tree-${mood}`, () => {
    const M = MOOD[mood], k = 1.25, cv = canvas(900 * k, 900 * k), c = cv.getContext('2d'); c.scale(k, k); c.translate(450, 860);
    const trunk = mood === 'night' ? '#131a2e' : mood === 'evening' ? '#3d2820' : '#6a4a34';
    P(c, (c) => { c.moveTo(-70, 12); c.quadraticCurveTo(-24, -30, -22, -170); c.quadraticCurveTo(-30, -300, -150, -430); c.lineTo(-118, -452); c.quadraticCurveTo(-40, -380, -4, -360); c.quadraticCurveTo(-6, -470, 40, -560); c.lineTo(70, -548); c.quadraticCurveTo(40, -450, 36, -372); c.quadraticCurveTo(90, -420, 180, -460); c.lineTo(194, -432); c.quadraticCurveTo(60, -330, 34, -200); c.quadraticCurveTo(28, -50, 82, 12); c.closePath(); }, lgrad(c, -60, 0, 60, 0, [shade(trunk, 0.2), trunk, shade(trunk, -0.4)]));
    const R = rng(17);
    for (let i = 0; i < 22; i++) { const x = -24 + R() * 48, y = -20 - R() * 320; line(c, [[x, y], [x + 5, y - 24], [x - 2, y - 52]], 'rgba(30,12,4,.35)', 3); }
    const clumps = [[-210, -480, 120], [210, -500, 125], [-60, -470, 130], [90, -520, 150], [-270, -560, 105], [280, -590, 100], [-150, -600, 150], [60, -660, 165], [200, -650, 130], [-60, -720, 135], [-210, -660, 110], [100, -760, 105]];
    clumps.forEach(([x, y, r], i) => {
      const base = M.leaf[i < 4 ? 0 : 1];
      P(c, (c) => { for (let j = 0; j < 11; j++) { const a = j / 11 * TAU; ell(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.42, r * 0.38, r * 0.3)(c); } ell(x, y, r * 0.82, r * 0.55)(c); }, rgrad(c, x - r * 0.35, y - r * 0.5, 4, r * 1.35, [shade(M.leaf[2], mood === 'night' ? 0 : 0.08), base, shade(M.leaf[0], -0.28)]), { sa: 0.24, sy: 14, edge: false });
      for (let j = 0; j < 55; j++) { const a = R() * TAU, d = Math.sqrt(R()), lx = x + Math.cos(a) * d * r * 0.92, ly = y + Math.sin(a) * d * r * 0.6, top = ly < y - r * 0.08; c.beginPath(); ell(lx, ly, 13, 6.5, -0.7 + R() * 1.4)(c); c.fillStyle = top ? (R() > 0.4 ? M.leaf[2] : M.leaf[1]) : M.leaf[0]; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; }
    });
    return cv;
  });
}
// x,y = โคนต้น
function bigTree(c, x, y, s, mood, t) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 0.9) * 0.006); c.scale(s, s); c.drawImage(treeSprite(mood), -450, -860, 900, 900); c.restore();
}
function water(c, y0, y1, mood, t, speed = 1, reflect = null) {
  const M = MOOD[mood];
  c.fillStyle = vgrad(c, y0, y1, M.water); c.fillRect(-300, y0, W + 600, y1 - y0);
  if (reflect) {
    // เงาสะท้อนฝั่งไกล ตัดเป็นแถบให้ไหวตามคลื่น
    c.save(); c.globalAlpha *= 0.3;
    for (let i = 0; i < 34; i++) { const sh = 12, sy = 660 - (i + 1) * sh * 0.95, dx = Math.sin(t * 2.2 + i * 0.7) * (2 + i * 0.5); c.save(); c.translate(-320 + dx, y0 + i * sh * 0.82); c.scale(1, -1); c.drawImage(reflect, 0, sy, 1720, sh, 0, -sh * 0.86, 1720, sh * 0.9); c.restore(); c.globalAlpha *= 0.955; }
    c.restore();
  }
  const rim = mood === 'night' ? 'rgba(170,190,255,' : 'rgba(255,246,220,', ra = mood === 'night' ? 0.12 : mood === 'evening' ? 0.26 : 0.42;
  c.fillStyle = vgrad(c, y0 - 4, y0 + 90, [rim + ra + ')', rim + '0)']); c.fillRect(-300, y0, W + 600, 90);
  const R = rng(5);
  for (let i = 0; i < 120; i++) {
    const yy = y0 + 12 + Math.pow(R(), 1.35) * (y1 - y0 - 24), depth = (yy - y0) / (y1 - y0);
    const w = 26 + 170 * depth * (0.4 + R()), x = ((R() * 1600 + t * speed * (16 + 64 * depth)) % 1600) - 260, bend = 4 + 8 * depth + 3 * Math.sin(t * 2 + i);
    line(c, [[x, yy + 4], [x + w / 2, yy + 4 + bend * 0.5], [x + w, yy + 4]], `rgba(8,34,50,${0.1 + 0.12 * R()})`, 3 + 6 * depth);
    line(c, [[x, yy], [x + w / 2, yy - bend], [x + w, yy]], `rgba(255,242,215,${0.14 + 0.24 * R()})`, 2 + 3.5 * depth);
  }
  twinkle(c, t, 13, 18, 80, y0 + 20, 920, Math.min(520, y1 - y0), 9);
}
function landscape(c, mood, t, o = {}) {
  const { horizon = 820, river = true, tree = true, huts = true } = o;
  const M = MOOD[mood];
  c.fillStyle = vgrad(c, -100, horizon, M.sky); c.fillRect(-300, -600, W + 600, horizon + 620);
  if (mood === 'night') { const R = rng(3); for (let i = 0; i < 130; i++) sparkle(c, R() * W, R() * horizon * 0.82, 3 + R() * 7, 0.3 + 0.6 * Math.abs(Math.sin(t * (0.5 + R()) + i))); glow(c, 230, 250, 330, 'rgba(180,200,255,.4)'); P(c, ell(230, 250, 76, 76), rgrad(c, 205, 225, 5, 100, ['#ffffff', '#e4e8ff', '#aab4de']), { edge: false }); [[200, 230, 15], [256, 268, 21], [236, 212, 9]].forEach(([x, y, r]) => { c.beginPath(); ell(x, y, r, r)(c); c.fillStyle = 'rgba(130,145,200,.35)'; c.fill(); }); }
  if (mood === 'dawn' || mood === 'evening') {
    const sy = mood === 'dawn' ? horizon - 300 : horizon - 230, sx = 790; glow(c, sx, sy, 560, 'rgba(255,190,90,.55)');
    c.save(); c.translate(sx, sy); c.rotate(t * 0.04); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 18; i++) { c.rotate(TAU / 18); c.fillStyle = 'rgba(255,214,140,.07)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-52, -760); c.lineTo(52, -760); c.fill(); } c.restore();
    P(c, ell(sx, sy, 100, 100), rgrad(c, sx - 20, sy - 20, 5, 120, mood === 'dawn' ? ['#ffffff', '#fff2bd', '#ffd57a'] : ['#fff0b8', '#ffc466', '#f08a3c']), { shadow: false });
  } else if (mood === 'day') glow(c, 900, 90, 620, 'rgba(255,244,200,.45)');
  [[40, 270, 1.35, 10], [640, 130, 1.1, 15], [900, 440, 0.72, 6], [270, 520, 0.55, 12], [420, 40, 0.8, 8]].forEach(([x, y, s, v]) => cloud(c, ((x + t * v + 400) % 1700) - 380, y + (horizon - 820) * 0.6, s, M.cloud));
  const far = farLayer(mood, huts);
  c.drawImage(far, -320, horizon - 660);
  if (river) water(c, horizon + 6, H + 200, mood, t, 1, far);
  if (tree) bigTree(c, 1040, horizon + 170, 0.98, mood, t);
}
function bank(c, y, mood, t, o = {}) {
  const { from = -300, to = W + 300 } = o;
  const M = MOOD[mood];
  const edge = (dy) => (c) => { c.moveTo(from, y + 26 + dy); for (let x = from; x <= to; x += 90) c.quadraticCurveTo(x + 45, y - 16 + 14 * Math.sin(x * 0.021) + dy, x + 90, y + 6 * Math.sin(x * 0.013) + dy); c.lineTo(to + 90, H + 300); c.lineTo(from, H + 300); };
  P(c, edge(-16), { day: '#7a5734', dawn: '#7c6034', evening: '#583824', night: '#202a42' }[mood], { sy: -10, sa: 0.25, edge: mood !== 'night' });
  P(c, edge(8), vgrad(c, y, y + 700, M.ground), { sy: -3, sa: 0.12 });
  groundDetail(c, from, y + 30, to - from, H + 120 - y, mood, t, 31);
}
// กอหญ้า ก้อนกรวด ดอกหญ้า บนพื้น
function groundDetail(c, x0, y0, w, h, mood, t, seed = 31, n = 120) {
  const M = MOOD[mood], R = rng(seed);
  for (let i = 0; i < 26; i++) { const x = x0 + R() * w, y = y0 + R() * h * 0.9, s = 0.5 + (y - y0) / 600; c.beginPath(); ell(x, y, 20 * s * (0.5 + R()), 8 * s)(c); c.fillStyle = 'rgba(40,24,10,.2)'; c.fill(); c.beginPath(); ell(x - 2, y - 4 * s, 15 * s * (0.4 + R()), 6 * s)(c); c.fillStyle = 'rgba(255,235,190,.18)'; c.fill(); }
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * w, yy = y0 + Math.pow(R(), 1.15) * h, s = 0.55 + (yy - y0) / 520, sw = Math.sin(t * 1.3 + i) * 4;
    for (let k = -2; k <= 2; k++) line(c, [[x + k * 6 * s, yy], [x + k * 9 * s, yy - 18 * s], [x + k * 18 * s + sw, yy - (36 - Math.abs(k) * 6) * s]], k % 2 ? M.leaf[1] : M.leaf[0], 4 * s);
    if (i % 17 === 0 && mood !== 'night') { c.beginPath(); ell(x + 18 * s, yy - 30 * s, 5 * s, 5 * s)(c); c.fillStyle = i % 2 ? '#ffe27a' : '#f7f0f8'; c.fill(); }
  }
}
function reeds(c, x, y, s, t, color = '#47612c') {
  for (let i = 0; i < 11; i++) {
    const dx = (i - 5) * 17 * s, sw = Math.sin(t * 1.4 + i) * 10 * s, tip = [x + dx * 1.7 + sw, y - (160 + (i % 3) * 46) * s];
    line(c, [[x + dx + 4, y + 6], [x + dx * 1.3 + 4, y - 90 * s + 6], [tip[0] + 4, tip[1] + 6]], 'rgba(20,12,4,.18)', 10 * s);
    line(c, [[x + dx, y], [x + dx * 1.3, y - 90 * s], tip], i % 2 ? color : shade(color, 0.18), 10 * s);
    if (i % 3 === 0) { P(c, ell(tip[0], tip[1] - 18 * s, 10 * s, 32 * s), rgrad(c, tip[0] - 4 * s, tip[1] - 28 * s, 1, 34 * s, ['#b07a48', '#6e4527', '#3f2414']), { sa: 0.15 }); line(c, [[tip[0], tip[1] - 50 * s], [tip[0], tip[1] - 66 * s]], color, 3 * s); }
  }
}
function lotus(c, x, y, s, t) {
  const pad = (px, py, rx) => { P(c, (c) => { c.moveTo(px, py); c.ellipse(px, py, rx, rx * 0.3, 0, 0.35, TAU + 0.05); c.closePath(); }, rgrad(c, px - rx * 0.3, py - rx * 0.1, 3, rx * 1.1, ['#83b45a', '#4e8040', '#2f5a30'])); for (let i = 0; i < 5; i++) { const a = 0.9 + i * 1.15; line(c, [[px, py], [px + Math.cos(a) * rx * 0.82, py + Math.sin(a) * rx * 0.24]], 'rgba(220,245,180,.28)', 3 * s); } };
  pad(x, y, 84 * s); pad(x + 108 * s, y + 24 * s, 58 * s); pad(x - 88 * s, y + 30 * s, 44 * s);
  const by = y - 22 * s + Math.sin(t * 1.5 + x) * 3;
  [-2.4, 2.4, -1.6, 1.6, -0.8, 0.8, 0].forEach((i, j) => P(c, (c) => { const a = i * 0.34, bx = x + i * 9 * s, len = (62 - Math.abs(i) * 7) * s; const tx = bx + Math.sin(a) * len, ty = by + 12 * s - Math.cos(a) * len; c.moveTo(bx, by + 18 * s); c.quadraticCurveTo(bx - 22 * s + Math.sin(a) * 20 * s, by - 12 * s, tx, ty); c.quadraticCurveTo(bx + 22 * s + Math.sin(a) * 20 * s, by - 12 * s, bx, by + 18 * s); }, vgrad(c, by - 55 * s, by + 18 * s, j > 3 ? ['#ee8aa4', '#fbd0d8', '#fff0ee'] : ['#d96a8c', '#f2aab8', '#fbdcdc']), { sa: 0.14 }));
}
function birds(c, t, y, color = 'rgba(40,30,30,.65)') {
  for (let i = 0; i < 4; i++) { const x = ((t * 55 + i * 130) % 1400) - 160, yy = y + i * 34 + Math.sin(t * 2 + i) * 10, f = Math.sin(t * 9 + i * 2) * 13; line(c, [[x - 26, yy - f], [x - 10, yy - 8 - f * 0.2], [x, yy]], color, 5); line(c, [[x, yy], [x + 10, yy - 8 - f * 0.2], [x + 26, yy - f]], color, 5); }
}
function duck(c, x, y, s, t, face = 1) {
  c.save(); c.translate(x + Math.sin(t * 0.8 + x) * 14, y + Math.sin(t * 3 + x) * 3); c.scale(s * face, s);
  line(c, [[-60, 12], [0, 20], [64, 12]], 'rgba(255,248,225,.55)', 5); line(c, [[-84, 24], [0, 34], [80, 24]], 'rgba(255,248,225,.3)', 4);
  P(c, (c) => { c.moveTo(-52, -26); c.quadraticCurveTo(-40, 14, 8, 12); c.quadraticCurveTo(48, 10, 44, -20); c.quadraticCurveTo(10, -34, -20, -18); c.quadraticCurveTo(-36, -16, -52, -26); }, vgrad(c, -34, 14, ['#ffffff', '#f2ecdd', '#c9bfa8']));
  P(c, (c) => { c.moveTo(24, -18); c.quadraticCurveTo(16, -48, 34, -58); c.quadraticCurveTo(56, -64, 56, -44); c.quadraticCurveTo(42, -40, 44, -18); }, '#faf6ea', { sa: 0.1 });
  P(c, poly([[52, -50], [74, -44], [52, -39]]), '#ee9a28', { sa: 0.1 }); c.beginPath(); ell(44, -50, 3.5, 3.5)(c); c.fillStyle = '#1b1208'; c.fill();
  line(c, [[-30, -10], [-6, 0], [22, -8]], 'rgba(120,105,80,.5)', 4); c.restore();
}
// ใบไม้ฉากหน้าเบลอ ให้ภาพมีระยะลึก (วาดในพิกัดจอ)
function foregroundSprite(mood, side) {
  return cached(`fg-${mood}-${side}`, () => {
    const M = MOOD[mood], sharp = canvas(620, 720), c = sharp.getContext('2d'), R = rng(side > 0 ? 77 : 88);
    const bx = side > 0 ? 560 : 60;
    for (let i = 0; i < 16; i++) { const x = bx + (R() - 0.5) * 220, tx = x - side * (R() * 270 - 40), ty = 180 + R() * 330; line(c, [[x, 740], [(x + tx) / 2 + side * 40, ty + 180], [tx, ty]], shade(M.leaf[i % 2], -0.32), 9 + R() * 9); }
    for (let i = 0; i < 9; i++) { const x = bx + (R() - 0.5) * 330 - side * 40, y = 430 + R() * 260, a = -1.57 - side * (0.2 + R() * 1.1), L = 150 + R() * 150; c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.45, -L * 0.34, L, 0); c.quadraticCurveTo(L * 0.45, L * 0.34, 0, 0); c.fillStyle = lgrad(c, 0, -L * 0.3, 0, L * 0.3, [shade(M.leaf[1], -0.15), shade(M.leaf[0], -0.45)]); c.fill(); line(c, [[0, 0], [L * 0.9, 0]], 'rgba(220,240,170,.18)', 5); c.restore(); }
    const soft = canvas(620, 720), s = soft.getContext('2d'); s.filter = 'blur(7px)'; s.drawImage(sharp, 0, 0); return soft;
  });
}
function foreground(c, mood, t) {
  [-1, 1].forEach((side) => { c.save(); c.translate(side > 0 ? 1120 : -40, 1980); c.rotate(Math.sin(t * 1.1 + side) * 0.014); c.drawImage(foregroundSprite(mood, side), side > 0 ? -560 : -60, -660); c.restore(); });
}
function lightShafts(c, t, color = '255,238,190', alpha = 1) {
  c.save(); c.globalCompositeOperation = 'screen';
  [[980, 0.52, 150, 0.1], [1180, 0.62, 90, 0.13], [720, 0.46, 70, 0.08], [1330, 0.7, 180, 0.07]].forEach(([x, a, w, k], i) => { const al = k * alpha * (0.75 + 0.25 * Math.sin(t * 0.8 + i * 2)); c.save(); c.translate(x, -160); c.rotate(a); c.fillStyle = lgrad(c, 0, 0, 0, 1800, [`rgba(${color},${al})`, `rgba(${color},0)`]); c.beginPath(); c.moveTo(-w * 0.3, 0); c.lineTo(w * 0.3, 0); c.lineTo(w, 1800); c.lineTo(-w, 1800); c.fill(); c.restore(); });
  c.restore();
}

// ---------- เชือกและด้าย ----------
function rope(c, a, b, sag = 40, lw = 14) {
  if (lw <= 0.5) return;
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag], w = lw * 1.25;
  line(c, [[a[0] + 6, a[1] + 12], [m[0] + 6, m[1] + 12], [b[0] + 6, b[1] + 12]], 'rgba(30,12,6,.2)', w);
  line(c, [a, m, b], '#6e4a22', w); line(c, [[a[0], a[1] - w * 0.08], [m[0], m[1] - w * 0.08], [b[0], b[1] - w * 0.08]], '#c69a5a', w * 0.74);
  c.save(); c.setLineDash([4, w * 0.8]); line(c, [a, m, b], '#7c5528', w * 0.72, 'butt'); c.setLineDash([]); line(c, [[a[0] - 1, a[1] - w * 0.24], [m[0] - 1, m[1] - w * 0.24], [b[0] - 1, b[1] - w * 0.24]], 'rgba(255,232,180,.65)', w * 0.18); c.restore();
}
function thread(c, pts, t, alpha = 1) {
  c.save(); c.globalAlpha *= alpha; const k = Math.hypot(c.getTransform().a, c.getTransform().b); c.shadowColor = '#ffe9a0'; c.shadowBlur = (30 + 10 * Math.sin(t * 5)) * k;
  line(c, pts, '#fffaf0', 8); line(c, pts, '#ffffff', 3); c.restore();
}

// ---------- ตัวละคร ----------
function vol(c, path, base, cx, cy, r, o = {}) {
  P(c, path, rgrad(c, cx - r * 0.42, cy - r * 0.5, r * 0.05, r * 1.4, [[0, shade(base, 0.34)], [0.42, base], [1, shade(base, -0.4)]]), { sa: 0.17, edge: o.edge ?? true, ...o });
}
function limb(c, pts, color, lw) {
  const move = (dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);
  line(c, move(5, 8), 'rgba(30,10,4,.18)', lw + 2);
  line(c, pts, shade(color, -0.34), lw);
  line(c, move(-lw * 0.07, -lw * 0.08), color, lw * 0.76);
  line(c, move(-lw * 0.17, -lw * 0.17), shade(color, 0.26), lw * 0.28);
}
function hand(c, x, y, skin, r = 15) {
  vol(c, ell(x, y, r, r * 0.92), skin, x, y, r); vol(c, ell(x + r * 0.45, y - r * 0.62, r * 0.36, r * 0.52, 0.5), skin, x + r * 0.4, y - r * 0.6, r * 0.5);
  line(c, [[x + r * 0.25, y + r * 0.1], [x + r * 0.9, y + r * 0.22]], 'rgba(80,35,15,.35)', 2.5);
}
// x,y = จุดกลางระหว่างเท้า
function villager(c, o) {
  const { x, y, s = 1, face = 1, t = 0, seed = 1, skin = '#b97c4f', hair = 'short', shirt = null, pants = '#3f5f6b', sash = '#c0433a', pose = 'stand', mouth = 'flat', hat = null, sweat = false, alpha = 1, lean = null, eyes = 'half', old = false, robe = false, child = false, wrinkle = false } = o;
  c.save(); c.globalAlpha *= alpha; const ga = c.globalAlpha; c.translate(x, y); c.scale(s * face, s);
  const bob = Math.sin(t * 2.4 + seed) * 2.5;
  const rot = lean !== null ? lean : pose === 'pull' ? -0.26 + 0.07 * Math.sin(t * 7 + seed) : pose === 'fall' ? -1.25 : 0;
  const sit = pose === 'tired' || pose === 'kneel' || pose === 'sit' ? 46 : 0;
  c.fillStyle = rgrad(c, 0, 8, 4, 108, ['rgba(25,10,4,.45)', 'rgba(25,10,4,0)']); c.save(); c.translate(0, 8); c.scale(1, 0.24); c.translate(0, -8); c.beginPath(); c.arc(0, 8, 108, 0, TAU); c.fill(); c.restore();
  if (pose === 'fall') c.translate(30, -34);
  c.rotate(rot);
  // ขาและเท้า
  const step = pose === 'walk' ? Math.sin(t * 9 + seed) * 22 : pose === 'run' ? Math.sin(t * 14 + seed) * 38 : 0;
  const legC = o.legColor || skin;
  const foot = (fx, fy) => { if (o.shoeColor) { vol(c, ell(fx + 4, fy - 2, 28, 15), o.shoeColor, fx, fy, 26); return; } vol(c, ell(fx, fy, 23, 12), skin, fx, fy, 22); [8, 14, 19].forEach((d) => line(c, [[fx + d, fy - 1], [fx + d + 1, fy + 7]], 'rgba(80,35,15,.35)', 2.2)); };
  if (sit) { vol(c, ell(24, -17, 58, 23), pants, 24, -17, 56); vol(c, ell(-24, -12, 46, 19), pants, -24, -12, 44); foot(74, -8); line(c, [[-20, -26], [14, -10], [60, -18]], shade(pants, -0.35), 4); }
  else {
    const spread = pose === 'pull' ? 30 : 17;
    const gait = pose === 'walk' ? t * 9 + seed : pose === 'run' ? t * 14 + seed : null;
    [[-1, -spread - step], [1, spread + step]].forEach(([side, fx]) => {
      const up = gait === null ? 0 : Math.max(0, side * Math.cos(gait)) * (pose === 'run' ? 34 : 20);
      limb(c, [[side * 14, -64], [(side * 14 + fx) / 2 + up * 0.7, -37 - up * 0.5], [fx, -10 - up]], legC, o.legColor ? 34 : 28); foot(fx + 8, -7 - up);
    });
  }
  c.translate(0, sit + bob);
  // ลำตัวถ่ายน้ำหนัก / โน้มตอนเดิน
  const sway = pose === 'walk' ? 0.05 + Math.sin(t * 18 + seed) * 0.015 : pose === 'run' ? 0.16 : Math.sin(t * 1.7 + seed) * 0.035;
  c.translate(0, -64); c.rotate(sway); c.translate(0, 64);
  if (o.behind) o.behind(c, t);
  let hands = {
    stand: [[-52, -78], [52, -78]], walk: [[-48 + step, -80], [48 - step, -80]], pull: [[74, -112], [92, -104]], wai: [[8, -104], [18, -102]],
    kneel: [[8, -102], [18, -100]], tired: [[-30, -54], [52, -58]], fall: [[-76, -180], [86, -176]], cheer: [[-78, -200], [80, -204]], point: [[-48, -82], [104, -148]], carry: [[36, -96], [66, -96]], calm: [[-6, -84], [20, -82]], halt: [[-54, -84], [112, -188]], cling: [[36, -306], [66, -292]],
    sit: [[-14, -72], [34, -70]], run: [[-58 + step, -96], [58 - step, -96]], wave: [[-52, -78], [96 + Math.sin(t * 8) * 16, -236]],
    think: [[-6, -92], [46, -138]], hold: [[-50, -80], [86, -120]], shock: [[-84, -150], [90, -150]], plead: [[30, -122], [44, -118]],
  }[pose].map(([hx, hy_]) => [hx, hy_ + (child && (pose === 'wai' || pose === 'kneel') ? 24 : 0)]);
  // ยืนพูด: สลับท่ามืออย่างนุ่มนวลทุก 1.6 วินาที
  if (pose === 'stand' && !robe) {
    const G = [[[-52, -78], [52, -78]], [[-54, -82], [90, -148]], [[-88, -132], [88, -132]], [[-50, -80], [46, -134]], [[-92, -150], [54, -86]]];
    const k = t / 1.6 + seed, n = Math.floor(k), u = Math.min(1, (k - n) / 0.3), e = u * u * (3 - 2 * u);
    const a = G[(n + G.length - 1) % G.length], b = G[n % G.length];
    hands = a.map((h, i) => [h[0] + (b[i][0] - h[0]) * e, h[1] + (b[i][1] - h[1]) * e + Math.sin(t * 5 + i * 2) * 5]);
  }
  const sleeve = (sx, h, dx) => { const mid = [(h[0] + sx) / 2 + dx, (h[1] - 132) / 2 + 14]; limb(c, [[sx, -132], mid, h], skin, 25); if (shirt) limb(c, [[sx, -134], [(sx + mid[0]) / 2, (mid[1] - 134) / 2 + 2], [(sx + mid[0] * 2 + h[0]) / 4, (-134 + mid[1] * 2 + h[1]) / 4]], shirt, 30); if (o.sleeveColor) limb(c, [[sx, -134], mid, h], o.sleeveColor, 31); };
  sleeve(-30, hands[0], -10); hand(c, hands[0][0], hands[0][1], skin, 13);
  // คอ ลำตัว ผ้านุ่ง
  limb(c, [[2, -150], [4, -178]], skin, 34);
  const body = shirt || skin;
  vol(c, (c) => { c.moveTo(-40, -148); c.quadraticCurveTo(0, -165, 40, -148); c.quadraticCurveTo(56, -108, 42, -64); c.lineTo(-42, -64); c.quadraticCurveTo(-54, -106, -40, -148); }, body, 0, -108, 62);
  if (shirt) { line(c, [[-10, -156], [4, -134], [18, -156]], shade(shirt, -0.4), 5); line(c, [[4, -134], [5, -86]], shade(shirt, -0.32), 4); [-120, -102].forEach((by) => { c.beginPath(); ell(9, by, 3.5, 3.5)(c); c.fillStyle = shade(shirt, 0.55); c.fill(); }); }
  else { line(c, [[-26, -124], [-6, -113], [8, -122]], 'rgba(80,35,15,.3)', 3.5); line(c, [[8, -122], [26, -113], [36, -124]], 'rgba(80,35,15,.3)', 3.5); }
  if (o.belt) { vol(c, poly([[-44, -82], [44, -82], [40, -48], [8, -46], [0, -60], [-8, -46], [-40, -48]]), pants, 0, -64, 52); vol(c, box(-43, -86, 86, 11, 5), o.belt, 0, -80, 46); vol(c, box(-8, -87, 16, 13, 3), '#d8c078', 0, -81, 10); } else {
  vol(c, poly([[-46, -82], [46, -82], [42, -36], [9, -42], [0, -58], [-9, -42], [-44, -36]]), pants, 0, -60, 56);
  [-26, -2, 24].forEach((fx, i) => line(c, [[fx, -72], [fx + (i - 1) * 7, -56], [fx + (i - 1) * 10, -44]], shade(pants, -0.34), 3.5));
  vol(c, box(-46, -89, 92, 17, 7), sash, 0, -80, 52); vol(c, poly([[16, -80], [34, -78], [38, -44], [26, -50], [17, -42]]), sash, 26, -62, 26); }
  if (robe) {
    // สบงยาวและจีวรพาดไหล่
    vol(c, poly([[-47, -84], [47, -84], [42, -20], [-42, -20]]), pants, 0, -55, 60);
    [-24, 0, 24].forEach((fx) => line(c, [[fx, -76], [fx + 3, -26]], shade(pants, -0.34), 3.5));
    vol(c, (c) => { c.moveTo(-42, -150); c.quadraticCurveTo(-12, -162, 6, -150); c.quadraticCurveTo(34, -112, 48, -90); c.lineTo(42, -62); c.lineTo(-42, -62); c.quadraticCurveTo(-56, -108, -42, -150); }, sash, -8, -112, 66);
    line(c, [[-4, -152], [24, -112], [44, -88]], shade(sash, -0.35), 5); line(c, [[-30, -140], [-10, -100], [-8, -66]], shade(sash, -0.3), 4);
  }
  if (o.bodyDeco) o.bodyDeco(c, t);
  // แขนหน้า
  sleeve(42, hands[1], 8); if (o.held) o.held(c, hands[1][0], hands[1][1], t); hand(c, hands[1][0], hands[1][1], o.gloveColor || skin, 15);
  // หัว
  const hy = -224 + (pose === 'tired' ? 22 : 0) + (child ? 2 : 0);
  c.save(); c.translate(0, hy); c.rotate(pose === 'tired' ? 0.22 : Math.sin(t * 1.3 + seed) * 0.05 + Math.sin(t * 3.4 + seed) * 0.03); c.scale(child ? 1.36 : 1.14, child ? 1.3 : 1.08);
  const hc = o.hairColor || (old ? '#ddd8cc' : '#2b1f1c');
  if (hair === 'bun') vol(c, ell(-9, -2, 75, 85), hc, -9, -2, 80);
  if (hair === 'long') vol(c, (c) => { c.moveTo(0, -86); c.bezierCurveTo(74, -88, 78, -10, 72, 34); c.quadraticCurveTo(78, 76, 54, 94); c.quadraticCurveTo(20, 80, 0, 84); c.quadraticCurveTo(-46, 104, -86, 84); c.quadraticCurveTo(-72, 56, -80, 14); c.bezierCurveTo(-92, -50, -56, -86, 0, -86); }, hc, -12, -8, 98);
  vol(c, (c) => { c.moveTo(0, -78); c.bezierCurveTo(46, -78, 70, -42, 67, -4); c.bezierCurveTo(70, 34, 50, 78, 6, 78); c.bezierCurveTo(-42, 78, -68, 40, -66, -4); c.bezierCurveTo(-68, -46, -44, -78, 0, -78); }, skin, 6, -4, 80);
  // หู
  vol(c, ell(-47, 9, 17, 23, -0.1), skin, -47, 9, 22); line(c, [[-52, -2], [-37, 6], [-47, 22]], shade(skin, -0.45), 4.5); line(c, [[-47, 8], [-41, 12]], shade(skin, -0.3), 3.5);
  const hairShape = (path, cx, cy) => vol(c, path, hc, cx, cy, 70);
  if (hair === 'short') hairShape((c) => { c.moveTo(-65, -18); c.bezierCurveTo(-70, -108, 66, -110, 66, -28); c.quadraticCurveTo(34, -58, -16, -50); c.quadraticCurveTo(-46, -44, -52, -16); c.quadraticCurveTo(-58, -4, -65, -18); }, 0, -56);
  if (hair === 'topknot') { hairShape((c) => { c.moveTo(-54, -50); c.quadraticCurveTo(0, -104, 56, -48); c.quadraticCurveTo(0, -72, -54, -50); }, 0, -66); hairShape(ell(2, -93, 29, 23), 2, -93); line(c, [[-22, -81], [0, -77], [26, -81]], '#efe0b4', 8); [-14, 2, 18].forEach((k) => line(c, [[k, -112], [k * 0.6, -90]], 'rgba(255,225,180,.22)', 3)); }
  if (hair === 'long') { hairShape((c) => { c.moveTo(-70, 22); c.bezierCurveTo(-86, -112, 78, -114, 70, -8); c.quadraticCurveTo(52, -50, 18, -56); c.quadraticCurveTo(-20, -52, -40, -34); c.quadraticCurveTo(-60, -14, -70, 22); }, 0, -56); line(c, [[-36, -68], [0, -84], [40, -70]], 'rgba(255,225,180,.2)', 5); }
  if (hair === 'bun') { hairShape((c) => { c.moveTo(-65, -8); c.bezierCurveTo(-72, -106, 68, -110, 67, -14); c.quadraticCurveTo(38, -64, 6, -60); c.quadraticCurveTo(-40, -56, -65, -8); }, 0, -58); hairShape(ell(-59, -52, 30, 28), -59, -52); line(c, [[-30, -66], [0, -80], [34, -70]], 'rgba(255,225,180,.2)', 5); }
  if (o.hairColor && hair === 'topknot') { [-34, -12, 12, 34].forEach((k) => line(c, [[k - 8, -60 - (34 - Math.abs(k)) * 0.5], [k * 0.5, -80]], 'rgba(90,80,76,.3)', 2.5)); [-14, 2, 18].forEach((k) => line(c, [[k, -110], [k * 0.6, -90]], 'rgba(90,80,76,.32)', 2.5)); }
  if (hair === 'short') line(c, [[-40, -62], [-6, -82], [34, -72]], 'rgba(255,225,180,.2)', 6);
  if (hair === 'bald') { c.beginPath(); ell(-12, -48, 24, 14, -0.4)(c); c.fillStyle = 'rgba(255,236,210,.3)'; c.fill(); }
  if (hat === 'ngob') { vol(c, (c) => { c.moveTo(-100, -42); c.quadraticCurveTo(-40, -84, 0, -140); c.quadraticCurveTo(40, -84, 102, -42); c.quadraticCurveTo(0, -20, -100, -42); }, '#d2a85e', 0, -80, 108); for (let i = -4; i <= 4; i++) line(c, [[i * 2, -134], [i * 23, -40 - (4 - Math.abs(i)) * 2]], 'rgba(90,55,20,.35)', 3); line(c, [[-62, -62], [0, -50], [64, -62]], 'rgba(90,55,20,.4)', 3.5); }
  if (hat === 'cloth') { vol(c, (c) => { c.moveTo(-68, -32); c.bezierCurveTo(-64, -114, 64, -114, 70, -32); c.quadraticCurveTo(0, -60, -68, -32); }, sash, 0, -66, 76); vol(c, ell(-67, -30, 18, 28, 0.5), sash, -67, -30, 28); line(c, [[-46, -58], [6, -82], [52, -62]], shade(sash, -0.35), 5); }
  if (hat === 'chada') {
    // ชฎายอดแหลมสีทองและกรรเจียกจอน
    const g = (y0, y1) => vgrad(c, y0, y1, ['#fff4b0', '#f2b822', '#a86a08']);
    P(c, (c) => { c.moveTo(-58, -2); c.quadraticCurveTo(-104, -26, -96, -88); c.quadraticCurveTo(-74, -54, -50, -44); c.closePath(); }, g(-88, 0));
    [[-52, 60, 26], [-76, 46, 28], [-100, 32, 30], [-124, 20, 32]].forEach(([y, w, h]) => { P(c, (c) => { c.moveTo(-w - 6, y); c.quadraticCurveTo(0, y - 14, w + 6, y); c.lineTo(w * 0.72, y - h); c.quadraticCurveTo(0, y - h - 8, -w * 0.72, y - h); c.closePath(); }, g(y - h, y), { sa: 0.24 }); for (let k = -2; k <= 2; k++) P(c, poly([[k * w / 2.6 - 7, y - 4], [k * w / 2.6, y - 22], [k * w / 2.6 + 7, y - 4]]), '#ffe88a', { shadow: false }); });
    P(c, (c) => { c.moveTo(-14, -154); c.quadraticCurveTo(-4, -196, 22, -248); c.quadraticCurveTo(4, -190, 14, -154); c.closePath(); }, g(-248, -154));
    [-30, 0, 30].forEach((dx) => { c.beginPath(); ell(dx, -60, 6.5, 8)(c); c.fillStyle = '#d8342c'; c.fill(); });
  }
  if (wrinkle) { line(c, [[-16, -58], [14, -64], [46, -57]], 'rgba(80,35,15,.3)', 3.5); line(c, [[-6, -49], [16, -53], [36, -48]], 'rgba(80,35,15,.24)', 3); line(c, [[-22, 16], [-14, 30], [-6, 40]], 'rgba(80,35,15,.26)', 3.5); }
  // แก้ม ตา คิ้ว จมูก ปาก
  c.beginPath(); ell(0, 29, 20, 13)(c); c.fillStyle = rgrad(c, 0, 29, 1, 21, ['rgba(205,70,50,.34)', 'rgba(205,70,50,0)']); c.fill();
  const blink = (t * 0.9 + seed * 0.37) % 3.1 < 0.12;
  const wide = eyes === 'wide';
  [[7, -6, wide ? 19 : 18], [48, -6, wide ? 16 : 15]].forEach(([ex, ey, r]) => {
    if (blink || eyes === 'closed') { line(c, [[ex - r, ey + 2], [ex, ey + 11], [ex + r, ey + 2]], '#33180e', 5.5); return; }
    c.beginPath(); ell(ex, ey + 1, r + 3.5, r + 3.5)(c); c.fillStyle = shade(skin, -0.2); c.globalAlpha = ga * 0.55; c.fill(); c.globalAlpha = ga;
    c.beginPath(); ell(ex, ey, r, r)(c); c.fillStyle = rgrad(c, ex - 3, ey - 1, 2, r * 1.15, [[0, '#ffffff'], [0.7, '#f6eee0'], [1, '#cdbba4']]); c.fill();
    const px = ex + r * 0.24, py = ey + (eyes === 'half' ? r * 0.2 : 0), pr = r * (wide ? 0.34 : 0.43);
    c.beginPath(); ell(px, py, pr, pr)(c); c.fillStyle = '#190c07'; c.fill(); c.beginPath(); ell(px - pr * 0.34, py - pr * 0.36, pr * 0.3, pr * 0.3)(c); c.fillStyle = '#fff'; c.fill();
    if (eyes === 'half') { c.beginPath(); c.arc(ex, ey, r + 2, Math.PI * 1.0, Math.PI * 2.0); c.closePath(); c.fillStyle = vgrad(c, ey - r, ey, [shade(skin, 0.14), shade(skin, -0.08)]); c.fill(); line(c, [[ex - r - 1, ey], [ex, ey - 3], [ex + r + 1, ey - 1]], '#33180e', 4.5); }
    else line(c, [[ex - r, ey - 5], [ex, ey - r - 5], [ex + r, ey - 5]], '#33180e', 4);
    line(c, [[ex - r * 0.7, ey + r + 2], [ex, ey + r + 5], [ex + r * 0.7, ey + r + 1]], 'rgba(80,35,15,.28)', 2.5);
  });
  const up = mouth === 'open' || wide ? 10 : 0, sad = mouth === 'sad' ? 8 : 0;
  const mad = o.brow === 'angry' ? 11 : 0;
  line(c, [[-9, -33 - up + sad * 0.4 - mad * 0.5], [7, -39 - up + mad * 0.2], [23, -34 - up - sad + mad]], old ? '#efece4' : o.hairColor ? mix(o.hairColor, '#2b140c', 0.15) : '#2b140c', old ? 8 : 6);
  line(c, [[37, -33 - up - sad + mad], [50, -37 - up + mad * 0.2], [61, -30 - up + sad * 0.4 - mad * 0.5]], old ? '#efece4' : o.hairColor ? mix(o.hairColor, '#2b140c', 0.15) : '#2b140c', old ? 8 : 5.5);
  vol(c, (c) => { c.moveTo(31, 4); c.quadraticCurveTo(42, 4, 52, 17); c.quadraticCurveTo(56, 28, 42, 28); c.quadraticCurveTo(29, 27, 31, 4); }, skin, 40, 18, 18, { shadow: false, edge: false });
  line(c, [[34, 25], [40, 28], [47, 26]], shade(skin, -0.45), 3.5); c.beginPath(); ell(38, 15, 4, 5)(c); c.fillStyle = 'rgba(255,236,206,.55)'; c.fill();
  if (mouth === 'open') { P(c, ell(25, 48, 15, 18), '#4e150f', { shadow: false }); c.beginPath(); ell(25, 58, 10, 7)(c); c.fillStyle = '#c4564a'; c.fill(); line(c, [[15, 37], [25, 34], [36, 37]], '#f4ead8', 4); }
  else if (mouth === 'smile') { P(c, (c) => { c.moveTo(6, 40); c.quadraticCurveTo(28, 48, 50, 38); c.quadraticCurveTo(30, 72, 6, 40); }, '#5c1c14', { shadow: false }); line(c, [[12, 43], [28, 47], [44, 42]], '#f6ecdc', 4.5); }
  else if (mouth === 'sad') line(c, [[11, 51], [28, 41], [45, 49]], '#571f14', 6);
  else { line(c, [[13, 45], [28, 48], [43, 43]], '#571f14', 5.5); line(c, [[20, 55], [28, 57], [36, 55]], 'rgba(255,220,190,.35)', 3); }
  if (old) { line(c, [[30, 34], [14, 35], [3, 47]], '#efece4', 7); line(c, [[34, 34], [48, 35], [57, 45]], '#efece4', 7); }
  if (o.headDeco) o.headDeco(c, t);
  c.restore();
  if (pose === 'wai' || pose === 'kneel' || pose === 'plead') { if (child) c.translate(0, 24); vol(c, (c) => { c.moveTo(0, -96); c.quadraticCurveTo(0, -128, 14, -145); c.quadraticCurveTo(30, -124, 28, -94); c.closePath(); }, skin, 14, -118, 30); line(c, [[14, -139], [13, -98]], shade(skin, -0.4), 3); }
  if (sweat) for (let i = 0; i < 3; i++) { const k = (t * 1.7 + i / 3 + seed * 0.2) % 1, px = 76 + i * 16 + k * 40, py = -292 + k * 70 + i * 14; c.globalAlpha = (1 - k) * ga; P(c, (c) => { c.moveTo(px, py - 22); c.quadraticCurveTo(px + 15, py + 6, px, py + 10); c.quadraticCurveTo(px - 15, py + 6, px, py - 22); }, '#c4ecff', { shadow: false }); c.beginPath(); ell(px - 3, py, 2.5, 4)(c); c.fillStyle = '#fff'; c.fill(); }
  c.restore();
}
// ตำแหน่งมือที่ใช้จับเชือกในท่า pull
function pullHand(o, t) {
  const { x, y, s = 1, face = 1, seed = 1 } = o;
  const a = -0.26 + 0.07 * Math.sin(t * 7 + seed), hx = 86, hy = -108 + Math.sin(t * 2.4 + seed) * 2.5;
  return [x + (hx * Math.cos(a) - hy * Math.sin(a)) * s * face, y + (hx * Math.sin(a) + hy * Math.cos(a)) * s];
}
const LOOKS = [
  { skin: '#b97c4f', hair: 'topknot', pants: '#2f5d78', sash: '#c0433a' },
  { skin: '#a96c43', hair: 'short', pants: '#6b4a2e', sash: '#e0a437', hat: 'ngob' },
  { skin: '#c58b5d', hair: 'bun', shirt: '#b4533f', pants: '#43355c', sash: '#d8b56a' },
  { skin: '#9f6a45', hair: 'short', pants: '#425e3b', sash: '#b0443a', hat: 'cloth' },
  { skin: '#bd8258', hair: 'bald', pants: '#82402f', sash: '#2f6d72' },
  { skin: '#c28a60', hair: 'bun', shirt: '#34767a', pants: '#6d3a43', sash: '#e6c57a' },
];

// ---------- องค์พระ ----------
function gold(c, y0, y1) { return lgrad(c, -240, y0, 240, y1, [[0, '#fff2b0'], [0.22, '#f4bc2a'], [0.42, '#a8690a'], [0.6, '#ffd75a'], [0.8, '#d6940f'], [1, '#7a4a04']]); }
const BK = 2.4; // ความละเอียดของภาพองค์พระที่วาดเก็บไว้
function paintBuddha(c, pose, base) {
  const G = { k: '#4a2600', d: '#874c02', m: '#c47e04', b: '#eaa60c', l: '#ffcf3e', p: '#fff0ac' };
  const standing = pose === 'bowl', head = standing ? -690 : -548;
  const across = (x0, x1) => lgrad(c, x0, 0, x1, 0, [[0, G.m], [0.13, G.l], [0.3, G.b], [0.47, G.l], [0.64, G.m], [0.82, G.b], [1, G.k]]);
  const form = (path, fill, o = {}) => {
    const { dark = 24, light = 9, drop = 14 } = o;
    c.save(); c.shadowColor = 'rgba(60,24,0,.55)'; c.shadowBlur = drop * BK; c.shadowOffsetX = 3 * BK; c.shadowOffsetY = 8 * BK; c.beginPath(); path(c); c.fillStyle = fill; c.fill(); c.restore();
    c.save(); c.beginPath(); path(c); c.clip(); c.lineJoin = 'round';
    if (dark) { c.save(); c.filter = `blur(${7 * BK}px)`; c.translate(-9, -11); c.beginPath(); path(c); c.strokeStyle = 'rgba(88,40,0,.7)'; c.lineWidth = dark; c.stroke(); c.restore(); }
    if (light) { c.save(); c.filter = `blur(${1.6 * BK}px)`; c.translate(5, 6); c.beginPath(); path(c); c.strokeStyle = 'rgba(255,246,190,.85)'; c.lineWidth = light; c.stroke(); c.restore(); }
    c.restore();
  };
  const soft = (x, y, rx, ry, color, blur = 8, rot = 0) => { c.save(); c.filter = `blur(${blur * BK}px)`; c.beginPath(); ell(x, y, rx, ry, rot)(c); c.fillStyle = color; c.fill(); c.restore(); };
  const curve = (fn, color, w, blur = 0) => { c.save(); if (blur) c.filter = `blur(${blur * BK}px)`; c.beginPath(); fn(c); c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); c.restore(); };
  // รอยพับจีวร: เส้นเงาคู่เส้นสว่าง
  const fold = (fn, w = 5) => { c.save(); c.translate(0, 3.5); curve(fn, 'rgba(105,55,0,.75)', w); c.restore(); c.save(); c.translate(0, -2.5); curve(fn, 'rgba(255,240,170,.75)', w * 0.65); c.restore(); };
  const arm = (m, kind) => {
    const X = (v) => m * v;
    const path = (c) => {
      if (kind === 'bowl') { c.moveTo(X(92), -560); c.bezierCurveTo(X(168), -548, X(196), -474, X(198), -398); c.bezierCurveTo(X(198), -344, X(150), -330, X(74), -330); c.lineTo(X(66), -374); c.bezierCurveTo(X(108), -382, X(142), -390, X(138), -420); c.bezierCurveTo(X(132), -468, X(122), -494, X(102), -524); }
      else if (kind === 'down') { c.moveTo(X(108), -446); c.bezierCurveTo(X(202), -440, X(232), -368, X(244), -290); c.bezierCurveTo(X(258), -226, X(262), -180, X(254), -142); c.lineTo(X(208), -142); c.bezierCurveTo(X(200), -190, X(176), -222, X(176), -258); c.bezierCurveTo(X(164), -306, X(148), -340, X(128), -368); }
      else { c.moveTo(X(108), -446); c.bezierCurveTo(X(202), -440, X(230), -368, X(242), -292); c.bezierCurveTo(X(262), -214, X(238), -180, X(190), -172); c.quadraticCurveTo(X(122), -158, X(56), -166); c.quadraticCurveTo(X(42), -188, X(60), -204); c.bezierCurveTo(X(108), -214, X(166), -214, X(180), -244); c.bezierCurveTo(X(168), -300, X(150), -338, X(128), -368); }
      c.closePath();
    };
    form(path, lgrad(c, X(100), 0, X(262), 0, m < 0 ? [G.m, G.b, G.l, G.p, G.b] : [G.b, G.l, G.b, G.m, G.k]), { dark: 17, light: 5, drop: 12 });
    c.save(); c.beginPath(); path(c); c.clip();
    if (kind === 'bowl') soft(X(166), -440, 10, 58, 'rgba(255,240,170,.6)', 8, m * -0.22);
    else { soft(X(m < 0 ? 206 : 196), -338, 12, 60, 'rgba(255,240,170,.6)', 8, m * -0.3); if (kind === 'lap') soft(X(150), -194, 52, 9, 'rgba(255,240,170,.55)', 6, m * -0.12); soft(X(182), -242, 18, 14, 'rgba(110,55,0,.5)', 7); }
    c.restore();
  };
  const finger = (x0, y0, x1, y1, w) => { curve((c) => { c.moveTo(x0, y0 + 3); c.lineTo(x1, y1 + 3); }, G.d, w + 3); curve((c) => { c.moveTo(x0, y0); c.lineTo(x1, y1); }, G.b, w); curve((c) => { c.moveTo(x0, y0 - w * 0.22); c.lineTo(x1, y1 - w * 0.22); }, G.p, w * 0.28); };

  if (base) {
    form(box(-322, -44, 644, 46, 14), vgrad(c, -44, 2, [G.l, G.m, G.k]));
    form(box(-292, -66, 584, 26, 10), vgrad(c, -66, -40, [G.d, G.k]), { light: 4 });
    for (let i = -7; i <= 7; i++) { const px = i * 39; form((c) => { c.moveTo(px - 23, -62); c.quadraticCurveTo(px - 24, -108, px, -128); c.quadraticCurveTo(px + 24, -108, px + 23, -62); c.closePath(); }, rgrad(c, px - 8, -102, 2, 62, [G.p, G.b, G.d]), { dark: 12, light: 5, drop: 6 }); curve((c) => { c.moveTo(px, -112); c.lineTo(px, -72); }, 'rgba(130,75,0,.6)', 3); }
    form(box(-308, -86, 616, 18, 8), vgrad(c, -86, -68, [G.p, G.m, G.d]), { dark: 8, light: 4 });
    for (let i = -14; i <= 14; i++) { c.beginPath(); c.arc(i * 20.5, -27, 6, 0, TAU); c.fillStyle = rgrad(c, i * 20.5 - 2, -29, 0.5, 7, [G.p, G.m, G.k]); c.fill(); }
  }

  if (standing) {
    [-1, 1].forEach((m) => form(ell(m * 52, -96, 46, 17), rgrad(c, m * 52 - 14, -104, 3, 56, [G.p, G.b, G.d])));
    form((c) => { c.moveTo(-136, -564); c.quadraticCurveTo(0, -604, 136, -564); c.quadraticCurveTo(168, -330, 116, -104); c.quadraticCurveTo(0, -80, -116, -104); c.quadraticCurveTo(-168, -330, -136, -564); }, across(-170, 170), { dark: 36 });
    for (let i = -3; i <= 3; i++) fold((c) => { c.moveTo(i * 30, -300); c.quadraticCurveTo(i * 36, -200, i * 36, -112); }, 4);
    fold((c) => { c.moveTo(-116, -132); c.quadraticCurveTo(0, -108, 116, -132); }, 6);
    arm(-1, 'bowl'); arm(1, 'bowl');
    form((c) => { c.moveTo(-96, -418); c.bezierCurveTo(-112, -300, -50, -272, 0, -272); c.bezierCurveTo(50, -272, 112, -300, 96, -418); c.closePath(); }, lgrad(c, -100, -420, 90, -270, ['#8a6a3a', '#3e2a14', '#1b1006']), { dark: 22, light: 7 });
    form(ell(0, -418, 98, 23), vgrad(c, -440, -396, ['#d7a63a', '#6a4812']), { dark: 8 });
    soft(-46, -366, 12, 40, 'rgba(255,235,180,.55)', 6, 0.3);
    [-1, 1].forEach((m) => { form(ell(m * 78, -346, 36, 21, m * -0.5), rgrad(c, m * 78 - 10, -356, 3, 44, [G.p, G.b, G.d]), { drop: 8 }); [0, 1, 2].forEach((i) => finger(m * (66 - i * 6), -354 + i * 13, m * (22 - i * 3), -330 + i * 15, 10)); });
    fold((c) => { c.moveTo(-100, -545); c.quadraticCurveTo(0, -488, 100, -545); }, 6);
  } else {
    // ขาขัดสมาธิ
    form((c) => { c.moveTo(-300, -148); c.bezierCurveTo(-312, -232, -178, -240, -60, -208); c.quadraticCurveTo(0, -194, 60, -208); c.bezierCurveTo(178, -240, 312, -232, 300, -148); c.bezierCurveTo(284, -98, 130, -90, 0, -94); c.bezierCurveTo(-130, -90, -284, -98, -300, -148); }, vgrad(c, -232, -90, [G.l, G.p, G.b, G.m, G.d]), { dark: 34 });
    soft(0, -196, 160, 22, 'rgba(100,50,0,.55)', 14); soft(-208, -190, 58, 17, 'rgba(255,248,200,.7)', 9, -0.15); soft(222, -176, 40, 14, 'rgba(255,235,160,.5)', 9);
    form((c) => { c.moveTo(-262, -140); c.quadraticCurveTo(-120, -166, 118, -132); c.quadraticCurveTo(150, -116, 112, -108); c.quadraticCurveTo(-90, -96, -258, -122); c.closePath(); }, vgrad(c, -160, -100, [G.l, G.b, G.d]), { dark: 12, drop: 8 });
    form(ell(112, -128, 56, 20, -0.14), rgrad(c, 92, -138, 3, 70, [G.p, G.b, G.d]), { dark: 10, drop: 6 }); [0, 1, 2, 3].forEach((i) => curve((c) => { c.moveTo(136 + i * 9, -141 + i * 6); c.lineTo(160 + i * 4, -140 + i * 8); }, 'rgba(115,62,0,.7)', 3));
    fold((c) => { c.moveTo(-284, -162); c.quadraticCurveTo(-170, -190, -70, -160); }, 5); fold((c) => { c.moveTo(284, -166); c.quadraticCurveTo(190, -196, 96, -164); }, 5);
    // ลำตัว
    const torso = (c) => { c.moveTo(-62, -462); c.bezierCurveTo(-120, -446, -190, -440, -188, -384); c.bezierCurveTo(-184, -348, -150, -330, -128, -292); c.quadraticCurveTo(-94, -236, -110, -184); c.quadraticCurveTo(0, -154, 110, -184); c.quadraticCurveTo(94, -236, 128, -292); c.bezierCurveTo(150, -330, 184, -348, 188, -384); c.bezierCurveTo(190, -440, 120, -446, 62, -462); c.closePath(); };
    form(torso, across(-186, 186), { dark: 32 });
    soft(-70, -378, 46, 30, 'rgba(255,248,200,.65)', 14); soft(0, -190, 104, 24, 'rgba(100,48,0,.7)', 12); soft(-62, -326, 56, 12, 'rgba(120,62,0,.45)', 8); soft(-10, -262, 16, 48, 'rgba(255,238,170,.4)', 9);
    // จีวรคลุมไหล่ซ้าย
    form((c) => { c.moveTo(-104, -444); c.quadraticCurveTo(-20, -368, 36, -350); c.quadraticCurveTo(90, -348, 130, -296); c.quadraticCurveTo(96, -236, 110, -184); c.quadraticCurveTo(30, -168, -24, -192); c.quadraticCurveTo(-6, -300, -104, -444); }, 'rgba(255,196,44,.20)', { dark: 0, light: 5, drop: 5 });
    fold((c) => { c.moveTo(-108, -444); c.quadraticCurveTo(-14, -362, 52, -356); c.quadraticCurveTo(120, -362, 164, -404); }, 8);
    fold((c) => { c.moveTo(-96, -426); c.quadraticCurveTo(-30, -346, 20, -326); }, 3.5);
    // แขน
    arm(-1, pose === 'mara' ? 'down' : 'lap'); arm(1, 'lap');
    if (pose === 'mara') {
      [0, 1, 2, 3].forEach((i) => finger(-248 + i * 13, -146, -253 + i * 15, -92 - (i === 0 || i === 3 ? 8 : 0), 12));
      form(ell(34, -176, 82, 22, -0.03), rgrad(c, 0, -188, 3, 96, [G.p, G.b, G.d]), { drop: 9 }); [0, 1, 2].forEach((i) => curve((c) => { c.moveTo(-34, -184 + i * 9); c.quadraticCurveTo(0, -182 + i * 9, 40, -184 + i * 8); }, 'rgba(115,62,0,.65)', 3));
    } else {
      form(ell(-14, -166, 82, 21, -0.04), rgrad(c, -50, -178, 3, 100, [G.l, G.m, G.d]), { drop: 8 });
      form(ell(20, -188, 80, 22, 0.05), rgrad(c, -16, -200, 3, 96, [G.p, G.b, G.d]), { drop: 10 });
      [0, 1, 2].forEach((i) => curve((c) => { c.moveTo(-50, -196 + i * 9); c.quadraticCurveTo(-8, -193 + i * 9, 28, -194 + i * 8); }, 'rgba(115,62,0,.7)', 3.2));
      curve((c) => { c.moveTo(62, -196); c.quadraticCurveTo(22, -214, -34, -199); }, G.d, 16); curve((c) => { c.moveTo(62, -199); c.quadraticCurveTo(22, -217, -34, -202); }, G.b, 12); curve((c) => { c.moveTo(56, -203); c.quadraticCurveTo(22, -219, -26, -205); }, G.p, 3.5);
    }
    // ชายสังฆาฏิ
    form((c) => { c.moveTo(54, -452); c.quadraticCurveTo(84, -452, 110, -438); c.quadraticCurveTo(88, -330, 66, -226); c.lineTo(52, -240); c.lineTo(40, -222); c.lineTo(24, -236); c.quadraticCurveTo(46, -340, 54, -452); }, lgrad(c, 24, -450, 112, -300, [G.p, G.l, G.b, G.m]), { dark: 13, light: 7, drop: 9 });
    fold((c) => { c.moveTo(80, -444); c.quadraticCurveTo(64, -340, 40, -240); }, 3.5);
  }

  c.save(); c.translate(0, head); c.scale(1.12, 1.12);
  // พระศอ
  form((c) => { c.moveTo(-52, 62); c.lineTo(52, 62); c.quadraticCurveTo(50, 100, 72, 122); c.quadraticCurveTo(0, 150, -72, 122); c.quadraticCurveTo(-50, 100, -52, 62); }, across(-70, 70), { dark: 16, light: 4, drop: 8 });
  soft(6, 98, 52, 15, 'rgba(82,34,0,.82)', 7);
  [108, 124].forEach((yy) => fold((c) => { c.moveTo(-50, yy - 4); c.quadraticCurveTo(0, yy + 12, 50, yy - 4); }, 3.5));
  // พระกรรณ
  [-1, 1].forEach((m) => {
    form((c) => { c.moveTo(m * 82, -42); c.bezierCurveTo(m * 134, -50, m * 128, 44, m * 108, 80); c.bezierCurveTo(m * 106, 112, m * 108, 134, m * 90, 142); c.quadraticCurveTo(m * 72, 128, m * 78, 70); c.closePath(); }, lgrad(c, m * 74, 0, m * 124, 0, m < 0 ? [G.b, G.p, G.m] : [G.d, G.l, G.k]), { dark: 12, light: 6, drop: 9 });
    curve((c) => { c.moveTo(m * 93, -22); c.bezierCurveTo(m * 117, -22, m * 108, 28, m * 96, 40); c.quadraticCurveTo(m * 90, 56, m * 94, 70); }, 'rgba(105,55,0,.75)', 5); curve((c) => { c.moveTo(m * 92, 96); c.lineTo(m * 92, 126); }, 'rgba(105,55,0,.7)', 5);
  });
  const bead = (px, py, r) => { c.beginPath(); c.arc(px + 1.2, py + 2, r + 0.8, 0, TAU); c.fillStyle = 'rgba(62,30,0,.75)'; c.fill(); c.beginPath(); c.arc(px, py, r, 0, TAU); c.fillStyle = rgrad(c, px - r * 0.4, py - r * 0.45, 0.4, r * 1.35, [[0, G.p], [0.35, G.b], [0.75, G.m], [1, G.d]]); c.fill(); };
  // อุษณีษะและรัศมีเปลว
  form(ell(0, -122, 60, 44), rgrad(c, -20, -142, 4, 78, [G.l, G.m, G.k]), { dark: 14, drop: 6 });
  for (let r = 0; r < 4; r++) for (let i = -6; i <= 6; i++) { const px = i * 11.5 + (r % 2) * 5.5, py = -156 + r * 11; if ((px / 56) ** 2 + ((py + 122) / 40) ** 2 < 0.94) bead(px, py, 5.2); }
  form((c) => { c.moveTo(-28, -158); c.bezierCurveTo(-50, -206, -8, -218, -4, -250); c.bezierCurveTo(-2, -262, -2, -270, 2, -282); c.bezierCurveTo(8, -250, 24, -240, 22, -224); c.bezierCurveTo(44, -208, 48, -180, 28, -158); c.quadraticCurveTo(0, -148, -28, -158); }, lgrad(c, -36, -250, 36, -160, [G.l, G.p, G.b, G.d]), { dark: 14, light: 6, drop: 8 });
  curve((c) => { c.moveTo(0, -262); c.bezierCurveTo(-6, -224, -28, -208, -14, -172); }, 'rgba(255,250,215,.9)', 5, 0.8); curve((c) => { c.moveTo(2, -236); c.bezierCurveTo(26, -208, 22, -188, 8, -170); }, 'rgba(112,60,0,.7)', 4);
  form(box(-34, -166, 68, 14, 7), vgrad(c, -166, -152, [G.p, G.m, G.d]), { dark: 5, light: 3, drop: 5 });
  // พระพักตร์
  const face = (c) => { c.moveTo(0, -110); c.bezierCurveTo(74, -112, 100, -66, 97, -8); c.bezierCurveTo(94, 54, 48, 104, 0, 108); c.bezierCurveTo(-48, 104, -94, 54, -97, -8); c.bezierCurveTo(-100, -66, -74, -112, 0, -110); c.closePath(); };
  form(face, rgrad(c, -34, -26, 8, 168, [[0, G.p], [0.2, G.l], [0.52, G.b], [0.76, G.m], [1, G.k]]), { dark: 28, light: 8, drop: 16 });
  c.save(); c.beginPath(); face(c); c.clip();
  soft(76, 22, 26, 60, 'rgba(120,60,0,.5)', 14, 0.25); soft(-52, 24, 24, 16, 'rgba(255,250,215,.85)', 9, -0.3); soft(-30, -52, 34, 13, 'rgba(255,250,215,.8)', 8, -0.18); soft(2, 96, 22, 8, 'rgba(255,245,195,.7)', 5);
  [-1, 1].forEach((m) => soft(m * 43, -17, 30, 13, 'rgba(150,82,0,.5)', 6));
  c.restore();
  // พระขนง พระเนตร
  [-1, 1].forEach((m) => {
    curve((c) => { c.moveTo(m * 9, -27); c.bezierCurveTo(m * 20, -52, m * 56, -56, m * 78, -28); }, 'rgba(108,56,0,.95)', 5.5);
    curve((c) => { c.moveTo(m * 14, -24); c.bezierCurveTo(m * 24, -45, m * 54, -49, m * 73, -27); }, 'rgba(255,244,180,.85)', 3.5);
    const lid = (c) => { c.moveTo(m * 17, -7); c.bezierCurveTo(m * 28, -29, m * 58, -31, m * 72, -10); c.quadraticCurveTo(m * 45, -14, m * 17, -7); };
    form(lid, lgrad(c, 0, -28, 0, -6, [G.p, G.l, G.m]), { dark: 5, light: 3, drop: 3 });
    const open = (c) => { c.moveTo(m * 20, -6); c.quadraticCurveTo(m * 44, -13, m * 70, -9); c.quadraticCurveTo(m * 46, 3, m * 20, -6); };
    c.save(); c.beginPath(); open(c); c.fillStyle = vgrad(c, -12, 3, ['#c9a45c', '#fff0c4', '#e8c878']); c.fill(); c.clip(); c.beginPath(); c.arc(m * 43, -9, 8.5, 0, TAU); c.fillStyle = '#4a2c06'; c.fill(); c.restore();
    curve((c) => { c.moveTo(m * 16, -6); c.quadraticCurveTo(m * 44, -16, m * 75, -10); }, '#4a2a02', 5);
    curve((c) => { c.moveTo(m * 22, -4); c.quadraticCurveTo(m * 46, 4, m * 68, -7); }, 'rgba(112,60,0,.75)', 2.6);
    curve((c) => { c.moveTo(m * 24, 4); c.quadraticCurveTo(m * 46, 12, m * 62, 2); }, 'rgba(255,244,185,.7)', 3);
  });
  // พระนาสิก
  soft(13, 12, 9, 27, 'rgba(124,64,0,.6)', 4, -0.16);
  curve((c) => { c.moveTo(-3, -24); c.quadraticCurveTo(-5, 4, -6, 24); }, 'rgba(255,251,222,.95)', 8, 1.4);
  curve((c) => { c.moveTo(10, -22); c.quadraticCurveTo(8, 6, 17, 22); c.quadraticCurveTo(24, 32, 14, 34); }, 'rgba(110,56,0,.75)', 3.4);
  curve((c) => { c.moveTo(-19, 27); c.quadraticCurveTo(-18, 37, -8, 34); c.quadraticCurveTo(0, 42, 8, 34); c.quadraticCurveTo(16, 37, 19, 28); }, '#6e3d02', 3.6);
  soft(-6, 28, 6, 5, 'rgba(255,248,215,.85)', 2);
  // พระโอษฐ์
  form((c) => { c.moveTo(-38, 58); c.quadraticCurveTo(-22, 55, -13, 48); c.quadraticCurveTo(-6, 46, 0, 51); c.quadraticCurveTo(6, 46, 13, 48); c.quadraticCurveTo(22, 55, 38, 58); c.quadraticCurveTo(0, 68, -38, 58); }, vgrad(c, 46, 66, ['#f0a020', '#a85a06']), { dark: 4, light: 2.5, drop: 3 });
  form((c) => { c.moveTo(-33, 60); c.quadraticCurveTo(0, 68, 33, 60); c.quadraticCurveTo(18, 82, 0, 81); c.quadraticCurveTo(-18, 82, -33, 60); }, vgrad(c, 60, 82, ['#ffc440', '#c97c0a']), { dark: 6, light: 2, drop: 4 });
  curve((c) => { c.moveTo(-40, 57); c.quadraticCurveTo(-30, 61, -18, 61.5); c.quadraticCurveTo(0, 65.5, 18, 61.5); c.quadraticCurveTo(30, 61, 40, 57); }, '#5e3202', 3.4);
  soft(-9, 71, 12, 3.5, 'rgba(255,250,220,.9)', 1.2); soft(0, 87, 22, 4, 'rgba(110,55,0,.55)', 2.5);
  // พระศกขมวดก้นหอย
  const hair = (c) => { c.moveTo(-95, -30); c.bezierCurveTo(-112, -156, 112, -156, 95, -30); c.quadraticCurveTo(66, -76, 0, -64); c.quadraticCurveTo(-66, -76, -95, -30); c.closePath(); };
  form(hair, rgrad(c, -34, -108, 8, 130, [G.b, G.d, G.k]), { dark: 14, light: 0, drop: 9 });
  c.save(); c.beginPath(); hair(c); c.clip();
  for (let r = 0; r < 10; r++) for (let i = -10; i <= 10; i++) bead(i * 11.6 + (r % 2) * 5.8, -138 + r * 11.2, 5.6);
  soft(-44, -100, 40, 20, 'rgba(255,240,170,.42)', 10, -0.4); soft(76, -70, 28, 48, 'rgba(60,28,0,.55)', 12);
  c.restore();
  curve((c) => { c.moveTo(-95, -31); c.quadraticCurveTo(-66, -77, 0, -65); c.quadraticCurveTo(66, -77, 95, -31); }, G.d, 9);
  curve((c) => { c.moveTo(-94, -34); c.quadraticCurveTo(-66, -80, 0, -68); c.quadraticCurveTo(66, -80, 94, -34); }, G.p, 4);
  curve((c) => { c.moveTo(-76, -34); c.bezierCurveTo(-86, 4, -76, 36, -54, 62); }, 'rgba(255,250,215,.8)', 9, 2.4);
  c.restore();

  // ผิวทองคำเปลว และแถบแสงเงาวาว
  c.save(); c.globalCompositeOperation = 'source-atop';
  const R = rng(55);
  for (let i = 0; i < 9000; i++) { const x = -340 + R() * 680, y = -1030 + R() * 1040, w = 1.2 + R() * 3.6; c.beginPath(); c.arc(x, y, w, 0, TAU); c.fillStyle = R() > 0.5 ? `rgba(255,248,196,${0.05 + R() * 0.12})` : `rgba(120,62,0,${0.04 + R() * 0.1})`; c.fill(); }
  c.filter = `blur(${5 * BK}px)`;
  [[-196, 34, 0.24], [-132, 10, 0.2], [150, 16, 0.1]].forEach(([x, w, a]) => { c.fillStyle = `rgba(255,255,235,${a})`; c.beginPath(); c.moveTo(x, -520); c.lineTo(x + w, -520); c.lineTo(x + w + 190, 0); c.lineTo(x + 190, 0); c.fill(); });
  c.restore();
}
function buddhaSprite(pose, base) {
  return cached(`buddha-${pose}-${base}`, () => { const cv = canvas(700 * BK, 1070 * BK), c = cv.getContext('2d'); c.scale(BK, BK); c.translate(350, 1045); paintBuddha(c, pose, base); return cv; });
}
// x,y = ฐานกลาง สูงรวมราว 840 หน่วยที่ s=1  pose: samadhi | mara | bowl
function buddha(c, x, y, s, o = {}) {
  const { pose = 'samadhi', t = 0, halo = true, base = true, shine = true } = o;
  c.save(); c.translate(x, y); c.scale(s, s);
  const head = pose === 'bowl' ? -690 : -548;
  if (halo) {
    glow(c, 0, head + 70, 560, 'rgba(255,196,80,.48)');
    c.save(); c.translate(0, head + 20); c.rotate(t * 0.07); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) { c.rotate(TAU / 40); const len = i % 2 ? 480 : 380; c.fillStyle = rgrad(c, 0, 0, 120, len, ['rgba(255,214,120,.26)', 'rgba(255,214,120,0)']); c.beginPath(); c.moveTo(0, 0); c.lineTo(-22, -len); c.lineTo(22, -len); c.fill(); }
    c.restore();
    [[188, 9, 0.8], [214, 3, 0.65], [262, 5, 0.4]].forEach(([r, w, a]) => { c.beginPath(); c.arc(0, head, r, 0, TAU); c.strokeStyle = `rgba(255,222,128,${a})`; c.lineWidth = w; c.stroke(); });
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU - t * 0.05; c.beginPath(); c.arc(Math.cos(a) * 237, head + Math.sin(a) * 237, i % 2 ? 4 : 6.5, 0, TAU); c.fillStyle = 'rgba(255,236,160,.8)'; c.fill(); }
  }
  c.drawImage(buddhaSprite(pose, base), -350, -1045, 700, 1070);
  if (shine) { twinkle(c, t, 7, 10, -240, head - 240, 480, 620, 24); sparkle(c, -66, head - 74, 26 + 8 * Math.sin(t * 3), 0.5 + 0.5 * Math.sin(t * 2.2)); }
  c.restore();
}
// ---------- เครื่องบูชา ----------
function candle(c, x, y, t, seed, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  P(c, ell(0, 0, 34, 10), '#e8b130');
  P(c, box(-15, -118, 30, 118, 6), lgrad(c, -15, 0, 15, 0, ['#fffaf0', '#f3e6c4', '#bfa878']));
  line(c, [[-13, -112], [-4, -102], [-8, -82]], '#fffaf0', 7);
  const f = Math.sin(t * 11 + seed) * 4;
  glow(c, 0, -146, 150, 'rgba(255,165,50,.6)');
  P(c, (c) => { c.moveTo(f * 0.6, -190 - Math.abs(f)); c.bezierCurveTo(14, -158, 26, -134, 0, -122); c.bezierCurveTo(-26, -134, -14, -158, f * 0.6, -190 - Math.abs(f)); }, rgrad(c, 0, -138, 3, 52, ['#fff6c0', '#ffb62c', '#f0660f']), { shadow: false });
  P(c, ell(0, -138, 7, 15), '#fffbe0', { shadow: false }); c.restore();
}
function flowers(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  P(c, (c) => { c.moveTo(-78, -34); c.quadraticCurveTo(-62, 14, 0, 14); c.quadraticCurveTo(62, 14, 78, -34); c.closePath(); }, lgrad(c, -78, -30, 78, 10, ['#e8604a', '#a82c22', '#6a1712']));
  line(c, [[-72, -28], [72, -28]], '#f0c24a', 7); P(c, box(-30, 12, 60, 12, 4), '#c9962a');
  [[-48, -46, '#f6b22b'], [48, -46, '#f6b22b'], [-24, -62, '#f08a24'], [26, -62, '#f08a24'], [0, -80, '#ffd04a'], [-8, -42, '#ffd75a'], [26, -36, '#f08a24'], [-34, -32, '#f08a24']].forEach(([dx, dy, col]) => { for (let i = 0; i < 9; i++) vol(c, ell(dx + Math.cos(i * 0.7) * 14, dy + Math.sin(i * 0.7) * 13, 10, 10), col, dx, dy, 30, { sa: 0.07, edge: false }); vol(c, ell(dx, dy, 11, 11), col, dx, dy, 13, { shadow: false, edge: false }); });
  c.restore();
}
function chatra(c, x, y, s, color) {
  line(c, [[x, y], [x, y - 560 * s]], '#a8760f', 12 * s); line(c, [[x - 3 * s, y], [x - 3 * s, y - 560 * s]], '#ffe58a', 3 * s);
  for (let i = 0; i < 6; i++) {
    const yy = y - (150 + i * 76) * s, w = (124 - i * 16) * s;
    P(c, (c) => { c.moveTo(x - w, yy); c.quadraticCurveTo(x - w * 0.5, yy - 14 * s, x, yy - 62 * s); c.quadraticCurveTo(x + w * 0.5, yy - 14 * s, x + w, yy); c.quadraticCurveTo(x, yy + 18 * s, x - w, yy); }, lgrad(c, x - w, yy, x + w, yy - 20, [shade(color, 0.5), color, shade(color, -0.35)]));
    for (let k = -3; k <= 3; k++) P(c, ell(x + k * w / 3.4, yy + (16 - Math.abs(k)) * s, 6 * s, 10 * s), '#f0bc34', { shadow: false });
  }
  sparkle(c, x, y - 590 * s, 26 * s, 0.9);
}

// ---------- ป้าย ----------
function ribbon(c, x, y, text, size = 60, k = 1) {
  c.save(); c.translate(x, y); c.scale(back(k), back(k));
  c.font = `800 ${size}px Prompt, Kanit`; const w = c.measureText(text).width + 90, h = size * 1.75;
  [-1, 1].forEach((m) => P(c, poly([[m * (w / 2 - 20), -h / 2 + 18], [m * (w / 2 + 62), -h / 2 + 18], [m * (w / 2 + 30), 14], [m * (w / 2 + 62), h / 2 + 12], [m * (w / 2 - 20), h / 2 + 12]]), '#a8700f'));
  P(c, box(-w / 2, -h / 2, w, h, 12), vgrad(c, -h / 2, h / 2, ['#ffe070', '#e8a81e'])); P(c, box(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18, 8), '#f5c84f', { shadow: false });
  c.fillStyle = '#4a2410'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 4); c.restore();
}
function woodSign(c, x, y, text, size = 66) {
  c.font = `800 ${size}px Prompt, Kanit`; const w = c.measureText(text).width + 100, h = size * 1.9;
  P(c, box(x - w / 2, y - h / 2, w, h, 16), '#7a4c2a'); P(c, box(x - w / 2 + 12, y - h / 2 + 12, w - 24, h - 24, 10), vgrad(c, y - h / 2, y + h / 2, ['#bd8650', '#96622f']), { shadow: false });
  for (let i = 0; i < 4; i++) line(c, [[x - w / 2 + 26, y - h / 2 + 24 + i * (h - 48) / 3], [x + w / 2 - 26, y - h / 2 + 30 + i * (h - 48) / 3]], 'rgba(60,30,10,.18)', 4);
  [-1, 1].forEach((m) => P(c, ell(x + m * (w / 2 - 28), y - h / 2 + 28, 7, 7), '#e8c070', { sa: 0.2 }));
  c.fillStyle = 'rgba(40,18,5,.5)'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x + 3, y + 8); c.fillStyle = '#fff4d6'; c.fillText(text, x, y + 4);
}

// ผสมสีสองสี ใช้กับสีผม
function mix(a, b, k) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(k))).toString(16).padStart(2, '0')).join(''); }
