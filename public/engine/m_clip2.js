'use strict';
// พญานาค ป่าคำชะโนด สัตว์น้ำ ใต้น้ำ แผนที่แม่น้ำ
const C2 = (() => {
// ----- จากคลิป 2 -----
const NG = {
  green: { base: '#2b9a52', dark: '#0f4a28', light: '#86dc7c', belly: '#f4e49c', fin: '#f2b824', fin2: '#c8402c' },
  gold: { base: '#e6a218', dark: '#7a4c06', light: '#ffe88a', belly: '#fff4cc', fin: '#dc4a2c', fin2: '#ffd04a' },
  shade: { base: '#14384a', dark: '#08202e', light: '#1e5064', belly: '#1c4656', fin: '#1a4050', fin2: '#12303e' },
};
function spline(pts, n = 14) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < n; j++) {
      const u = j / n, u2 = u * u, u3 = u2 * u;
      out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function nagaBody(c, pts, r0, r1, p, o = {}) {
  const sm = spline(pts), N = sm.length, flat = o.flat;
  const g = sm.map((q, i) => {
    const a = sm[Math.max(0, i - 1)], b = sm[Math.min(N - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const k = i / (N - 1), r = lerp(r0, r1, Math.pow(k, 1.35)) * (k > 0.93 ? 1 - (k - 0.93) / 0.075 * 0.8 : 1);
    return { x: q[0], y: q[1], nx: -dy / d, ny: dx / d, tx: dx / d, ty: dy / d, r };
  });
  const at = (q, f) => [q.x + q.nx * q.r * f, q.y + q.ny * q.r * f];
  if (!flat) { c.save(); c.translate(12, 20); for (let i = N - 1; i >= 0; i -= 2) { c.beginPath(); c.arc(g[i].x, g[i].y, g[i].r, 0, TAU); c.fillStyle = 'rgba(8,24,22,.09)'; c.fill(); } c.restore(); }
  const step = 5;
  for (let end = N - 1; end > 0; end -= step) {
    const a = Math.max(0, end - step), seg_ = g.slice(a, Math.min(N, end + 2));
    // ครีบหลังเป็นเปลว
    const m = g[a + Math.floor((end - a) / 2)], fh = m.r * 0.62;
    if (m.r > 12) {
      P(c, (c) => { const b0 = at(g[end], 0.75), b1 = at(g[a], 0.75), tip = [m.x + m.nx * (m.r + fh) + m.tx * fh * 1.15, m.y + m.ny * (m.r + fh) + m.ty * fh * 1.15]; c.moveTo(b0[0], b0[1]); c.quadraticCurveTo(...at(m, 1.35), tip[0], tip[1]); c.quadraticCurveTo(m.x + m.nx * m.r * 1.2 - m.tx * 6, m.y + m.ny * m.r * 1.2 - m.ty * 6, b1[0], b1[1]); c.closePath(); }, flat ? p.fin : lgrad(c, m.x, m.y, m.x + m.nx * (m.r + fh), m.y + m.ny * (m.r + fh), [p.fin2, p.fin]), { shadow: false, edge: false });
    }
    const strip = (f0, f1) => (c) => { seg_.forEach((q, i) => { const v = at(q, f0); i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1]); }); for (let i = seg_.length - 1; i >= 0; i--) { const v = at(seg_[i], f1); c.lineTo(v[0], v[1]); } c.closePath(); };
    const fill = (path, col) => { c.beginPath(); path(c); c.fillStyle = col; c.fill(); };
    fill(strip(1, -1), p.base);
    if (!flat) {
      fill(strip(1, 0.55), p.light); fill(strip(0.78, 0.34), shade(p.base, 0.14));
      fill(strip(-0.3, -1), p.belly); fill(strip(-0.78, -1), shade(p.belly, -0.24));
      for (let i = a; i < end; i += 3) { const q = g[i]; if (q.r < 9) continue; line(c, [at(q, -0.32), [at(q, -0.66)[0] - q.tx * 4, at(q, -0.66)[1] - q.ty * 4], at(q, -0.96)], shade(p.belly, -0.38), Math.max(2, q.r * 0.07)); }
      for (let i = a; i < end; i += 2) {
        const q = g[i]; if (q.r < 12) continue;
        [(i / 2) % 2 ? 0.62 : 0.4, (i / 2) % 2 ? 0.16 : -0.08].forEach((f) => { const v = at(q, f), w = q.r * 0.2; line(c, [[v[0] + q.nx * w, v[1] + q.ny * w], [v[0] + q.tx * w * 1.15, v[1] + q.ty * w * 1.15], [v[0] - q.nx * w, v[1] - q.ny * w]], 'rgba(8,38,16,.34)', Math.max(2, q.r * 0.055)); });
      }
      line(c, seg_.map((q) => at(q, -0.3)), shade(p.base, -0.35), 4);
    }
    line(c, seg_.map((q) => at(q, 1)), p.dark, 5); line(c, seg_.map((q) => at(q, -1)), p.dark, 5);
  }
  if (o.noTail) return;
  const z = g[N - 1];
  P(c, (c) => { c.moveTo(...at(g[N - 5], 1)); c.quadraticCurveTo(z.x + z.tx * 30 + z.nx * 52, z.y + z.ty * 30 + z.ny * 52, z.x + z.tx * 92 + z.nx * 36, z.y + z.ty * 92 + z.ny * 36); c.quadraticCurveTo(z.x + z.tx * 40, z.y + z.ty * 40, z.x + z.tx * 58 - z.nx * 26, z.y + z.ty * 58 - z.ny * 26); c.quadraticCurveTo(z.x + z.tx * 10 - z.nx * 20, z.y + z.ty * 10 - z.ny * 20, ...at(g[N - 5], -1)); }, p.fin, { shadow: false });
}
function nagaHead(c, p, t, o = {}) {
  const { mood = 'calm', gape = 0.35, flat = false, seed = 1 } = o;
  const V = (path, col, cx, cy, r, op) => (flat ? P(c, path, col, { shadow: false, edge: false }) : vol(c, path, col, cx, cy, r, op));
  const flame = (bx, by, tx, ty, w, i) => {
    const sw = Math.sin(t * 3 + i + seed) * 6, X = tx + sw;
    P(c, (c) => { c.moveTo(bx - w, by + 10); c.bezierCurveTo(bx - w * 1.5, by - (by - ty) * 0.45, X + 8, ty + (by - ty) * 0.35, X, ty); c.bezierCurveTo(X + w * 1.5, ty + (by - ty) * 0.35, bx + w * 0.2, by - (by - ty) * 0.35, bx + w, by); c.closePath(); }, flat ? p.fin : lgrad(c, bx, by, X, ty, [p.fin2, p.fin, '#fff0a0']), { sa: 0.2 });
    if (!flat) line(c, [[bx - w * 0.15, by - 6], [lerp(bx, X, 0.45) - w * 0.45, lerp(by, ty, 0.5)], [lerp(bx, X, 0.85), lerp(by, ty, 0.84)]], 'rgba(120,40,8,.5)', 4);
  };
  // หงอนและครีบข้าง
  flame(-34, -34, -176, -108, 25, 0); flame(-14, -56, -128, -178, 27, 1); flame(16, -66, -52, -232, 30, 2); flame(46, -66, 28, -190, 20, 3);
  [[-148, 16], [-142, 58], [-104, 92]].forEach(([x, y], i) => flame(-28, 6 + i * 18, x, y, 17, i + 4));
  const open = gape * 46;
  // ขากรรไกรล่างและปาก
  P(c, (c) => { c.moveTo(18, 0); c.lineTo(148, -8); c.lineTo(132, 18 + open); c.lineTo(20, 40); c.closePath(); }, flat ? p.dark : '#5a1216', { shadow: false, edge: false });
  if (!flat && gape > 0.2) {
    const f = Math.sin(t * 8 + seed) * 8;
    line(c, [[40, 22 + open * 0.5], [112, 18 + open * 0.62], [158, 12 + open * 0.55 + f]], '#e8485a', 13);
    line(c, [[154, 12 + open * 0.55 + f], [190, 0 + open * 0.55 + f * 1.4]], '#e8485a', 7); line(c, [[154, 12 + open * 0.55 + f], [188, 30 + open * 0.55 + f]], '#e8485a', 7);
  }
  [0, 1, 2].forEach((i) => flame(40 + i * 28, 44 + open * 0.7, -6 + i * 30, 98 + open - i * 6, 9, i + 7));
  V((c) => { c.moveTo(-26, 22); c.quadraticCurveTo(18, 30 + open * 0.35, 66, 26 + open * 0.7); c.quadraticCurveTo(108, 22 + open, 140, 8 + open); c.quadraticCurveTo(152, 26 + open, 126, 40 + open); c.quadraticCurveTo(60, 66 + open * 0.8, -6, 56); c.quadraticCurveTo(-40, 46, -26, 22); }, p.base, 40, 42 + open * 0.6, 100);
  if (!flat) { line(c, [[0, 50], [58, 48 + open * 0.75], [118, 32 + open]], p.belly, 9); [[84, 20 + open * 0.85], [108, 15 + open * 0.95]].forEach(([x, y]) => P(c, poly([[x - 7, y + 4], [x + 1, y - 16], [x + 9, y + 2]]), '#fffdf2', { shadow: false })); }
  // หัวส่วนบน จมูกงอน
  V((c) => { c.moveTo(-46, 26); c.bezierCurveTo(-60, -34, -30, -76, 22, -74); c.bezierCurveTo(54, -74, 62, -52, 88, -42); c.bezierCurveTo(112, -34, 120, -52, 136, -74); c.bezierCurveTo(150, -96, 178, -80, 164, -58); c.bezierCurveTo(160, -48, 150, -52, 152, -60); c.bezierCurveTo(176, -40, 174, -10, 148, 0); c.bezierCurveTo(104, 16, 58, -2, 30, 20); c.bezierCurveTo(8, 38, -30, 42, -46, 26); }, p.base, 42, -34, 118);
  if (flat) { c.beginPath(); ell(46, -38, 10, 8)(c); c.fillStyle = o.eye || '#ffe46a'; c.fill(); glow(c, 46, -38, 46, 'rgba(255,225,100,.75)'); return; }
  [[148, 0, 100, 12, 58, 3, 30, 20]].forEach((l) => { line(c, [[l[0], l[1]], [l[2], l[3]], [l[4], l[5]], [l[6], l[7]]], p.fin, 9); });
  [[132, 4], [112, 8], [70, 4]].forEach(([x, y], i) => P(c, poly([[x - 8, y - 2], [x - 1, y + (i === 1 ? 17 : 26)], [x + 8, y - 4]]), '#fffdf2', { sa: 0.12 }));
  c.beginPath(); ell(142, -52, 6, 8, 0.5)(c); c.fillStyle = p.dark; c.fill();
  line(c, [[96, -24], [122, -30], [138, -50]], p.light, 6);
  for (let i = 0; i < 4; i++) line(c, [[-30 + i * 12, -6 + i * 12], [-12 + i * 13, 2 + i * 11], [-22 + i * 13, 18 + i * 7]], 'rgba(8,38,16,.35)', 4);
  line(c, [[-6, 18], [22, 2], [62, -4]], p.fin, 6);
  // ตา
  const angry = mood === 'angry', wide = mood === 'wide';
  const ex = 40, ey = -34, er = wide ? 28 : 24;
  const blink = (t * 0.8 + seed * 0.41) % 3.4 < 0.13 && !angry && !wide;
  c.beginPath(); ell(ex, ey, er + 6, er + 4)(c); c.fillStyle = p.dark; c.fill();
  if (mood === 'closed' || blink) { c.beginPath(); ell(ex, ey, er + 2, er)(c); c.fillStyle = p.base; c.fill(); line(c, [[ex - er, ey], [ex, ey + 11], [ex + er, ey - 2]], p.dark, 7); }
  else if (mood === 'happy') { c.beginPath(); ell(ex, ey, er + 2, er)(c); c.fillStyle = p.base; c.fill(); line(c, [[ex - er + 3, ey + 8], [ex, ey - 13], [ex + er - 3, ey + 6]], '#2a1206', 9); }
  else {
    c.beginPath(); ell(ex, ey, er, er - 1)(c); c.fillStyle = angry ? '#ffe46a' : rgrad(c, ex - 4, ey - 4, 2, er * 1.2, ['#ffffff', '#fff8e0', '#e0c890']); c.fill();
    const pr = angry ? 8 : wide ? 8 : 12;
    c.beginPath(); ell(ex + 7, ey + 2, angry ? pr * 0.8 : pr, pr * (angry ? 1.6 : 1.1))(c); c.fillStyle = angry ? '#8c1408' : '#1c0c04'; c.fill();
    c.beginPath(); ell(ex + 2, ey - 4, 4.5, 4.5)(c); c.fillStyle = '#fff'; c.fill();
    if (mood === 'calm') { c.beginPath(); c.arc(ex, ey, er + 1, Math.PI * 1.04, Math.PI * 1.96); c.closePath(); c.fillStyle = shade(p.base, 0.1); c.fill(); line(c, [[ex - er, ey - 5], [ex, ey - 9], [ex + er, ey - 6]], p.dark, 5); }
  }
  // คิ้วเปลว
  const br = angry ? [[-4, -80], [40, -66], [84, -40]] : mood === 'sad' ? [[0, -52], [38, -72], [80, -62]] : [[-2, -62], [38, wide ? -88 : -76], [80, -58]];
  line(c, br, p.dark, 20); line(c, br, p.fin, 12); line(c, br.map(([x, y]) => [x - 2, y - 3]), '#fff0a0', 4);
  // หนวด
  const sw = Math.sin(t * 2.6 + seed) * 12;
  line(c, [[152, -16], [196, -6 + sw], [204, 40 + sw]], p.dark, 9); line(c, [[152, -16], [196, -6 + sw], [204, 40 + sw]], p.fin, 5);
  if (angry) glow(c, ex, ey, 90, 'rgba(255,90,20,.55)');
}
const BODY = [[0, 0], [-74, 112], [-30, 250], [-128, 372], [-290, 360], [-350, 480], [-250, 590]];
function naga(c, o) {
  const { x, y, s = 1, face = 1, t = 0, seed = 1, color = 'green', pts = BODY, r0 = 66, r1 = 12, wave = 14, tilt = 0, flat = false, alpha = 1, head = true } = o;
  const p = NG[color], bob = Math.sin(t * 2.1 + seed) * 8;
  c.save(); c.globalAlpha *= alpha; c.translate(x, y + bob); c.scale(s * face, s);
  const body = pts.map(([px, py], i) => [px + (i ? Math.sin(t * 2.2 + i * 1.1 + seed) * wave * Math.min(1, i / 2) : 0), py - (i ? 0 : 0) - bob / s * Math.min(1, i / 4) + (i ? Math.cos(t * 2.2 + i * 0.9 + seed) * wave * 0.5 : 0)]);
  nagaBody(c, body, r0, r1, p, { flat });
  if (head) { c.save(); c.rotate(tilt + Math.sin(t * 1.5 + seed) * 0.025); const k = r0 / 66; c.scale(k * 1.08, k * 1.08); c.translate(8, -14); nagaHead(c, p, t, o); c.restore(); }
  c.restore();
}
function fanCrown(tone) {
  return cached(`crown-${tone}`, () => {
    const cv = canvas(640, 560), c = cv.getContext('2d'), R = rng(tone === 'far' ? 4 : tone === 'night' ? 9 : 12);
    const cols = { near: ['#22521f', '#37782a', '#6fb040'], far: ['#5c8a6a', '#729f74', '#9cc088'], night: ['#0e2630', '#183a40', '#2c5a58'], deep: ['#143a1c', '#215a26', '#4a8a34'] }[tone];
    c.translate(320, 290);
    const fans = [[-170, -40, 125], [170, -50, 125], [-105, -150, 130], [110, -160, 130], [0, -190, 120], [-190, 80, 100], [195, 76, 100], [-70, -40, 120], [75, -20, 118], [0, 40, 90]];
    fans.forEach(([x, y, r], i) => {
      line(c, [[0, 40], [x * 0.5, y * 0.5 + 4], [x, y]], cols[0], 12);
      const dir = Math.atan2(y - 40, x), n = 17, base = cols[i < 5 ? 0 : 1];
      for (let j = 0; j < n; j++) {
        const a = dir + (j / (n - 1) - 0.5) * 3.9, len = r * (0.78 + 0.34 * R()) * (1 - Math.abs(j / (n - 1) - 0.5) * 0.35);
        const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len + len * 0.28, mx = x + Math.cos(a) * len * 0.6, my = y + Math.sin(a) * len * 0.6 - 6, nx = -Math.sin(a) * len * 0.085, ny = Math.cos(a) * len * 0.085;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx + nx, my + ny, ex, ey); c.quadraticCurveTo(mx - nx, my - ny, x, y); c.fillStyle = j % 2 ? base : shade(base, 0.1); c.fill();
        line(c, [[x, y], [mx, my], [lerp(mx, ex, 0.7), lerp(my, ey, 0.7)]], cols[2], 2.6);
      }
      c.beginPath(); ell(x, y, r * 0.14, r * 0.12)(c); c.fillStyle = cols[0]; c.fill();
    });
    return cv;
  });
}
function chanod(c, x, y, h, t, o = {}) {
  const { tone = 'near', lean = 0, seed = 0 } = o;
  const sway = Math.sin(t * 1.1 + seed) * h * 0.008, tx = x + lean + sway, ty = y - h, w = Math.max(5, h * 0.045);
  const trunk = { near: '#7a5c40', far: '#8a9684', night: '#1a2a34', deep: '#4a3a28' }[tone], mx = x + lean * 0.2, my = y - h * 0.55;
  line(c, [[x, y], [mx, my], [tx, ty]], shade(trunk, -0.3), w);
  line(c, [[x - w * 0.15, y], [mx - w * 0.15, my], [tx - w * 0.1, ty]], shade(trunk, 0.14), w * 0.5);
  for (let i = 1; i < 18; i++) { const k = i / 18, a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, d = k * k, px = a * x + b * mx + d * tx, py = a * y + b * my + d * ty; line(c, [[px - w * 0.5, py], [px + w * 0.5, py - w * 0.12]], shade(trunk, -0.45), Math.max(1.5, w * 0.12)); }
  const cw = h * 0.68, ch = cw * 560 / 640;
  c.save(); c.translate(tx, ty); c.rotate(Math.sin(t * 1.3 + seed * 2) * 0.025); c.drawImage(fanCrown(tone), -cw / 2, -ch * 290 / 560, cw, ch); c.restore();
}
function bush(c, x, y, r, base, seed) {
  const R = rng(seed);
  P(c, (c) => { for (let j = 0; j < 9; j++) { const a = j / 9 * TAU; ell(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.36, r * 0.4, r * 0.3)(c); } ell(x, y, r * 0.8, r * 0.5)(c); }, rgrad(c, x - r * 0.3, y - r * 0.5, 3, r * 1.3, [shade(base, 0.25), base, shade(base, -0.35)]), { sa: 0.2, edge: false });
  for (let i = 0; i < 26; i++) { const a = R() * TAU, d = Math.sqrt(R()); c.beginPath(); ell(x + Math.cos(a) * d * r * 0.85, y + Math.sin(a) * d * r * 0.5, r * 0.11, r * 0.055, -0.8 + R() * 1.6)(c); c.fillStyle = R() > 0.5 ? shade(base, 0.2) : shade(base, -0.25); c.fill(); }
}
function ripples(c, x, y, w, t, a = 1) {
  for (let i = 0; i < 4; i++) { const k = (t * 0.45 + i / 4) % 1, rw = w * (0.55 + k * 0.62); c.beginPath(); c.ellipse(x, y + 8 + i * 6, rw, 14 + k * 40, 0, 0.02 * Math.PI, 0.98 * Math.PI); c.strokeStyle = `rgba(235,252,250,${0.62 * (1 - k) * a})`; c.lineWidth = 6; c.stroke(); }
  const R = rng(Math.round(x + w));
  for (let i = 0; i < 22; i++) { const yy = y + 16 + R() * 170, ww = 30 + R() * 130, xx = x + (R() - 0.5) * w * 1.7 + Math.sin(t * 2 + i) * 18; line(c, [[xx - ww / 2, yy], [xx, yy - 5], [xx + ww / 2, yy]], `rgba(250,255,240,${(0.5 - (yy - y) / 420) * a})`, 5); }
}
function island(c, x, y, s, t, o = {}) {
  const { tone = 'near', reflect = true } = o;
  const night = tone === 'night';
  const green = night ? '#173a38' : '#3c7428';
  c.save(); c.translate(x, y); c.scale(s, s);
  if (reflect) { c.save(); c.globalAlpha *= 0.26; c.scale(1, -0.38); [[-300, 380, -40], [-130, 520, 10], [60, 610, -16], [230, 450, 36], [340, 330, 30]].forEach(([px, h, lean], i) => chanod(c, px + Math.sin(t * 2 + i) * 8, -10, h, t, { tone: night ? 'night' : 'deep', lean, seed: i })); c.restore(); }
  [[-390, 300, -50], [-215, 400, -20], [-20, 450, 14], [150, 380, 22], [300, 440, 40], [420, 270, 40]].forEach(([px, h, lean], i) => chanod(c, px, -50, h, t, { tone: night ? 'night' : 'far', lean, seed: i + 11 }));
  for (let i = 0; i < 12; i++) bush(c, -420 + i * 76, -66 + Math.sin(i * 2.1) * 12, 76, shade(green, 0.16), i + 30);
  [[-300, 480, -40], [-130, 610, 10], [66, 720, -16], [232, 540, 36], [352, 390, 30]].forEach(([px, h, lean], i) => chanod(c, px, -34, h, t, { tone: night ? 'night' : i % 2 ? 'deep' : 'near', lean, seed: i }));
  for (let i = 0; i < 10; i++) bush(c, -432 + i * 96, -30 + Math.sin(i * 3.3) * 10, 82 - (i === 0 || i === 9 ? 22 : 0), green, i + 60);
  P(c, (c) => { c.moveTo(-492, 4); c.quadraticCurveTo(-420, -42, -300, -22); c.quadraticCurveTo(0, -48, 330, -24); c.quadraticCurveTo(450, -40, 496, 4); c.quadraticCurveTo(0, 46, -492, 4); }, vgrad(c, -40, 36, night ? ['#1c3a30', '#0c1a1c'] : ['#6a8a30', '#5a4422', '#33250f']), { sa: 0.28 });
  const R = rng(8); for (let i = 0; i < 40; i++) { const px = -450 + R() * 900, py = -6 + R() * 20; line(c, [[px, py], [px + (R() - 0.5) * 14, py + 12 + R() * 18]], night ? 'rgba(10,24,24,.7)' : 'rgba(60,40,16,.7)', 4); }
  c.restore();
  ripples(c, x, y + 22 * s, 470 * s, t, night ? 0.5 : 1);
}
function mist(c, y, t, a = 1, color = '255,246,226') {
  for (let i = 0; i < 9; i++) { const x = ((i * 190 + t * (14 + i * 3)) % 1700) - 300, yy = y + Math.sin(i * 2.7) * 60; c.save(); c.translate(x, yy); c.scale(1, 0.22); c.fillStyle = rgrad(c, 0, 0, 10, 250, [`rgba(${color},${0.5 * a})`, `rgba(${color},0)`]); c.beginPath(); c.arc(0, 0, 250, 0, TAU); c.fill(); c.restore(); }
}
function underwater(c, t, o = {}) {
  const { top = -600, bed = 1760 } = o;
  c.fillStyle = vgrad(c, top, 1900, ['#5cc0b0', '#25807e', '#0f4658', '#06202e']); c.fillRect(-300, top, W + 600, 2900 - top);
  c.save(); c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 7; i++) { const x = -80 + i * 210 + Math.sin(t * 0.6 + i) * 50; c.fillStyle = vgrad(c, Math.max(top, 0), 1500, ['rgba(190,255,220,.17)', 'rgba(190,255,220,0)']); c.beginPath(); c.moveTo(x - 30, Math.max(top, -100)); c.lineTo(x + 50, Math.max(top, -100)); c.lineTo(x + 330, 1500); c.lineTo(x + 90, 1500); c.fill(); }
  c.restore();
  P(c, (c) => { c.moveTo(-300, bed + 20); c.quadraticCurveTo(140, bed - 90, 420, bed); c.quadraticCurveTo(760, bed + 70, 1000, bed - 40); c.quadraticCurveTo(1200, bed - 100, 1400, bed - 20); c.lineTo(1400, 2400); c.lineTo(-300, 2400); }, vgrad(c, bed - 100, bed + 300, ['#4a6a52', '#22392e', '#0c1a16']), { sa: 0.3 });
  const R = rng(37);
  for (let i = 0; i < 34; i++) { const x = -100 + R() * 1280, h = 90 + R() * 230, y = bed + 10 + R() * 90, sw = Math.sin(t * 1.4 + i) * 26; line(c, [[x, y], [x - sw * 0.4, y - h * 0.5], [x + sw, y - h]], i % 2 ? '#1f5a3c' : '#2e7248', 11); }
  for (let i = 0; i < 46; i++) { const ph = (t * (0.05 + R() * 0.09) + R()) % 1, x = R() * 1080 + Math.sin(t + i) * 14, y = 1700 - ph * 1500; if (y < top + 30) continue; c.beginPath(); c.arc(x, y, 3 + R() * 9, 0, TAU); c.strokeStyle = 'rgba(220,255,244,.42)'; c.lineWidth = 3; c.stroke(); }
}
function floatMat(c, x, y, s, t) {
  c.save(); c.translate(x, y + Math.sin(t * 1.6) * 6); c.scale(s, s);
  const R = rng(55);
  for (let i = 0; i < 150; i++) { const px = -430 + R() * 860, len = (60 + R() * 220) * (1 - Math.pow(Math.abs(px) / 520, 2)), sw = Math.sin(t * 1.7 + i) * 12, py = 90 + R() * 60; line(c, [[px, py], [px + sw * 0.4 + (R() - 0.5) * 30, py + len * 0.55], [px + sw, py + len]], i % 3 ? '#8a6636' : '#5e4220', 3 + R() * 5); }
  P(c, (c) => { c.moveTo(-476, -6); c.lineTo(476, -6); c.quadraticCurveTo(500, 70, 420, 130); c.quadraticCurveTo(320, 190, 200, 168); c.quadraticCurveTo(80, 220, -60, 180); c.quadraticCurveTo(-220, 214, -330, 160); c.quadraticCurveTo(-500, 130, -476, -6); }, vgrad(c, 0, 200, ['#7a5a2c', '#5a3c1a', '#35220e']), { sa: 0.35, sy: 18 });
  for (let i = 0; i < 260; i++) { const px = -445 + R() * 890, py = 6 + R() * 160 * (1 - Math.pow(Math.abs(px) / 540, 3)); line(c, [[px, py], [px + (R() - 0.5) * 60, py + (R() - 0.4) * 22]], R() > 0.5 ? 'rgba(190,140,70,.6)' : 'rgba(30,18,6,.55)', 4); }
  P(c, box(-482, -26, 964, 38, 18), vgrad(c, -26, 12, ['#8cb43c', '#4e7424', '#34501a']));
  for (let i = 0; i < 11; i++) bush(c, -420 + i * 84, -40 + Math.sin(i * 2.2) * 8, 54, '#3c7428', i + 90);
  c.restore();
}
function quill(c, x, y, len, a, w = 14) {
  const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, nx = -Math.sin(a) * w / 2, ny = Math.cos(a) * w / 2;
  P(c, poly([[x + nx * 0.5, y + ny * 0.5], [x + (ex - x) * 0.35 + nx, y + (ey - y) * 0.35 + ny], [ex, ey], [x + (ex - x) * 0.35 - nx, y + (ey - y) * 0.35 - ny], [x - nx * 0.5, y - ny * 0.5]]), '#f4ecd8', { sa: 0.2 });
  [[0.18, 0.34], [0.52, 0.68]].forEach(([a0, a1]) => line(c, [[lerp(x, ex, a0), lerp(y, ey, a0)], [lerp(x, ex, a1), lerp(y, ey, a1)]], '#3a2618', w * 0.62, 'butt'));
}
function porcupine(c, x, y, s, t, face = 1) {
  c.save(); c.translate(x, y); c.scale(s * face, s);
  c.fillStyle = 'rgba(25,10,4,.35)'; c.beginPath(); c.ellipse(0, 8, 170, 26, 0, 0, TAU); c.fill();
  const R = rng(19);
  for (let i = 0; i < 54; i++) { const k = i / 54, a = Math.PI * (0.9 + k * 0.82), bx = -30 + Math.cos(a) * 66, by = -84 + Math.sin(a) * 44; quill(c, bx, by, 110 + R() * 80, a + (R() - 0.5) * 0.35 + Math.sin(t * 3 + i) * 0.02, 12); }
  [-62, -14, 40].forEach((px, i) => limb(c, [[px, -50], [px + Math.sin(t * 6 + i) * 4, -4]], '#4a3424', 24));
  vol(c, ell(-14, -72, 100, 62), '#6e5038', -14, -72, 104);
  for (let i = 0; i < 24; i++) { const a = Math.PI * (1.02 + R() * 0.7), rr = R(); quill(c, -26 + Math.cos(a) * 60 * rr, -80 + Math.sin(a) * 34 * rr, 70 + R() * 56, a - 0.3, 9); }
  vol(c, (c) => { c.moveTo(46, -122); c.quadraticCurveTo(118, -128, 152, -68); c.quadraticCurveTo(158, -46, 130, -40); c.quadraticCurveTo(76, -30, 44, -62); c.closePath(); }, '#9a7452', 90, -82, 74);
  vol(c, ell(56, -118, 17, 21, -0.4), '#8a6444', 56, -118, 22);
  c.beginPath(); ell(104, -84, 15, 16)(c); c.fillStyle = '#fff'; c.fill(); c.beginPath(); ell(109, -83, 9, 10)(c); c.fillStyle = '#180c06'; c.fill(); c.beginPath(); ell(106, -87, 3.5, 3.5)(c); c.fillStyle = '#fff'; c.fill();
  vol(c, ell(152, -60, 13, 11), '#33201a', 152, -60, 14); line(c, [[112, -50], [128, -45], [142, -49]], '#3a2014', 4);
  c.restore();
}
function catfish(c, x, y, s, t, face = 1, tilt = 0) {
  c.save(); c.translate(x, y + Math.sin(t * 2) * 10); c.scale(s * face, s); c.rotate(tilt);
  const w = Math.sin(t * 5) * 30;
  P(c, (c) => { c.moveTo(-250, -8); c.quadraticCurveTo(-330, -50 + w * 0.5, -392, -112 + w); c.quadraticCurveTo(-356, -20 + w, -394, 96 + w); c.quadraticCurveTo(-320, 36 + w * 0.5, -250, 22); }, vgrad(c, -110, 100, ['#8a98a0', '#55646e']));
  P(c, (c) => { c.moveTo(-40, -104); c.quadraticCurveTo(-30, -190, -104, -208); c.quadraticCurveTo(-96, -140, -140, -86); }, '#66767e');
  P(c, (c) => { c.moveTo(300, 6); c.bezierCurveTo(298, -88, 160, -122, 20, -112); c.bezierCurveTo(-110, -102, -190, -42, -266, -14); c.lineTo(-266, 28); c.bezierCurveTo(-180, 62, -80, 118, 70, 120); c.bezierCurveTo(210, 122, 304, 86, 300, 6); }, vgrad(c, -115, 122, ['#6c7e88', '#9aaab0', '#dfe4df', '#f4f2e8']), { sa: 0.3, sy: 14 });
  line(c, [[-190, -22], [-20, -72], [180, -84]], 'rgba(255,255,255,.35)', 14);
  P(c, (c) => { c.moveTo(110, 68); c.quadraticCurveTo(60, 168 + w * 0.3, -6, 172 + w * 0.4); c.quadraticCurveTo(34, 116, 50, 62); }, '#7e8e96');
  line(c, [[180, -62], [158, 0], [178, 68]], 'rgba(40,56,64,.5)', 7);
  line(c, [[298, 28], [262, 44], [214, 40]], '#33444c', 9);
  c.beginPath(); ell(240, -2, 23, 23)(c); c.fillStyle = '#fff'; c.fill(); c.beginPath(); ell(247, 0, 13, 14)(c); c.fillStyle = '#10181c'; c.fill(); c.beginPath(); ell(243, -5, 5, 5)(c); c.fillStyle = '#fff'; c.fill();
  line(c, [[286, 38], [310, 70 + w * 0.2]], '#55646e', 5);
  c.restore();
}
function elephant(c, x, y, s, t, color) {
  c.save(); c.translate(x, y); c.scale(s, s);
  [[-150, 0], [-70, 8], [80, 0], [160, 8]].forEach(([px, d]) => line(c, [[px, -170], [px + d, -4]], color, 66, 'butt'));
  c.fillStyle = color;
  c.beginPath(); ell(-6, -240, 230, 150)(c); c.fill(); c.beginPath(); ell(190, -320, 118, 112, 0.2)(c); c.fill();
  line(c, [[270, -330], [330, -250], [330, -130], [352, -62 + Math.sin(t * 2) * 10], [400, -80 + Math.sin(t * 2) * 14]], color, 46);
  c.beginPath(); c.moveTo(170, -400); c.bezierCurveTo(40, -430 + Math.sin(t * 2.4) * 10, 20, -250, 120, -200); c.bezierCurveTo(170, -230, 200, -300, 170, -400); c.fill();
  line(c, [[-226, -280], [-262, -220], [-250, -160]], color, 14);
  line(c, [[150, -396], [80, -380], [56, -300], [80, -236], [122, -208]], 'rgba(255,200,150,.25)', 8);
  c.restore();
}
function parcel(c, x, y, s, t, o = {}) {
  const { quills = 0 } = o;
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(25,10,4,.35)'; c.beginPath(); c.ellipse(0, 10, 190, 34, 0, 0, TAU); c.fill();
  for (let i = 0; i < quills; i++) { const k = quills > 1 ? i / (quills - 1) : 0.5; quill(c, -50 + k * 110, -120, 330 + (i % 2) * 60, -2.15 + k * 1.15 + Math.sin(t * 2.4 + i) * 0.025, 22); }
  P(c, (c) => { c.moveTo(-168, 6); c.quadraticCurveTo(-186, -90, -92, -122); c.lineTo(-28, -182); c.quadraticCurveTo(4, -150, 30, -168); c.lineTo(96, -124); c.quadraticCurveTo(188, -88, 166, 6); c.quadraticCurveTo(0, 36, -168, 6); }, lgrad(c, -170, -150, 150, 20, ['#8cc048', '#4e8a2c', '#28581a']), { sa: 0.32, sy: 14 });
  P(c, (c) => { c.moveTo(-166, 2); c.quadraticCurveTo(-110, -96, 8, -128); c.quadraticCurveTo(-30, -60, -20, 20); c.quadraticCurveTo(-100, 26, -166, 2); }, lgrad(c, -150, -120, -20, 20, ['#a8d45c', '#5a982f']), { sa: 0.22 });
  for (let i = 0; i < 7; i++) line(c, [[-150 + i * 24, 4 - i * 3], [-40 + i * 8, -110 + i * 3]], 'rgba(230,255,170,.28)', 3);
  for (let i = 0; i < 6; i++) line(c, [[40 + i * 22, 8 - i * 2], [4 + i * 12, -126 + i * 8]], 'rgba(10,40,6,.35)', 3);
  line(c, [[-150, -42], [0, -58], [150, -42]], '#d8b46a', 17); line(c, [[-150, -45], [0, -61], [150, -45]], '#f4dca0', 6);
  c.restore();
}
function fruits(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  P(c, (c) => { c.moveTo(-150, 6); c.quadraticCurveTo(-90, -42, 0, -30); c.quadraticCurveTo(100, -44, 150, 6); c.quadraticCurveTo(0, 46, -150, 6); }, vgrad(c, -40, 40, ['#7ab23c', '#3c7424']), { sa: 0.3 });
  for (let i = 0; i < 4; i++) line(c, [[-60 + i * 8, -30 - i * 4], [-120 + i * 26, -80 - i * 4], [-96 + i * 40, -112 + i * 6]], '#8a6a14', 24), line(c, [[-60 + i * 8, -34 - i * 4], [-120 + i * 26, -82 - i * 4], [-96 + i * 40, -114 + i * 6]], '#ffd435', 15);
  [[40, -34, 34, '#ee8a1c'], [96, -22, 30, '#f2a81e'], [58, -76, 30, '#d8402c'], [-10, -18, 28, '#8ab830'], [-70, -8, 24, '#d8402c']].forEach(([px, py, r, col]) => { vol(c, ell(px, py, r, r * 0.95), col, px, py, r); line(c, [[px, py - r], [px + 8, py - r - 14]], '#4a6a1c', 6); });
  c.restore();
}
function waveRow(c, y, amp, t, color, speed = 1) {
  const off = (t * 120 * speed) % 260;
  P(c, (c) => { c.moveTo(-600, y); for (let x = -600; x <= 1700; x += 260) { c.quadraticCurveTo(x + off + 90, y - amp * 1.7, x + off + 175, y - amp * 0.5); c.quadraticCurveTo(x + off + 190, y + amp * 0.3, x + off + 260, y); } c.lineTo(1800, H + 400); c.lineTo(-600, H + 400); c.closePath(); }, vgrad(c, y - amp, y + 420, [shade(color, 0.35), color, shade(color, -0.45)]), { sy: -8, sa: 0.24 });
  for (let x = -600; x <= 1700; x += 260) line(c, [[x + off + 40, y - amp * 0.55], [x + off + 105, y - amp * 1.12], [x + off + 168, y - amp * 0.56]], 'rgba(240,250,255,.7)', 8);
}
function bridge(c, t) {
  const far = { y: 1030, w: 80 }, near = { y: 1780, w: 360 };
  const at = (k, side) => [540 + side * lerp(far.w, near.w, k), lerp(far.y, near.y, k)];
  P(c, poly([at(0, -1), at(0, 1), at(1.2, 1), at(1.2, -1)]), vgrad(c, far.y, near.y, ['#c89a64', '#9a6a3c', '#5e3c1e']), { sa: 0.3, sy: 16 });
  for (let i = 0; i < 24; i++) { const k = Math.pow(i / 23, 1.5) * 1.2; line(c, [at(k, -1), at(k, 1)], 'rgba(50,26,8,.45)', 2 + k * 7); }
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 8; i++) { const k = Math.pow(i / 7, 1.4), [x, y] = at(k, side); limb(c, [[x, y], [x, y - lerp(34, 170, k)]], '#e0a824', lerp(7, 30, k)); }
    const pts = []; for (let i = 0; i <= 10; i++) { const k = Math.pow(1 - i / 10, 1.15) * 0.8, [x, y] = at(k + 0.02, side); pts.push([x, y - lerp(44, 200, k) + Math.sin(i * 1.9 + t * 1.6) * lerp(4, 20, k)]); }
    // ลำตัวนาคเป็นราว จากปลายไกลมาหัวด้านหน้า
    const local = pts.map(([x, y]) => [(x - pts[0][0]) * -side, y - pts[0][1]]);
    c.save(); c.translate(pts[0][0], pts[0][1]); c.scale(-side, 1);
    nagaBody(c, local, 40, 8, NG[side < 0 ? 'green' : 'gold'], { noTail: true });
    c.restore();
    c.save(); c.translate(pts[0][0] - side * 0, pts[0][1] - 8); c.scale(side * 0.8, 0.8); nagaHead(c, NG[side < 0 ? 'green' : 'gold'], t, { mood: 'calm', gape: 0.4, seed: side + 3 }); c.restore();
  });
}
function sacredForest(c, t) {
  c.fillStyle = vgrad(c, -200, 1900, ['#bfe4b0', '#5e9a5c', '#28583a', '#0e2a1c']); c.fillRect(-300, -600, W + 600, 2900);
  glow(c, 540, 260, 720, 'rgba(255,250,200,.6)');
  for (let i = 0; i < 9; i++) chanod(c, -80 + i * 155, 930, 520 + (i * 137 % 240), t, { tone: 'far', lean: (i % 3 - 1) * 34, seed: i });
  for (let i = 0; i < 12; i++) bush(c, -60 + i * 108, 920 + Math.sin(i * 2) * 20, 110, '#4a8444', i + 5);
  [[-40, 880], [150, 760], [930, 780], [1120, 900]].forEach(([x, h], i) => chanod(c, x, 1180, h, t, { tone: i % 2 ? 'deep' : 'near', lean: i < 2 ? -30 : 30, seed: i + 20 }));
  P(c, (c) => { c.moveTo(-300, 990); c.quadraticCurveTo(540, 940, 1400, 990); c.lineTo(1400, 2400); c.lineTo(-300, 2400); }, vgrad(c, 960, 1800, ['#5a7a34', '#3a4a22', '#161e10']), { sa: 0.3 });
  groundDetail(c, -150, 1030, 1400, 720, 'day', t, 61, 90);
  for (let i = 0; i < 7; i++) bush(c, i < 4 ? -40 + i * 56 : 900 + (i - 4) * 90, 1060 + (i % 3) * 22, 74, '#33662a', i + 44);
}
return { naga, nagaHead, chanod, bush, ripples, island, mist, underwater, floatMat, porcupine, catfish, elephant, parcel, fruits, waveRow, bridge, sacredForest };
})();
