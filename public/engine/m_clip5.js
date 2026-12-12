'use strict';
// ท้าวเวสสุวรรณ ไร่อ้อย ศาลา คัมภีร์ สวรรค์ ผ้ายันต์
const C5 = (() => {
// ----- จากคลิป 5 -----
const LAYER = canvas(W, H);
function layer(c, fn, a = 1, tint = null, ta = 1) {
  const g = LAYER.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
  g.save(); g.setTransform(c.getTransform()); fn(g); g.restore();
  if (tint) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = ta; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha *= a; c.drawImage(LAYER, 0, 0); c.restore();
}
const GOLD = ['#fff4b0', '#f2b822', '#a86a08'];
const gv = (c, y0, y1) => vgrad(c, y0, y1, GOLD);
const gh = (c, x0, x1) => lgrad(c, x0, 0, x1, 0, ['#fff2a8', '#eaae1e', '#8c5606']);
function gem(c, x, y, r, col = '#d8342c') { P(c, ell(x, y, r * 1.45, r * 1.45), '#ffe27a', { sa: 0.2 }); vol(c, ell(x, y, r, r), col, x, y, r); c.beginPath(); ell(x - r * 0.3, y - r * 0.34, r * 0.24, r * 0.24)(c); c.fillStyle = '#fff'; c.fill(); }
function yakHead(c, t, o) {
  const { skin = '#2f8a5c', kind = false } = o;
  const dk = shade(skin, -0.55);
  [-1, 1].forEach((m) => {
    P(c, (c) => { c.moveTo(m * 92, 36); c.bezierCurveTo(m * 190, 30, m * 176, -56, m * 188, -118); c.bezierCurveTo(m * 140, -86, m * 136, -50, m * 96, -62); c.closePath(); }, gv(c, -118, 36), { sa: 0.3 });
    line(c, [[m * 118, 14], [m * 158, -20], [m * 168, -80]], 'rgba(130,70,0,.7)', 6);
    vol(c, ell(m * 108, 4, 26, 34, m * 0.12), skin, m * 108, 4, 34);
    gem(c, m * 118, 52, 13); P(c, poly([[m * 108, 66], [m * 130, 66], [m * 119, 104]]), gv(c, 66, 104), { sa: 0.2 });
  });
  vol(c, (c) => { c.moveTo(0, -102); c.bezierCurveTo(70, -104, 112, -60, 108, -6); c.bezierCurveTo(122, 52, 82, 116, 0, 120); c.bezierCurveTo(-82, 116, -122, 52, -108, -6); c.bezierCurveTo(-112, -60, -70, -104, 0, -102); }, skin, 0, 0, 130);
  [-1, 1].forEach((m) => { c.beginPath(); ell(m * 68, 28, 34, 24)(c); c.fillStyle = rgrad(c, m * 68, 28, 2, 36, ['rgba(255,190,110,.36)', 'rgba(255,190,110,0)']); c.fill(); });
  // ตา
  const blink = (t * 0.9 + 0.4) % 3.6 < 0.11;
  [-1, 1].forEach((m) => {
    const ex = m * 44, ey = -14;
    if (blink) { P(c, ell(ex, ey, 34, 30), shade(skin, -0.12), { shadow: false }); line(c, [[ex - 30, ey], [ex, ey + 12], [ex + 30, ey]], dk, 8); return; }
    P(c, ell(ex, ey, 36, 33), gv(c, ey - 36, ey + 36), { sa: 0.2 });
    c.beginPath(); ell(ex, ey, 30, 27)(c); c.fillStyle = rgrad(c, ex - 6, ey - 6, 3, 34, [[0, '#ffffff'], [0.75, '#f6ecd8'], [1, '#c9b490']]); c.fill();
    const px = ex - m * 4, py = ey + 5;
    c.beginPath(); ell(px, py, 15, 15)(c); c.fillStyle = '#c4501c'; c.fill(); c.beginPath(); ell(px, py, 10, 10)(c); c.fillStyle = '#140804'; c.fill(); c.beginPath(); ell(px - 5, py - 5, 4.5, 4.5)(c); c.fillStyle = '#fff'; c.fill();
    if (kind) { c.beginPath(); c.moveTo(ex - 32, ey - 6); c.quadraticCurveTo(ex, ey - 46, ex + 32, ey - 6); c.quadraticCurveTo(ex, ey - 15, ex - 32, ey - 6); c.fillStyle = shade(skin, 0.06); c.fill(); line(c, [[ex - 31, ey - 6], [ex, ey - 16], [ex + 31, ey - 6]], dk, 6); }
  });
  // คิ้ว
  [-1, 1].forEach((m) => {
    const lift = kind ? 8 : 0;
    P(c, (c) => { c.moveTo(m * 6, -40 - lift * 1.4); c.bezierCurveTo(m * 24, -76, m * 74, -62, m * 104, -88 + lift * 2); c.bezierCurveTo(m * 94, -58, m * 66, -42, m * 40, -52); c.bezierCurveTo(m * 26, -54, m * 14, -46, m * 6, -40 - lift * 1.4); }, '#14241a', { sa: 0.2, edge: false, shadow: false });
    line(c, [[m * 12, -50 - lift], [m * 52, -72], [m * 98, -84 + lift * 2]], '#f6c63c', 5);
  });
  // ปาก ฟัน เขี้ยว
  const up = kind ? 14 : 0;
  P(c, (c) => { c.moveTo(-72, 58 - up); c.quadraticCurveTo(0, 42, 72, 58 - up); c.quadraticCurveTo(48, 104, 0, 102); c.quadraticCurveTo(-48, 104, -72, 58 - up); }, '#5c120e', { sa: 0.2 });
  P(c, (c) => { c.moveTo(-60, 59 - up * 0.8); c.quadraticCurveTo(0, 48, 60, 59 - up * 0.8); c.quadraticCurveTo(0, 74, -60, 59 - up * 0.8); }, '#fbf4e2', { shadow: false });
  for (let i = -3; i <= 3; i++) line(c, [[i * 15, 54], [i * 15, 65]], 'rgba(120,90,60,.45)', 2.5);
  line(c, [[-34, 90], [0, 95], [34, 90]], '#c4564a', 9);
  [-1, 1].forEach((m) => P(c, (c) => { c.moveTo(m * 36, 94); c.quadraticCurveTo(m * 76, 82, m * 70, 28); c.quadraticCurveTo(m * 56, 62, m * 30, 74); c.closePath(); }, lgrad(c, 0, 28, 0, 94, ['#ffffff', '#f2e6c4']), { sa: 0.28 }));
  line(c, [[-74, 60 - up], [0, 41], [74, 60 - up]], '#e8b43a', 7);
  // จมูก
  vol(c, (c) => { c.moveTo(0, -24); c.quadraticCurveTo(16, -4, 36, 22); c.quadraticCurveTo(36, 40, 14, 36); c.quadraticCurveTo(0, 46, -14, 36); c.quadraticCurveTo(-36, 40, -36, 22); c.quadraticCurveTo(-16, -4, 0, -24); }, skin, -2, 12, 42);
  [-1, 1].forEach((m) => { c.beginPath(); ell(m * 17, 31, 8, 5, m * 0.4)(c); c.fillStyle = dk; c.fill(); });
  [-1, 1].forEach((m) => line(c, [[m * 22, 42], [m * 62, 34], [m * 86, 14 - up]], '#14241a', 7));
  line(c, [[-26, 112], [0, 122], [26, 112]], '#f6c63c', 7);
  // กระบังหน้าและชฎา
  [[-80, 96, 40], [-116, 74, 34], [-146, 56, 32], [-174, 40, 30], [-200, 28, 30]].forEach(([y, w, h]) => { P(c, (c) => { c.moveTo(-w - 8, y); c.quadraticCurveTo(0, y - 18, w + 8, y); c.lineTo(w * 0.76, y - h); c.quadraticCurveTo(0, y - h - 12, -w * 0.76, y - h); c.closePath(); }, gv(c, y - h, y), { sa: 0.28 }); for (let k = -3; k <= 3; k++) P(c, poly([[k * w / 3.6 - 9, y - 8], [k * w / 3.6, y - 28], [k * w / 3.6 + 9, y - 8]]), '#ffe88a', { shadow: false }); });
  P(c, (c) => { c.moveTo(-24, -232); c.quadraticCurveTo(-10, -290, 4, -352); c.quadraticCurveTo(12, -290, 24, -232); c.closePath(); }, gv(c, -352, -232), { sa: 0.24 });
  sparkle(c, 4, -356, 22, 0.5 + 0.5 * Math.sin(t * 4));
  [[0, -104, 15], [-52, -96, 10], [52, -96, 10]].forEach(([x, y, r]) => gem(c, x, y, r));
  gem(c, 0, -150, 9, '#2f9a7a');
}
function yaksha(c, x, y, s, t, o = {}) {
  const { skin = '#2f8a5c', cloth = '#b4281e', kind = false, club = true, shadow = true } = o;
  c.save(); c.translate(x, y); c.scale(s, s);
  const br = Math.sin(t * 1.8) * 4;
  if (shadow) { c.fillStyle = 'rgba(20,6,2,.4)'; c.beginPath(); c.ellipse(0, 10, 300, 40, 0, 0, TAU); c.fill(); }
  [-1, 1].forEach((m) => {
    limb(c, [[m * 108, -230], [m * 148, -130], [m * 134, -30]], skin, 74);
    line(c, [[m * 112, -48], [m * 164, -44]], '#f2b822', 20);
    vol(c, ell(m * 156, -14, 62, 30, m * 0.08), skin, m * 156, -14, 62); for (let i = 0; i < 3; i++) line(c, [[m * (178 + i * 12), -18], [m * (182 + i * 12), 2]], 'rgba(10,30,18,.4)', 4);
  });
  // สนับเพลาและผ้านุ่ง
  [-1, 1].forEach((m) => {
    P(c, (c) => { c.moveTo(0, -410); c.lineTo(m * 128, -404); c.bezierCurveTo(m * 196, -340, m * 196, -250, m * 160, -206); c.quadraticCurveTo(m * 110, -180, m * 68, -208); c.quadraticCurveTo(m * 40, -270, 0, -300); c.closePath(); }, rgrad(c, m * 90, -360, 10, 220, [shade(cloth, 0.2), cloth, shade(cloth, -0.4)]), { sa: 0.3 });
    line(c, [[m * 162, -216], [m * 112, -188], [m * 66, -218]], '#f6c548', 16);
    for (let i = 0; i < 3; i++) line(c, [[m * (50 + i * 36), -390], [m * (70 + i * 38), -320], [m * (66 + i * 34), -240]], 'rgba(255,214,120,.45)', 5);
  });
  P(c, poly([[-58, -402], [58, -402], [44, -250], [0, -150], [-44, -250]]), gh(c, -58, 58), { sa: 0.35 });
  P(c, poly([[-34, -386], [34, -386], [24, -262], [0, -204], [-24, -262]]), vgrad(c, -386, -204, ['#d8402c', '#7a1410']), { shadow: false });
  [-350, -298, -252].forEach((gy, i) => gem(c, 0, gy, 13 - i * 2, i === 1 ? '#2f9a7a' : '#d8342c'));
  // ลำตัว
  vol(c, (c) => { c.moveTo(-150, -606 + br); c.quadraticCurveTo(0, -652 + br, 150, -606 + br); c.bezierCurveTo(176, -540, 112, -470, 108, -396); c.lineTo(-108, -396); c.bezierCurveTo(-112, -470, -176, -540, -150, -606 + br); }, shade(cloth, -0.06), 0, -520, 180);
  [-1, 1].forEach((m) => { line(c, [[m * 130, -590], [m * 30, -500], [m * -50, -420]], '#8c5606', 26); line(c, [[m * 130, -594], [m * 30, -504], [m * -50, -424]], '#f6c548', 16); });
  gem(c, 0, -484, 22);
  P(c, box(-122, -420, 244, 44, 14), gv(c, -420, -376), { sa: 0.3 }); [-84, -42, 42, 84].forEach((gx) => gem(c, gx, -398, 9, '#2f9a7a')); gem(c, 0, -398, 16);
  // อินทรธนู
  [-1, 1].forEach((m) => { P(c, (c) => { c.moveTo(m * 110, -604); c.bezierCurveTo(m * 190, -620, m * 224, -650, m * 262, -716); c.bezierCurveTo(m * 266, -620, m * 236, -560, m * 160, -546); c.closePath(); }, gv(c, -716, -546), { sa: 0.3 }); line(c, [[m * 150, -590], [m * 206, -612], [m * 240, -672]], 'rgba(130,70,0,.65)', 6); });
  // คอและกรองคอ
  limb(c, [[0, -640 + br], [0, -590 + br]], skin, 110);
  P(c, (c) => { c.moveTo(-108, -612 + br); c.quadraticCurveTo(0, -576 + br, 108, -612 + br); for (let i = 6; i >= -6; i--) { const px = i * 17, d = 70 - Math.abs(i) * 7; c.lineTo(px, -594 + br + d - Math.abs(i) * 1.5 + (i % 2 ? -22 : 12)); } c.closePath(); }, gv(c, -612, -510), { sa: 0.3 });
  gem(c, 0, -560 + br, 14);
  // กระบอง
  if (club) {
    P(c, (c) => { c.moveTo(-24, -452); c.lineTo(24, -452); c.bezierCurveTo(34, -300, 76, -190, 78, -62); c.quadraticCurveTo(80, 22, 0, 26); c.quadraticCurveTo(-80, 22, -78, -62); c.bezierCurveTo(-76, -190, -34, -300, -24, -452); c.closePath(); }, gh(c, -70, 70), { sa: 0.4, sx: 10, sy: 14 });
    [[-330, 36], [-210, 55], [-84, 76]].forEach(([yy, w]) => { line(c, [[-w, yy], [0, yy + 16], [w, yy]], '#a8200e', 22); line(c, [[-w, yy - 15], [0, yy + 1], [w, yy - 15]], '#fff0a0', 7); gem(c, 0, yy + 15, 8, '#2f9a7a'); });
    line(c, [[-12, -430], [-40, -150], [-46, -50]], 'rgba(255,252,220,.6)', 9);
    P(c, ell(0, -470, 40, 30), gv(c, -500, -440), { sa: 0.3 });
  }
  // แขนและมือ
  [-1, 1].forEach((m) => {
    const elbow = club ? [m * 232, -452] : [m * 232, -430], h = club ? [m * 40, -478 + m * 16] : [m * 196, -330];
    limb(c, [[m * 158, -566], elbow, h], skin, 76);
    line(c, [[m * 168, -500], [m * 232, -520]], '#f2b822', 24); gem(c, m * 204, -510, 10);
    const wx = lerp(elbow[0], h[0], 0.74), wy = lerp(elbow[1], h[1], 0.74); line(c, [[wx - m * 4, wy - 40], [wx + m * 6, wy + 36]], '#f2b822', 20);
  });
  [-1, 1].forEach((m) => {
    const h = club ? [m * 22, -478 + m * 16] : [m * 196, -326];
    vol(c, ell(h[0], h[1], 48, 40), skin, h[0], h[1], 48); for (let i = -1; i <= 1; i++) line(c, [[h[0] - m * 34, h[1] + i * 18], [h[0] + m * 6, h[1] + i * 18 + 3]], 'rgba(10,30,18,.45)', 4.5);
  });
  c.translate(0, -704 + br); c.scale(1.04, 1.02); yakHead(c, t, { skin, kind });
  c.restore();
}
function yakHall(c, t, cy = 780) {
  c.fillStyle = vgrad(c, -400, 1920, ['#170a22', '#4a1030', '#9a2c20', '#3a0e0e']); c.fillRect(-400, -700, W + 800, 3100);
  glow(c, 540, cy, 760, 'rgba(255,170,60,.55)');
  c.save(); c.translate(540, cy); c.rotate(t * 0.06); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 24; i++) { c.rotate(TAU / 24); c.fillStyle = 'rgba(255,200,110,.08)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-60, -1400); c.lineTo(60, -1400); c.fill(); } c.restore();
  for (let i = 0; i <= 30; i++) { const a = Math.PI * 0.86 + (i / 30) * Math.PI * 1.28, x = 540 + Math.cos(a) * 440, y = cy + Math.sin(a) * 520; P(c, (c) => { const ux = Math.cos(a), uy = Math.sin(a); c.moveTo(x - uy * 30, y + ux * 30); c.quadraticCurveTo(x + ux * 70 - uy * 30, y + uy * 90 + ux * 30, x + ux * 96 + uy * 14, y + uy * 118 - ux * 14); c.quadraticCurveTo(x + ux * 30 + uy * 26, y + uy * 40 - ux * 26, x + uy * 30, y - ux * 30); c.closePath(); }, rgrad(c, x, y, 2, 120, ['#ffe27a', '#d8901a', '#7a3a08']), { sa: 0.2 }); }
  [-70, 1000].forEach((x) => { P(c, box(x, -300, 150, 2100, 10), lgrad(c, x, 0, x + 150, 0, ['#a8362a', '#6e1c18', '#30080a'])); [120, 560, 1420].forEach((y) => P(c, box(x - 14, y, 178, 52, 10), gv(c, y, y + 52))); });
  c.fillStyle = vgrad(c, 1640, 1920, ['#7a3020', '#240a0a']); c.fillRect(-400, 1660, W + 800, 1100);
  twinkle(c, t, 151, 26, 80, 200, 920, 1300, 22);
}
function underLight(c, t, a = 1) {
  c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = vgrad(c, 800, 1900, ['rgba(255,150,40,0)', `rgba(255,170,60,${0.34 * a + 0.04 * Math.sin(t * 7) * a})`]); c.fillRect(-400, 800, W + 800, 1600); c.restore();
}
function smoke(c, x, y, t, a, n = 14, spread = 130, seed = 3) {
  if (a <= 0) return;
  const R = rng(seed);
  for (let i = 0; i < n; i++) { const ph = (t * (0.24 + R() * 0.2) + R()) % 1, px = x + (R() - 0.5) * spread + Math.sin(ph * 5 + i) * 40 * ph, py = y - ph * 420, r = 26 + ph * 80; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fillStyle = rgrad(c, px, py, 2, r, [`rgba(244,226,208,${0.45 * a * (1 - ph)})`, 'rgba(244,226,208,0)']); c.fill(); }
}
function tube(c, x, y, s, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  P(c, (c) => { c.moveTo(-34, -142); c.lineTo(34, -142); c.lineTo(32, -4); c.quadraticCurveTo(0, 12, -32, -4); c.closePath(); }, lgrad(c, -34, 0, 34, 0, ['#f2dc8a', '#c8a844', '#6e5a1a']), { sa: 0.3 });
  [-96, -34].forEach((yy) => { line(c, [[-33, yy], [0, yy + 8], [33, yy]], '#7a6420', 9); line(c, [[-32, yy - 8], [0, yy], [32, yy - 8]], 'rgba(255,245,190,.7)', 4); });
  line(c, [[-20, -132], [-18, -12]], 'rgba(255,252,220,.55)', 7);
  P(c, ell(0, -142, 36, 13), '#e8d48a', { sa: 0.15 }); c.beginPath(); ell(0, -141, 27, 8.5)(c); c.fillStyle = '#d8901c'; c.fill(); c.beginPath(); ell(-9, -143, 9, 3)(c); c.fillStyle = 'rgba(255,240,170,.9)'; c.fill();
  c.restore();
}
function cane(c, x, y, h, w, t, seed, base = '#8aa83a') {
  const sw = Math.sin(t * 1.2 + seed) * h * 0.025, R = rng(seed + 5), lean = (R() - 0.5) * h * 0.1;
  const top = [x + lean + sw, y - h];
  limb(c, [[x, y], [x + lean * 0.35, y - h * 0.5], top], seed % 3 ? base : '#a8803a', w);
  for (let i = 1; i < 7; i++) { const k = i / 7.4, u = (1 - k) * (1 - k), v = 2 * (1 - k) * k, z = k * k, px = u * x + v * (x + lean * 0.35) + z * top[0], py = u * y + v * (y - h * 0.5) + z * top[1]; line(c, [[px - w * 0.5, py + 2], [px, py + 6], [px + w * 0.5, py + 2]], 'rgba(60,70,10,.65)', Math.max(2, w * 0.18)); }
  for (let i = 0; i < 6; i++) { const a = -2.9 + i * 0.52 + (R() - 0.5) * 0.3, len = h * (0.3 + R() * 0.2), ex = top[0] + Math.cos(a) * len + sw, ey = top[1] + Math.sin(a) * len * 0.7 + len * 0.28, qx = top[0] + Math.cos(a) * len * 0.5, qy = top[1] + Math.sin(a) * len * 0.8 - len * 0.14; c.beginPath(); c.moveTo(top[0] - w * 0.3, top[1] + 6); c.quadraticCurveTo(qx, qy - w * 0.8, ex, ey); c.quadraticCurveTo(qx, qy + w * 0.5, top[0] + w * 0.3, top[1] + 10); c.fillStyle = i % 2 ? '#74a834' : '#4e8228'; c.fill(); line(c, [[top[0], top[1] + 6], [qx, qy - 2], [ex, ey]], 'rgba(220,245,150,.4)', 2.5); }
}
function caneRow(c, y, h, w, n, t, seed, x0 = -80, x1 = 1160) { const R = rng(seed); for (let i = 0; i < n; i++) cane(c, lerp(x0, x1, (i + R() * 0.8) / n), y + R() * 20, h * (0.8 + R() * 0.35), w, t, seed + i); }
function jar(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(25,10,4,.3)'; c.beginPath(); c.ellipse(4, 4, 70, 16, 0, 0, TAU); c.fill();
  vol(c, (c) => { c.moveTo(-40, -100); c.bezierCurveTo(-86, -78, -80, -14, -36, 0); c.lineTo(36, 0); c.bezierCurveTo(80, -14, 86, -78, 40, -100); c.closePath(); }, '#a8582c', 0, -54, 78);
  P(c, ell(0, -100, 46, 14), '#7a3a1c'); c.beginPath(); ell(0, -99, 36, 9)(c); c.fillStyle = '#e8a42c'; c.fill();
  line(c, [[-62, -56], [0, -42], [62, -56]], 'rgba(255,214,150,.5)', 5);
  c.restore();
}
function canePress(c, x, y, s, t, o = {}) {
  const { spin = t * 3, flow = true, beam = true } = o;
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(25,10,4,.32)'; c.beginPath(); c.ellipse(20, 10, 300, 36, 0, 0, TAU); c.fill();
  const wood = (x0, y0, w, h, col = '#8a5a30') => P(c, box(x0, y0, w, h, 10), lgrad(c, x0, 0, x0 + w, 0, [shade(col, 0.22), col, shade(col, -0.42)]), { sa: 0.28 });
  wood(-170, -400, 46, 400); wood(124, -400, 46, 400);
  [-1, 1].forEach((m) => {
    const cx = m * 54;
    P(c, box(cx - 50, -340, 100, 220, 16), lgrad(c, cx - 50, 0, cx + 50, 0, ['#e0b070', '#a8713c', '#4c2a12']), { sa: 0.3 });
    for (let i = 0; i < 7; i++) { const ph = spin * m + i * TAU / 7; if (Math.cos(ph) > 0.05) { const lx = cx + Math.sin(ph) * 44; line(c, [[lx, -330], [lx, -132]], 'rgba(50,24,6,.55)', 3 + 6 * Math.cos(ph)); } }
    P(c, ell(cx, -340, 50, 14), '#c89458', { sa: 0.15 }); wood(cx - 12, -430, 24, 84, '#6e4424');
  });
  wood(-200, -392, 400, 44, '#a8743e');
  // อ้อยที่ป้อนเข้าหีบ
  const feed = (t * 36) % 44;
  [-262, -232, -204].forEach((yy, i) => { line(c, [[-330 + feed, yy + 18], [-46, yy - 6]], i % 2 ? '#8aa83a' : '#a8843a', 24); for (let k = 0; k < 5; k++) { const px = -310 + feed + k * 56; if (px < -60) line(c, [[px, yy + 6 - (px + 310) * -0.0 + (-46 - px) * 0.085 - 18], [px + 3, yy + (-46 - px) * 0.085 + 4]], 'rgba(60,60,10,.7)', 6); } });
  wood(-190, -128, 380, 44, '#8a5a30');
  wood(-170, -90, 340, 34, '#6e4424');
  wood(-220, -44, 440, 46, '#7a4e2a');
  if (flow) {
    line(c, [[130, -100], [236, -128]], '#8a5a30', 20);
    const wob = Math.sin(t * 14) * 5;
    line(c, [[236, -126], [262 + wob, -112], [262, -96]], '#f2b428', 14); line(c, [[240, -128], [258 + wob, -116], [260, -98]], '#fff0a0', 5);
    jar(c, 262, 6, 1.05);
    for (let i = 0; i < 5; i++) { const k = (t * 2.2 + i / 5) % 1; c.beginPath(); c.arc(262 + (i - 2) * 11, -100 - Math.sin(k * Math.PI) * 30, 4.5 * (1 - k) + 1, 0, TAU); c.fillStyle = '#ffd860'; c.fill(); }
  }
  if (beam) { const a = spin * 0.45, ex = Math.cos(a) * 400, ey = -450 + Math.sin(a) * 46; limb(c, [[-ex * 0.18, -432], [0, -444], [ex, ey]], '#7a4e2a', 36); vol(c, ell(0, -442, 34, 22), '#a8743e', 0, -442, 34); }
  c.restore();
}
function giveHand(c, x, y, s, t, skin = KUVERA.skin) {
  c.save(); c.translate(x, y); c.scale(s, s);
  limb(c, [[-760, 300], [-400, 170], [-170, 66]], KUVERA.shirt, 190);
  line(c, [[-196, -6], [-154, 150]], '#d9a93c', 28);
  limb(c, [[-170, 70], [-80, 34]], skin, 128);
  vol(c, ell(-62, 24, 84, 104, -0.25), skin, -62, 24, 108);
  tube(c, 24, 176, 2.5, 0.04);
  for (let i = 0; i < 4; i++) { const yy = -26 + i * 52; limb(c, [[-70, yy + 4], [20, yy - 8], [76, yy + 2]], skin, 46); line(c, [[66, yy - 9], [84, yy - 4]], 'rgba(255,236,220,.7)', 9); }
  limb(c, [[-100, -28], [-54, -104], [18, -108]], skin, 54);
  c.restore();
}
function takeHands(c, x, y, s, skin = '#a96c43') {
  c.save(); c.translate(x, y); c.scale(s, s);
  [[40, 40, '#6a5a44'], [0, 0, '#7a6a50']].forEach(([dx, dy, sleeve], i) => {
    limb(c, [[620 + dx, 440 + dy], [330 + dx, 250 + dy], [180 + dx, 150 + dy]], sleeve, 150);
    limb(c, [[200 + dx, 160 + dy], [100 + dx, 124 + dy]], skin, 92);
    vol(c, ell(52 + dx, 118 + dy, 96, 52, 0.16), skin, 52 + dx, 118 + dy, 96);
    for (let k = 0; k < 4; k++) limb(c, [[22 + dx + k * 4, 86 + dy + k * 23], [-58 + dx + k * 12, 66 + dy + k * 30]], skin, 33);
    if (i) limb(c, [[90 + dx, 82 + dy], [60 + dx, 30 + dy]], skin, 34);
  });
  c.restore();
}
function sala(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(25,10,4,.3)'; c.beginPath(); c.ellipse(0, 10, 400, 44, 0, 0, TAU); c.fill();
  P(c, box(-310, -360, 620, 280, 6), vgrad(c, -360, -80, ['#5a3418', '#9a6a3a']));
  for (let i = -9; i <= 9; i++) line(c, [[i * 32, -352], [i * 32, -92]], 'rgba(40,20,6,.4)', 5);
  P(c, box(-350, -84, 700, 40, 8), '#c8925a'); P(c, box(-340, -48, 680, 30, 6), '#8a5a30'); [-300, -100, 100, 300].forEach((px) => P(c, box(px - 18, -22, 36, 34, 4), '#6a4222'));
  [-316, -164, 150, 300].forEach((px) => P(c, box(px - 4, -390, 34, 320, 6), lgrad(c, px - 4, 0, px + 30, 0, ['#c0844a', '#8a5a30', '#4c2a12'])));
  [[0, 390, 380, 520], [-1, 300, 470, 640]].forEach(([i, w, y0, y1]) => {
    const tri = poly([[-w, -y0], [0, -y1], [w, -y0]]);
    P(c, tri, vgrad(c, -y1, -y0, i ? ['#d8642c', '#a8401c'] : ['#b8481e', '#6e240e']), { sa: 0.3, sy: 14 });
    c.save(); c.beginPath(); tri(c); c.clip(); for (let r = 0; r < 9; r++) line(c, [[-w, -(y0 + r * 20)], [w, -(y0 + r * 20)]], 'rgba(40,6,2,.28)', 4); c.restore();
    line(c, [[-w, -y0], [0, -y1], [w, -y0]], '#f0b92e', 15);
    [-1, 1].forEach((m) => P(c, (c) => { c.moveTo(m * w, -y0); c.quadraticCurveTo(m * (w + 60), -y0 - 2, m * (w + 52), -y0 - 64); c.quadraticCurveTo(m * (w + 26), -y0 - 14, m * (w - 14), -y0 - 18); }, '#f0b92e'));
  });
  P(c, (c) => { c.moveTo(-14, -634); c.quadraticCurveTo(-6, -710, 34, -744); c.quadraticCurveTo(14, -690, 16, -632); }, '#f0b92e');
  c.restore();
}
function road(c, y, t) { P(c, (c) => { c.moveTo(-300, y + 10); c.quadraticCurveTo(540, y - 26, 1400, y + 4); c.lineTo(1400, y + 170); c.quadraticCurveTo(540, y + 140, -300, y + 186); c.closePath(); }, vgrad(c, y - 20, y + 180, ['#e6c690', '#b8935a']), { sa: 0.2, edge: false }); [44, 118].forEach((d) => line(c, [[-300, y + d + 10], [540, y + d - 22], [1400, y + d]], 'rgba(90,58,24,.3)', 9)); }
function farm(c, t, mood = 'day', ground = 1060) {
  landscape(c, mood, t, { horizon: 700, river: false, tree: false, huts: true }); bank(c, 710, mood, t);
  caneRow(c, ground - 240, 230, 12, 30, t, 11);
  caneRow(c, ground - 130, 330, 17, 20, t, 41);
  dirtGround(c, ground - 20, 'day', t, 43);
}
function leafBook(c, x, y, t, open) {
  const R = rng(57);
  const strip = (sy, rot, i) => {
    c.save(); c.translate(x, sy); c.rotate(rot);
    P(c, box(-430, -52, 860, 104, 14), vgrad(c, -52, 52, ['#f6e2ac', '#e2c076', '#b8904a']), { sa: 0.35, sy: 14 });
    [-250, 250].forEach((hx) => { c.beginPath(); ell(hx, 0, 11, 11)(c); c.fillStyle = '#6a4818'; c.fill(); });
    const Q = rng(200 + i);
    for (let r = 0; r < 3; r++) for (let px = -400; px < 390; px += 22) { if (Math.abs(Math.abs(px) - 250) < 30) continue; const py = -26 + r * 26; line(c, [[px, py + 6], [px + 4 + Q() * 6, py - 8 + Q() * 4], [px + 13, py + 2 + Q() * 6]], 'rgba(76,44,10,.7)', 3); }
    line(c, [[-418, -44], [418, -44]], 'rgba(255,248,210,.7)', 4);
    c.restore();
  };
  for (let i = 8; i >= 0; i--) { const k = ease(seg(open, i * 0.05, 0.5 + i * 0.05)); strip(y + 140 - (i - 0) * lerp(9, 96, k), (R() - 0.5) * 0.09 * k, i); }
  [-250, 250].forEach((hx) => { line(c, [[x + hx, y + 150], [x + hx * 1.12 + Math.sin(t * 2) * 12, y + 270], [x + hx * 0.9, y + 380]], '#a8201a', 10); gem(c, x + hx * 0.9, y + 392, 12); });
}
function goldSky(c, t) {
  c.fillStyle = vgrad(c, -300, 1920, ['#5a6ab0', '#b890c8', '#ffd890', '#fff4cc', '#e8b078']); c.fillRect(-400, -700, W + 800, 3100);
  glow(c, 540, 700, 800, 'rgba(255,236,150,.8)');
  c.save(); c.translate(540, 760); c.rotate(t * 0.1); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 24; i++) { c.rotate(TAU / 24); c.fillStyle = 'rgba(255,236,170,.11)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-56, -1500); c.lineTo(56, -1500); c.fill(); } c.restore();
}
function cloudBand(c, y, s, col, t, v, seed) { const R = rng(seed); for (let i = 0; i < 5; i++) cloud(c, ((i * 330 + R() * 90 + t * v) % 1650) - 360, y + R() * 40, s * (0.85 + R() * 0.35), col); }
function chedi(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const slab = (w, y0, h, col) => P(c, box(-w / 2, y0, w, h, 8), lgrad(c, -w / 2, 0, w / 2, 0, [shade(col, 0.24), col, shade(col, -0.34)]), { sa: 0.24 });
  slab(430, -62, 66, '#f2e8d2'); slab(330, -118, 60, '#f2e8d2'); slab(260, -140, 24, '#eab02a');
  vol(c, (c) => { c.moveTo(-130, -138); c.bezierCurveTo(-138, -240, -92, -256, -86, -330); c.bezierCurveTo(-80, -400, -40, -420, 0, -420); c.bezierCurveTo(40, -420, 80, -400, 86, -330); c.bezierCurveTo(92, -256, 138, -240, 130, -138); c.closePath(); }, '#f2e8d2', 0, -270, 160);
  slab(190, -236, 18, '#eab02a'); slab(110, -468, 52, '#f2e8d2');
  for (let i = 0; i < 8; i++) { const w = 96 - i * 10, yy = -480 - (i + 1) * 28; P(c, ell(0, yy + 12, w / 2, 17), gh(c, -w / 2, w / 2), { sa: 0.2 }); }
  P(c, (c) => { c.moveTo(-13, -700); c.quadraticCurveTo(-6, -760, 0, -830); c.quadraticCurveTo(6, -760, 13, -700); c.closePath(); }, '#eab02a');
  c.restore();
}
function oldRoom(c, t) {
  c.fillStyle = vgrad(c, -300, 1300, ['#150e1c', '#33202a', '#4a2e2a']); c.fillRect(-400, -700, W + 800, 2000);
  for (let i = 0; i < 14; i++) { const x = -240 + i * 124; line(c, [[x, -400], [x, 1240]], 'rgba(12,6,8,.65)', 8); line(c, [[x + 9, -400], [x + 9, 1240]], 'rgba(255,190,130,.12)', 4); }
  P(c, box(760, 300, 250, 330, 14), '#3a2420'); c.save(); c.beginPath(); c.rect(782, 322, 206, 286); c.clip(); c.fillStyle = vgrad(c, 320, 610, ['#0a1434', '#33447c']); c.fillRect(760, 300, 250, 340); const R = rng(29); for (let i = 0; i < 18; i++) sparkle(c, 790 + R() * 190, 330 + R() * 260, 4 + R() * 6, 0.4 + 0.6 * Math.abs(Math.sin(t + i))); P(c, ell(920, 400, 38, 38), '#e8ecff', { shadow: false }); c.restore();
  line(c, [[885, 322], [885, 608]], '#3a2420', 12); line(c, [[782, 466], [988, 466]], '#3a2420', 12);
  c.fillStyle = vgrad(c, 1240, 1900, ['#4a2e22', '#180c0a']); c.fillRect(-400, 1240, W + 800, 1500);
  for (let i = 0; i < 6; i++) line(c, [[-400, 1290 + i * i * 20 + i * 50], [1500, 1290 + i * i * 20 + i * 50]], 'rgba(14,6,6,.55)', 7);
  glow(c, 960, 1130, 420, 'rgba(255,170,60,.5)'); candle(c, 975, 1250, t, 3, 1.15);
}
function bed(c, t) {
  P(c, poly([[60, 1250], [880, 1250], [940, 1420], [0, 1420]]), vgrad(c, 1250, 1420, ['#c8a060', '#7a5a2c']), { sa: 0.35, sy: 16 });
  P(c, box(0, 1418, 940, 50, 8), '#5a381c'); [40, 880].forEach((x) => P(c, box(x, 1460, 44, 90, 6), '#4a2c14'));
  vol(c, ell(238, 1302, 128, 52, -0.08), '#e8dcc0', 238, 1302, 128);
  const br = Math.sin(t * 1.8) * 5;
  c.save(); c.translate(0, br); villager(c, { skin: '#c98d60', hair: 'topknot', shirt: '#e8c8a0', pants: '#8a4a3a', sash: '#d8b56a', child: true, x: 660, y: 1290, s: 1.55, t: 0, seed: 1, pose: 'calm', lean: -1.45, eyes: 'closed', mouth: 'smile' }); c.restore();
  P(c, (c) => { c.moveTo(430, 1205 + br); c.quadraticCurveTo(640, 1180 + br, 780, 1252); c.quadraticCurveTo(850, 1330, 790, 1390); c.lineTo(440, 1396); c.quadraticCurveTo(380, 1300, 430, 1205 + br); }, vgrad(c, 1190, 1396, ['#b8483a', '#6e1c1c']), { sa: 0.35, sy: 14 });
  for (let i = 0; i < 3; i++) line(c, [[470 + i * 100, 1214 + i * 14], [488 + i * 104, 1384]], 'rgba(255,214,130,.5)', 8);
}
function yantraCloth(c, x, y, w, h, t, shine = 0.5) {
  glow(c, x, y + h * 0.5, w * 1.15, 'rgba(255,196,80,.8)', shine);
  const sw = (d) => Math.sin(t * 1.3 + d) * 5;
  line(c, [[x - w * 0.62, y - 90], [x - w / 2 + 16, y + 8]], '#8a6a30', 8); line(c, [[x + w * 0.62, y - 90], [x + w / 2 - 16, y + 8]], '#8a6a30', 8);
  const shape = (c) => { c.moveTo(x - w / 2, y); c.lineTo(x + w / 2, y); c.quadraticCurveTo(x + w / 2 + sw(1) * 2, y + h / 2, x + w / 2 + sw(2), y + h); for (let i = 7; i >= -7; i--) c.lineTo(x + i * w / 14 + sw(2), y + h + (i % 2 ? 22 : 0) + sw(i) * 0.6); c.quadraticCurveTo(x - w / 2 + sw(1) * 2, y + h / 2, x - w / 2, y); c.closePath(); };
  P(c, shape, vgrad(c, y, y + h, ['#d8402c', '#a81c18', '#7a100e']), { sa: 0.4, sy: 16 });
  P(c, box(x - w / 2 - 14, y - 12, w + 28, 26, 10), gv(c, y - 12, y + 14), { sa: 0.3 });
  const inset = (d, lw) => { c.beginPath(); c.rect(x - w / 2 + d, y + d + 12, w - d * 2, h - d * 2 - 12); c.strokeStyle = '#f6c548'; c.lineWidth = lw; c.stroke(); };
  inset(22, 8); inset(40, 3);
  [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(([m, b]) => { const px = x + m * (w / 2 - 86), py = b ? y + h - 80 : y + 96; line(c, [[px - 34, py + 22], [px, py - 34], [px + 34, py + 22], [px - 34, py + 22]], '#ffd860', 6); c.beginPath(); ell(px, py + 2, 8, 8)(c); c.fillStyle = '#ffd860'; c.fill(); });
  for (let i = 0; i < 9; i++) { const px = x - w / 2 + 62 + i * (w - 124) / 8; [y + 40 + 14, y + h - 40 + 4].forEach((py) => sparkle(c, px, py, 11, 0.9, '#ffd860')); }
  c.beginPath(); c.arc(x, y + h * 0.5, w * 0.34, 0, TAU); c.strokeStyle = 'rgba(255,216,96,.75)'; c.lineWidth = 6; c.stroke();
  layer(c, (g) => yaksha(g, x, y + h * 0.9, h * 0.00074, 0.2, { shadow: false }), 0.96, '#ffc83c', 0.62);
}
function wisp(c, x, y, r, a, t, seed) {
  if (a <= 0) return;
  c.save(); c.globalAlpha *= a;
  for (let i = 0; i < 9; i++) { const px = x + i * r * 0.28 + Math.sin(t * 3 + i + seed) * 14, py = y + Math.cos(t * 2.4 + i * 1.7 + seed) * r * 0.26, rr = r * (1 - i * 0.07); c.beginPath(); c.arc(px, py, rr, 0, TAU); c.fillStyle = rgrad(c, px, py, 2, rr, ['rgba(8,2,20,.92)', 'rgba(20,6,40,.55)', 'rgba(30,10,50,0)']); c.fill(); }
  [-1, 1].forEach((m) => { glow(c, x + m * r * 0.24, y - 6, 34, 'rgba(200,120,255,.9)'); c.beginPath(); ell(x + m * r * 0.24, y - 6, 10, 6, m * 0.4)(c); c.fillStyle = '#f0d8ff'; c.fill(); });
  c.restore();
}
function altar(c, y) {
  P(c, box(180, y - 6, 720, 62, 16), gv(c, y - 6, y + 56), { sa: 0.3, sy: 14 });
  P(c, box(224, y + 56, 632, 84, 12), vgrad(c, y + 56, y + 140, ['#b0382c', '#58110f']));
  for (let i = 0; i < 8; i++) { const x = 256 + i * 72; P(c, (c) => { c.moveTo(x, y + 66); c.quadraticCurveTo(x + 6, y + 104, x + 32, y + 122); c.quadraticCurveTo(x + 58, y + 104, x + 64, y + 66); c.closePath(); }, gv(c, y + 66, y + 122), { sa: 0.18 }); }
  P(c, box(150, y + 140, 780, 44, 10), gv(c, y + 140, y + 184), { sa: 0.3 });
}
function incense(c, x, y, s, t, seed = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  [-22, 0, 22].forEach((dx, i) => { line(c, [[dx * 0.3, -30], [dx, -190]], '#8a3a24', 8); line(c, [[dx * 0.86, -160], [dx, -190]], '#6a5a4a', 8); c.beginPath(); c.arc(dx, -192, 6, 0, TAU); c.fillStyle = '#ffb43c'; c.fill(); glow(c, dx, -192, 30, 'rgba(255,140,40,.9)'); });
  vol(c, (c) => { c.moveTo(-54, -42); c.quadraticCurveTo(-46, 8, 0, 8); c.quadraticCurveTo(46, 8, 54, -42); c.closePath(); }, '#c8902a', 0, -20, 58); P(c, ell(0, -42, 56, 13), '#f2c24a', { sa: 0.15 });
  c.restore();
  for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= 12; i++) { const h = i / 12; pts.push([x + (k - 1) * 22 * s + Math.sin(h * 7 - t * 2.4 + k * 2 + seed) * 34 * h * s, y - 196 * s - h * 300 * s]); } for (let i = 0; i < 12; i++) line(c, [pts[i], pts[i + 1]], `rgba(250,244,230,${0.5 * (1 - i / 12)})`, (4 + i * 0.9) * s); }
}
return { layer, gem, yakHead, yaksha, yakHall, underLight, tube, cane, caneRow, jar, canePress, giveHand, takeHands, sala, road, farm, leafBook, goldSky, cloudBand, chedi, oldRoom, bed, yantraCloth, wisp, altar, incense };
})();
