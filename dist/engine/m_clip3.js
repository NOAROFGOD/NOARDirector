'use strict';
// เกวียน แพ เตาหล่อ
const C3 = (() => {
// ----- จากคลิป 3 -----
function wheel(c, x, y, r, rot = 0, color = '#8a5a33') {
  c.save(); c.translate(x, y);
  const ring = (rr, col, w) => { c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  c.save(); c.translate(7, 11); ring(r - 14, 'rgba(25,10,4,.28)', 30); c.restore();
  c.rotate(rot);
  for (let i = 0; i < 10; i++) { const a = i * TAU / 10; limb(c, [[0, 0], [Math.cos(a) * (r - 18), Math.sin(a) * (r - 18)]], shade(color, 0.05), 15); }
  ring(r - 14, shade(color, -0.35), 32); ring(r - 14, color, 22); ring(r - 8, shade(color, 0.28), 5);
  ring(r - 1, '#3c2412', 6);
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16; c.beginPath(); c.arc(Math.cos(a) * (r - 14), Math.sin(a) * (r - 14), 4, 0, TAU); c.fillStyle = '#e8c070'; c.fill(); }
  vol(c, ell(0, 0, 30, 30), shade(color, 0.1), 0, 0, 32); vol(c, ell(0, 0, 11, 11), '#e0a437', 0, 0, 12);
  c.restore();
}
function cart(c, x, y, s, t, o = {}) {
  const { broke = 0, shake = 0, image = true, dir = 1, spin = 0 } = o;
  c.save(); c.translate(x + Math.sin(t * 46) * 5 * shake, y); c.scale(s, s);
  c.fillStyle = 'rgba(25,10,4,.32)'; c.beginPath(); c.ellipse(0, 6, 330, 34, 0, 0, TAU); c.fill();
  wheel(c, 62 * dir, -122, 96, spin, '#5e3d22');
  c.save(); c.translate(0, 52 * broke); c.rotate(-0.045 * broke * dir);
  limb(c, [[230 * dir, -188], [340 * dir, -168], [440 * dir, -112]], '#7a4e2a', 26);
  P(c, box(-262, -214, 524, 48, 10), vgrad(c, -214, -166, ['#c48a50', '#8a5a30', '#5a381c']));
  for (let i = -5; i <= 5; i++) line(c, [[i * 46, -208], [i * 46, -172]], 'rgba(50,25,8,.3)', 4);
  P(c, box(-276, -230, 552, 22, 8), vgrad(c, -230, -208, ['#e8c070', '#a8742c']));
  if (image) { glow(c, 0, -560, 500, 'rgba(255,196,80,.45)'); buddha(c, 0, -226, 0.66, { pose: 'mara', t, halo: false, shine: false }); twinkle(c, t, 23, 7, -210, -760, 420, 460, 22); }
  c.restore();
  if (broke <= 0) wheel(c, -40 * dir, -112, 112, spin);
  else {
    const k = easeOut(broke);
    c.save(); c.translate((-40 - 190 * k) * dir, -112 + 74 * k); c.rotate(-0.24 * k * dir); c.scale(1, 1 - 0.58 * k); wheel(c, 0, 0, 112, spin - 1.1 * k); c.restore();
    [[-66, -100, -150, -40], [-14, -92, 52, -24], [-50, -122, -72, -190]].forEach(([a, b, d, e], i) => line(c, [[a * dir, b], [lerp(a, d, k) * dir, lerp(b, e, k)]], i % 2 ? '#d8a868' : '#8a5a30', 13));
  }
  c.restore();
}
function raft(c, x, y, s, t, o = {}) {
  const { pose = 'mara', tilt = 0, image = true, size = 0.42, mood = 'day' } = o;
  const bob = Math.sin(t * 2.3 + x * 0.01) * 6;
  c.save(); c.translate(x, y + bob); c.scale(s, s); c.rotate(tilt + Math.sin(t * 1.7 + x) * 0.012);
  if (image) { glow(c, 0, -250, 330, 'rgba(255,196,80,.42)'); buddha(c, 0, -44, size, { pose, t, halo: false, shine: false }); }
  for (let i = 0; i < 3; i++) {
    const yy = -48 + i * 26, w = 232 + i * 14;
    P(c, box(-w, yy, w * 2, 30, 15), vgrad(c, yy, yy + 30, ['#e0c468', '#b09038', '#6a5018']), { sa: 0.22 });
    for (let k = -3; k <= 3; k++) line(c, [[k * w / 3.4, yy + 3], [k * w / 3.4, yy + 27]], 'rgba(80,55,10,.55)', 5);
    vol(c, ell(w - 6, yy + 15, 10, 15), '#e8d08a', w - 6, yy + 15, 15, { shadow: false });
  }
  [-150, 150].forEach((px) => line(c, [[px, -50], [px + 6, 32]], '#6e4a22', 11));
  c.restore();
  waterFront(c, y + 30 * s + bob, x - 330 * s, x + 330 * s, mood, t, 0.9);
}
function furnace(c, x, y, s, t, heat = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  P(c, poly([[-120, 0], [-92, -170], [92, -170], [120, 0]]), vgrad(c, -170, 0, ['#c0764a', '#8c4a2c', '#4e2414']), { sa: 0.3, sy: 14 });
  for (let r = 0; r < 5; r++) { line(c, [[-114 + r * 5, -26 - r * 30], [114 - r * 5, -26 - r * 30]], 'rgba(50,18,6,.35)', 4); for (let k = -2; k <= 2; k++) line(c, [[k * 40 + (r % 2) * 20, -26 - r * 30], [k * 38 + (r % 2) * 19, -54 - r * 30]], 'rgba(50,18,6,.3)', 4); }
  P(c, (c) => { c.moveTo(-48, 0); c.lineTo(-48, -50); c.quadraticCurveTo(0, -112, 48, -50); c.lineTo(48, 0); c.closePath(); }, rgrad(c, 0, -20, 4, 90, ['#fff4b0', '#ff9a22', '#a8240c']), { shadow: false });
  for (let i = 0; i < 5; i++) { const h = (46 + 20 * Math.sin(t * 13 + i * 2)) * heat, px = -50 + i * 25; P(c, (c) => { c.moveTo(px - 20, -170); c.quadraticCurveTo(px - 12, -170 - h * 0.6, px + Math.sin(t * 9 + i) * 10, -170 - h); c.quadraticCurveTo(px + 20, -170 - h * 0.5, px + 20, -170); }, rgrad(c, px, -176, 3, h + 8, ['#fff2a8', '#ffa828', '#e03c10']), { shadow: false }); }
  vol(c, (c) => { c.moveTo(-70, -232); c.lineTo(70, -232); c.quadraticCurveTo(62, -168, 0, -166); c.quadraticCurveTo(-62, -168, -70, -232); }, '#6a4a3a', 0, -205, 80);
  vol(c, ell(0, -232, 70, 17), '#c47a1c', 0, -232, 72); c.beginPath(); ell(-8, -234, 42, 9)(c); c.fillStyle = '#ffd24a'; c.fill();
  glow(c, 0, -120, 330, 'rgba(255,140,40,.5)', heat);
  for (let i = 0; i < 10; i++) { const ph = (t * 0.7 + i / 10) % 1; sparkle(c, Math.sin(i * 5 + t) * 80 * ph, -240 - ph * 240, 9, (1 - ph) * heat, '#ffca6a'); }
  c.restore();
}
function mold(c, x, y, s, t, k = 0) {
  c.save(); c.translate(x, y); c.scale(s, s);
  P(c, (c) => { c.moveTo(-100, 0); c.quadraticCurveTo(-110, -90, -62, -150); c.quadraticCurveTo(-40, -178, -36, -232); c.lineTo(36, -232); c.quadraticCurveTo(40, -178, 62, -150); c.quadraticCurveTo(110, -90, 100, 0); c.closePath(); }, lgrad(c, -100, -200, 100, 0, ['#d09a6c', '#a06a42', '#5e3820']), { sa: 0.3, sy: 14 });
  [-60, -140].forEach((yy) => line(c, [[-100 + (-yy) * 0.28, yy], [0, yy + 14], [100 - (-yy) * 0.28, yy]], '#5a3a20', 9));
  vol(c, ell(0, -232, 38, 12), '#6a4228', 0, -232, 40);
  if (k > 0) { c.beginPath(); ell(0, -233, 28, 8)(c); c.fillStyle = '#ffe46a'; c.fill(); glow(c, 0, -250, 210, 'rgba(255,206,70,.8)', k); twinkle(c, t, Math.round(x) + 5, 5, -90, -360, 180, 150, 20); }
  c.restore();
}
function bellows(c, x, y, s, t, run = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  limb(c, [[40, -16], [110, -10], [190, -30]], '#8a6a30', 20);
  [-38, 34].forEach((dx, i) => {
    const lift = Math.sin(t * 8 + i * Math.PI) * 34 * run;
    limb(c, [[dx, -150], [dx, -214 - lift]], '#7a4e2a', 12); P(c, box(dx - 34, -230 - lift, 68, 18, 7), '#a8742c');
    P(c, box(dx - 30, -158, 60, 158, 12), lgrad(c, dx - 30, 0, dx + 30, 0, ['#e0c070', '#a8862e', '#604a12']));
    [-130, -30].forEach((yy) => line(c, [[dx - 30, yy], [dx + 30, yy]], '#5a3a14', 8));
  });
  c.restore();
}
function bowl(c, x, y, s, tilt) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
  vol(c, (c) => { c.moveTo(-42, -14); c.quadraticCurveTo(-34, 30, 0, 30); c.quadraticCurveTo(34, 30, 42, -14); c.closePath(); }, '#e6ad2c', 0, 4, 46);
  vol(c, ell(0, -14, 42, 11), '#f8d870', 0, -14, 44); c.beginPath(); ell(0, -14, 31, 7)(c); c.fillStyle = '#bfeaf4'; c.fill();
  c.restore();
}
function pour(c, a, b, t, k) {
  if (k <= 0) return;
  c.save(); c.globalAlpha *= k;
  const m = [lerp(a[0], b[0], 0.55), Math.min(a[1], b[1]) - 20];
  line(c, [a, m, b], 'rgba(150,215,235,.75)', 15); line(c, [a, m, b], 'rgba(240,253,255,.9)', 5);
  for (let i = 0; i < 9; i++) { const ph = (t * 1.6 + i / 9) % 1; c.beginPath(); ell(b[0] + Math.sin(i * 4) * 70 * ph, b[1] - Math.sin(ph * Math.PI) * 50 + ph * 20, 7 * (1 - ph) + 2, 9 * (1 - ph) + 2)(c); c.fillStyle = 'rgba(215,245,252,.9)'; c.fill(); }
  c.restore();
}
return { wheel, cart, raft, furnace, mold, bellows, bowl, pour };
})();
