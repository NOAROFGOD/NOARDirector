'use strict';
// เอฟเฟกต์เต็มจอ (ช่อง "fx" ของช็อต) draw(c, t, age)  และเสียงที่ผูกกับเอฟเฟกต์
function falling(c, t, n, seed, speed, sway, paint) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) { const v = speed * (0.6 + R() * 0.8), x0 = R() * 1160 - 40, y = (R() * 2100 + t * v) % 2100 - 90, x = x0 + Math.sin(t * (0.8 + R()) + i) * sway; c.save(); c.translate(x, y); paint(R, i); c.restore(); }
}
fx('rain', 'ฝนตก', (c, t) => rain(c, t, 0.85), { amb: 'rain' });
fx('storm', 'พายุฝนฟ้าคะนอง', (c, t, age) => { darken(c, 0.28); rain(c, t, 1); bolt(c, 280, 780, (age - 0.25) / 0.55, 7); bolt(c, 830, 700, (age - 1.5) / 0.55, 12); }, { amb: 'rain', hits: [['thunder', 0.25], ['thunder', 1.5]] });
fx('snow', 'หิมะตก', (c, t) => falling(c, t, 150, 71, 130, 46, (R) => { c.beginPath(); c.arc(0, 0, 3 + R() * 9, 0, TAU); c.fillStyle = `rgba(255,255,255,${0.55 + R() * 0.4})`; c.fill(); }), { amb: 'wind' });
fx('ash', 'เถ้าถ่านปลิว', (c, t) => falling(c, t, 90, 72, 110, 70, (R, i) => { c.rotate(t + i); c.fillStyle = i % 4 ? 'rgba(60,52,50,.75)' : 'rgba(255,150,60,.9)'; c.fillRect(-6, -4, 8 + R() * 9, 6 + R() * 5); }), { amb: 'wind' });
fx('confetti', 'กระดาษสีโปรย', (c, t) => falling(c, t, 90, 73, 300, 60, (R, i) => { c.rotate(t * 3 + i); c.scale(Math.cos(t * 5 + i), 1); c.fillStyle = ['#ff5a4a', '#ffd23c', '#4ac88a', '#4aa8ff', '#e87ae0'][i % 5]; c.fillRect(-12, -7, 24, 14); }), { hits: [['pop', 0.05], ['shine', 0.15]] });
fx('petals', 'กลีบดอกไม้โปรย', (c, t) => falling(c, t, 54, 74, 160, 90, (R, i) => { c.rotate(t * 1.4 + i); P(c, ell(0, 0, 15, 8), ['#f8a8c0', '#fbd0d8', '#ffe27a'][i % 3], { shadow: false }); }));
fx('leaves', 'ใบไม้ปลิว', (c, t) => falling(c, t, 36, 75, 210, 120, (R, i) => { c.rotate(t * 2 + i); P(c, (g) => { g.moveTo(-22, 0); g.quadraticCurveTo(0, -15, 22, 0); g.quadraticCurveTo(0, 15, -22, 0); }, ['#7aaa3c', '#c89a2c', '#a8582c'][i % 3], { shadow: false }); }), { amb: 'wind' });
fx('sparkle', 'ประกายระยิบ', (c, t) => twinkle(c, t, 77, 34, 60, 160, 960, 1150, 30), { hits: [['shine', 0.1]] });
fx('fireflies', 'หิ่งห้อย', (c, t) => C4.fireflies(c, t, 26, 1), { amb: 'night' });
fx('bubbles', 'ฟองน้ำลอย', (c, t) => falling(c, -t, 36, 78, 190, 40, (R) => { const r = 8 + R() * 24; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = 'rgba(230,252,255,.75)'; c.lineWidth = 4; c.stroke(); c.beginPath(); c.arc(-r * 0.3, -r * 0.3, r * 0.2, 0, TAU); c.fillStyle = '#fff'; c.fill(); }), { amb: 'water' });
fx('smoke', 'ควันลอยจากด้านล่าง', (c, t) => { C4.smoke(c, 190, 1780, t, 0.75, 12, 340, 7); C4.smoke(c, 900, 1800, t, 0.75, 12, 340, 8); });
fx('embers', 'สะเก็ดไฟลอย', (c, t) => falling(c, -t, 70, 79, 260, 80, (R) => { const r = 2.5 + R() * 6; glow(c, 0, 0, r * 5, 'rgba(255,140,40,.8)'); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = '#ffd86a'; c.fill(); }), { amb: 'fire' });
fx('dust', 'ฝุ่นตลบ', (c, t) => { C4.dust(c, 200, 1560, t, 16, 460); C4.dust(c, 880, 1560, t + 3, 16, 460); }, { amb: 'wind' });
fx('meteors', 'ฝนดาวตก', (c, t) => { const R = rng(81); for (let i = 0; i < 9; i++) { const k = (t * (0.35 + R() * 0.3) + R()) % 1, x = R() * 1400 + 100 - k * 900, y = R() * 400 - 200 + k * 1100; line(c, [[x + 150, y - 180], [x, y]], `rgba(255,170,70,${0.8 * (1 - k)})`, 13); line(c, [[x + 60, y - 72], [x, y]], `rgba(255,250,210,${1 - k})`, 7); glow(c, x, y, 50, 'rgba(255,200,100,.9)', 1 - k); } }, { hits: [['whoosh', 0.2], ['whoosh', 1.1]] });
fx('stars', 'ดาวระยิบด้านบน', (c, t) => { const R = rng(83); for (let i = 0; i < 90; i++) sparkle(c, R() * 1080, R() * 760, 3 + R() * 9, 0.25 + 0.65 * Math.abs(Math.sin(t * (0.4 + R()) + i))); });
fx('rays', 'รัศมีแสงจากกลางภาพ', (c, t) => C6.rays(c, 540, 860, t, 1), { under: true, hits: [['shine', 0.1]] });
fx('speed', 'เส้นความเร็ว', (c, t) => { const R = rng(Math.floor(t * 14) + 4); c.save(); c.translate(540, 900); for (let i = 0; i < 46; i++) { const a = R() * TAU, d = 620 + R() * 300; c.rotate(0); line(c, [[Math.cos(a) * d, Math.sin(a) * d * 1.5], [Math.cos(a) * (d + 500), Math.sin(a) * (d + 500) * 1.5]], `rgba(255,255,255,${0.25 + R() * 0.45})`, 4 + R() * 9); } c.restore(); }, { hits: [['whoosh', 0.0]] });
fx('flash', 'แสงวาบ', (c, t, age) => { const a = 1 - age / 0.5; if (a > 0) { c.fillStyle = `rgba(255,252,236,${a})`; c.fillRect(0, 0, W, H); } }, { hits: [['boom', 0.0]] });
fx('shake', 'จอสั่น (แผ่นดินไหว)', () => {}, { hits: [['rumble', 0.0]] });
fx('dark', 'มืดลง', (c) => darken(c, 0.45, '#05070f'));
fx('night', 'ย้อมโทนกลางคืน', (c) => { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#6a7ac0'; c.fillRect(0, 0, W, H); c.restore(); });
fx('warm', 'ย้อมโทนอุ่น', (c) => { c.save(); c.globalCompositeOperation = 'soft-light'; c.fillStyle = '#ff9a3c'; c.fillRect(0, 0, W, H); c.restore(); });
fx('cold', 'ย้อมโทนเย็น', (c) => { c.save(); c.globalCompositeOperation = 'soft-light'; c.fillStyle = '#3c8aff'; c.fillRect(0, 0, W, H); c.restore(); });
fx('memory', 'ย้อนอดีต (สีซีเปีย)', (c) => { c.save(); c.globalCompositeOperation = 'saturation'; c.globalAlpha = 0.72; c.fillStyle = '#808080'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.65; c.fillStyle = '#e8c490'; c.fillRect(0, 0, W, H); c.restore(); c.fillStyle = rgrad(c, 540, 940, 420, 1150, ['rgba(255,240,205,0)', 'rgba(255,240,205,.75)']); c.fillRect(0, 0, W, H); }, { hits: [['shine', 0.05]] });
fx('alert', 'ขอบแดงกะพริบ (อันตราย)', (c, t) => { const a = 0.35 + 0.35 * Math.max(0, Math.sin(t * 7)); c.fillStyle = rgrad(c, 540, 960, 420, 1150, ['rgba(220,20,10,0)', `rgba(230,24,12,${a})`]); c.fillRect(0, 0, W, H); }, { hits: [['alarm', 0.0]] });
// ถ่ายจิ๋ว (tilt-shift): เบลอไล่ระดับ 6 แถบที่ขอบบน/ล่าง (ละเอียดขึ้น ไม่เป็นขั้นบันได) + ขอบมืดนุ่ม
// ซ่อนอัตโนมัติถ้าเบราว์เซอร์ไม่รองรับ canvas filter (เช่น Safari เก่า) และเบลอเฉพาะแถบ ไม่ copy ทั้งภาพ
fx('tilt', 'เบลอขอบบนล่างแบบถ่ายจิ๋ว', (c) => {
  const cv = c.canvas;
  if ('filter' in c) {
    [[0, 110, 5], [110, 220, 3.4], [220, 330, 1.8], [1590, 1700, 1.8], [1700, 1810, 3.4], [1810, 1920, 5]].forEach(([y0, y1, b]) => {
      c.save(); c.beginPath(); c.rect(0, y0, W, y1 - y0); c.clip(); c.filter = `blur(${b}px)`; c.drawImage(cv, 0, y0, W, y1 - y0, 0, y0, W, y1 - y0); c.restore();
    });
  }
  c.fillStyle = rgrad(c, 540, 930, 480, 1250, ['rgba(24,14,8,0)', 'rgba(24,14,8,.32)']); c.fillRect(0, 0, W, H);
});
// ขอบมืดนุ่มเน้นกลางภาพ (ไม่เบลอ อ่านการ์ด/HUD ได้ชัด)
fx('vignette', 'ขอบมืดนุ่มเน้นกลางภาพ', (c) => { c.fillStyle = rgrad(c, 540, 940, 430, 1220, ['rgba(10,6,16,0)', 'rgba(10,6,16,.46)']); c.fillRect(0, 0, W, H); });
// แสงฟุ้งนุ่มอบอุ่น (bloom) หายใจช้าๆ ใช้กับฉากฝัน/อบอุ่น/ชัยชนะเล็กๆ
fx('bloom', 'แสงฟุ้งนุ่มอบอุ่น', (c, t) => {
  c.save(); c.globalCompositeOperation = 'screen';
  c.fillStyle = rgrad(c, 540, 780, 40, 1060, [`rgba(255,226,172,${0.34 + 0.06 * Math.sin(t * 1.5)})`, 'rgba(255,226,172,0)']); c.fillRect(0, 0, W, H);
  c.restore();
});
// ฝุ่นละอองเล็กๆ ลอยช้าในแสง ใช้กับช็อตเงียบ/อึดอัด
fx('motes', 'ฝุ่นละอองลอยในแสง', (c, t) => {
  c.save(); c.globalCompositeOperation = 'screen';
  falling(c, t, 46, 91, 24, 34, (R) => { const r = 1.6 + R() * 3.4; glow(c, 0, 0, r * 4, 'rgba(255,236,190,.26)'); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = `rgba(255,246,220,${0.35 + R() * 0.4})`; c.fill(); });
  c.restore();
});

// ---------- เอฟเฟกต์ขอบจอ (ตื่นเต้น/ลุ้น) และจอมืด ----------
function edgeShade(c, rgb, a, inner = 430) { c.fillStyle = rgrad(c, 540, 960, inner, 1150, [`rgba(${rgb},0)`, `rgba(${rgb},${a})`]); c.fillRect(0, 0, W, H); }
fx('impact', 'เส้นพุ่งขอบจอแบบมังงะ (ตื่นเต้น)', (c, t) => {
  const R = rng(Math.floor(t * 16) + 19);
  edgeShade(c, '10,6,12', 0.35, 520); c.save(); c.translate(540, 900);
  for (let i = 0; i < 80; i++) { const a = R() * TAU, r0 = 1 + R() * 0.28, w = 0.006 + R() * 0.016, p = (ang, k) => [Math.cos(ang) * 440 * k, Math.sin(ang) * 790 * k]; P(c, poly([p(a, r0), p(a - w, 2.3), p(a + w, 2.3)]), i % 4 ? 'rgba(18,10,16,.85)' : 'rgba(255,255,255,.85)'); }
  c.restore();
}, { hits: [['whoosh', 0.0], ['boom', 0.1]] });
fx('heartbeat', 'ขอบจอเต้นตามหัวใจ (ลุ้น)', (c, t) => {
  const p = t % 1.1, beat = Math.max(Math.exp(-p * 9), 0.7 * Math.exp(-Math.abs(p - 0.28) * 14));
  edgeShade(c, '90,0,8', 0.35 + 0.5 * beat, 360 - 60 * beat);
}, { hits: [['heart', 0.05], ['heart', 1.15], ['heart', 2.25]] });
fx('electric', 'สายฟ้าแลบรอบขอบจอ', (c, t) => {
  const R = rng(Math.floor(t * 12) + 5);
  c.save(); c.globalCompositeOperation = 'screen';
  for (let side = 0; side < 4; side++) for (let k = 0; k < 2; k++) {
    const vert = side < 2, len = vert ? H : W, base = side === 0 || side === 2 ? 26 : (vert ? W : H) - 26, from = R() * len * 0.6, pts = [];
    for (let i = 0; i <= 8; i++) { const along = from + i * len * 0.05, off = base + (R() - 0.5) * 80; pts.push(vert ? [off, along] : [along, off]); }
    line(c, pts, 'rgba(80,170,255,.45)', 18); line(c, pts, '#eaf8ff', 5);
  }
  c.restore(); edgeShade(c, '30,100,255', 0.3, 520);
}, { hits: [['laser', 0.0]] });
fx('fireedge', 'ไฟลุกขอบจอ (เดือด/โกรธ)', (c, t) => {
  edgeShade(c, '255,80,0', 0.42, 480);
  for (let i = 0; i < 9; i++) flame(c, 30 + i * 128, H + 20, 1.5 + (i % 3) * 0.45, t + i * 0.7);
  [-1, 1].forEach((m) => { for (let i = 0; i < 4; i++) flame(c, m < 0 ? 6 : W - 6, 1800 - i * 260, 1.1 - i * 0.17, t + i * 1.3 + m); });
}, { amb: 'fire', hits: [['fire', 0.0]] });
fx('goldedge', 'ขอบทองเรืองรอง (ชัยชนะ/ศักดิ์สิทธิ์)', (c, t) => {
  c.save(); c.globalCompositeOperation = 'screen'; edgeShade(c, '255,196,40', 0.6 + 0.15 * Math.sin(t * 3), 420); c.restore();
  [0, 1].forEach((m) => twinkle(c, t, 41 + m, 16, m ? W - 200 : 20, 120, 180, 1650, 26));
}, { hits: [['shine', 0.05]] });
fx('frost', 'เกล็ดน้ำแข็งเกาะขอบจอ', (c, t, age) => {
  const grow = easeOut(clamp(age / 1.2)), R = rng(57);
  edgeShade(c, '190,230,255', 0.62 * grow, 460);
  for (let i = 0; i < 70; i++) { const vert = R() > 0.4, x = vert ? (R() > 0.5 ? 0 : W) : R() * W, y = vert ? R() * H : (R() > 0.5 ? 0 : H), a = Math.atan2(960 - y, 540 - x) + (R() - 0.5) * 1.2, L = (50 + R() * 150) * grow; line(c, [[x, y], [x + Math.cos(a) * L, y + Math.sin(a) * L]], 'rgba(235,250,255,.8)', 4); [0.45, 0.7].forEach((k) => [-0.8, 0.8].forEach((s) => line(c, [[x + Math.cos(a) * L * k, y + Math.sin(a) * L * k], [x + Math.cos(a) * L * k + Math.cos(a + s) * L * 0.25, y + Math.sin(a) * L * k + Math.sin(a + s) * L * 0.25]], 'rgba(235,250,255,.65)', 2.5))); }
}, { amb: 'wind', hits: [['shine', 0.1]] });
fx('shockwave', 'คลื่นกระแทกจากกลางจอ', (c, t, age) => {
  [0, 0.16, 0.34].forEach((d, i) => { const k = clamp((age - d) / 0.7); if (k <= 0 || k >= 1) return; c.beginPath(); c.arc(540, 900, 60 + easeOut(k) * 1150, 0, TAU); c.strokeStyle = `rgba(255,250,230,${(1 - k) * 0.85})`; c.lineWidth = (70 - i * 18) * (1 - k) + 4; c.stroke(); });
}, { hits: [['boom', 0.0]] });
fx('suspense', 'ความมืดบีบเข้าจากขอบ (ระทึก)', (c, t, age) => {
  const k = ease(clamp(age / 2.2));
  edgeShade(c, '0,0,0', 0.7 + 0.28 * k, 520 - 340 * k);
}, { hits: [['riser', 0.0]] });
fx('blackout', 'จอมืดสนิทแล้วค่อยสว่าง', (c, t, age) => {
  const a = age < 0.45 ? 1 : 1 - ease((age - 0.45) / 0.7);
  if (a > 0) { c.globalAlpha = a; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}, { hits: [['thud', 0.0]] });
fx('cinema', 'แถบดำบนล่างแบบหนัง', (c, t, age) => {
  const h = 170 * easeOut(clamp(age / 0.5));
  c.fillStyle = '#000'; c.fillRect(0, 0, W, h); c.fillRect(0, H - h, W, h);
});
