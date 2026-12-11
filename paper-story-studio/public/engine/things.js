'use strict';
// สิ่งของ สถานที่ สัตว์ ที่ยกมาจากคลิปจริง และของแนวประวัติศาสตร์
const shadowBase = (c, rx, ry = rx * 0.1, a = 0.28) => { c.fillStyle = `rgba(25,10,4,${a})`; c.beginPath(); c.ellipse(0, 4, rx, ry, 0, 0, TAU); c.fill(); };

function flame(c, x, y, s, t) {
  glow(c, x, y - 40 * s, 190 * s, 'rgba(255,150,40,.7)', 0.8 + 0.2 * Math.sin(t * 13 + x));
  [['#e8401c', 1, 0], ['#ff9a22', 0.68, 1.7], ['#ffe678', 0.38, 3.1]].forEach(([col, k, ph]) => {
    const w = 46 * s * k, h = 130 * s * k * (1 + 0.12 * Math.sin(t * 11 + ph + x)), lean = Math.sin(t * 7 + ph) * 14 * s * k;
    P(c, (g) => { g.moveTo(x - w, y); g.bezierCurveTo(x - w * 1.2, y - h * 0.45, x - w * 0.1, y - h * 0.55, x + lean, y - h); g.bezierCurveTo(x + w * 0.2, y - h * 0.5, x + w * 1.2, y - h * 0.4, x + w, y); g.quadraticCurveTo(x, y + w * 0.55, x - w, y); }, col, { shadow: false });
  });
}
// แผ่นหินก้อนสี่เหลี่ยมคางหมูมีแสงเงา ใช้ประกอบสิ่งก่อสร้าง
function block(c, cx, y0, wBottom, wTop, h, color) {
  P(c, poly([[cx - wBottom / 2, y0], [cx + wBottom / 2, y0], [cx + wTop / 2, y0 - h], [cx - wTop / 2, y0 - h]]), lgrad(c, cx - wBottom / 2, 0, cx + wBottom / 2, 0, [shade(color, 0.22), color, shade(color, -0.34)]), { sa: 0.26 });
}
function bricks(c, x0, y0, w, h, rows, color = 'rgba(70,40,20,.28)') { for (let r = 1; r < rows; r++) { const y = y0 + r * h / rows; line(c, [[x0, y], [x0 + w, y]], color, 3.5); for (let k = (r % 2) * 40 + 30; k < w; k += 80) line(c, [[x0 + k, y], [x0 + k, y + h / rows]], color, 3); } }

// ---------- พระและเครื่องบูชา ----------
const buddhaModel = (id, th, pose) => model(id, 'พระและวัด', th, (c, t) => buddha(c, 0, 0, 1, { pose, t }), { rel: 1.45, slot: 'main', face: [0.5, 0.22], box: pose === 'bowl' ? [-330, -1010, 330, 20] : [-330, -840, 330, 20] });
buddhaModel('buddha', 'พระพุทธรูปปางมารวิชัย (ทองคำ)', 'mara');
buddhaModel('buddha_meditate', 'พระพุทธรูปปางสมาธิ', 'samadhi');
buddhaModel('buddha_bowl', 'พระพุทธรูปปางอุ้มบาตร (ยืน)', 'bowl');
model('temple', 'พระและวัด', 'โบสถ์/วิหารไทย', (c) => temple(c, 0, 0, 1), { rel: 1.5, slot: 'back' });
model('chedi', 'พระและวัด', 'เจดีย์ขาวทอง', (c) => C5.chedi(c, 0, 0, 1), { rel: 1.7, slot: 'back' });
model('chedi_old', 'พระและวัด', 'เจดีย์อิฐเก่า', (c) => C4.chedi(c, 0, 0, 1, { old: true }), { rel: 1.6, slot: 'back' });
model('stupa', 'พระและวัด', 'สถูป', (c) => C6.stupa(c, 0, 0, 1), { rel: 1.4, slot: 'back' });
model('sala', 'พระและวัด', 'ศาลาไม้', (c) => C5.sala(c, 0, 0, 1), { rel: 1.3, slot: 'back' });
model('candle', 'พระและวัด', 'เทียน', (c, t) => candle(c, 0, 0, t, 2, 1.6), { rel: 0.5 });
model('flowers', 'พระและวัด', 'พานดอกไม้', (c) => flowers(c, 0, 0, 1.4), { rel: 0.36 });
model('incense', 'พระและวัด', 'กระถางธูป', (c, t) => C5.incense(c, 0, 0, 1.4, t), { rel: 0.55 });
model('chatra', 'พระและวัด', 'ฉัตร', (c) => chatra(c, 0, 0, 1, '#e8ac28'), { rel: 1.35 });
model('altar', 'พระและวัด', 'แท่นบูชา', (c) => { c.translate(-540, -184); C5.altar(c, 0); }, { rel: 0.5 });
model('bells', 'พระและวัด', 'ระฆังวัด', (c, t) => { limb(c, [[-170, 0], [-150, -380]], '#8a3a24', 30); limb(c, [[170, 0], [150, -380]], '#8a3a24', 30); limb(c, [[-190, -376], [190, -376]], '#a8442a', 32); c.save(); c.translate(0, -360); c.rotate(Math.sin(t * 3) * 0.07); P(c, (g) => { g.moveTo(-34, 30); g.bezierCurveTo(-96, 60, -66, 190, -108, 224); g.lineTo(108, 224); g.bezierCurveTo(66, 190, 96, 60, 34, 30); g.closePath(); }, lgrad(c, -110, 0, 110, 0, ['#f2d878', '#b8861c', '#5e3e06']), { sa: 0.35 }); [90, 190].forEach((y) => line(c, [[-76, y], [0, y + 12], [76, y]], 'rgba(255,240,180,.6)', 7)); vol(c, ell(0, 244, 24, 20), '#8a6010', 0, 244, 26); line(c, [[0, 0], [0, 34]], '#5a3a14', 16); c.restore(); }, { rel: 1.1 });

// ---------- ตำนานและสัตว์ ----------
model('naga', 'ตำนาน', 'พญานาค (เขียว)', (c, t) => C2.naga(c, { x: 0, y: -590, t, color: 'green' }), { rel: 1.9, face: [0.62, 0.2] });
model('naga_gold', 'ตำนาน', 'พญานาคทอง', (c, t) => C2.naga(c, { x: 0, y: -590, t, color: 'gold' }), { rel: 1.9, face: [0.62, 0.2] });
model('snake', 'สัตว์', 'งูขดหลายวง (ชูคอ)', (c, t) => { C6.coiledSnake(c, 0, 0, t, 'back'); C6.coiledSnake(c, 0, 0, t, 'front'); }, { rel: 1.0 });
model('yantra', 'ตำนาน', 'ผ้ายันต์เรืองแสง', (c, t) => C5.yantraCloth(c, 0, -500, 360, 460, t, 0.5), { rel: 1.2, anchor: 'center', box: [-240, -600, 240, -20] });
model('orb', 'ตำนาน', 'ลูกแก้วเรืองแสง', (c, t) => C6.orb(c, 0, 0, 90, t), { rel: 0.55, anchor: 'center', box: [-110, -110, 110, 110] });
model('leafbook', 'ประวัติศาสตร์', 'คัมภีร์ใบลาน', (c, t) => C5.leafBook(c, 0, 0, t, 1), { rel: 0.8, anchor: 'center' });
model('elephant', 'สัตว์', 'ช้าง', (c, t, p) => elephantShape(c, t, p.color || '#8e8c98'), { rel: 1.35, face: [0.78, 0.25] });
function elephantShape(c, t, col) {
  shadowBase(c, 300);
  const dk = shade(col, -0.3), sw = Math.sin(t * 1.6) * 26, flap = Math.sin(t * 2.3) * 0.07;
  line(c, [[-240, -280], [-292, -200], [-286 + sw * 0.4, -118]], dk, 20); vol(c, ell(-286 + sw * 0.4, -108, 17, 26), '#4a4650', -286, -108, 26);
  [[-110, dk], [130, dk], [-180, col], [60, col]].forEach(([x, k]) => { vol(c, box(x - 48, -190, 96, 190, 32), k, x - 12, -130, 110); [-26, 0, 26].forEach((d) => vol(c, ell(x + d, -12, 13, 11), '#e8dcc4', x + d, -12, 13)); });
  vol(c, ell(-30, -262, 236, 148, -0.03), col, -80, -320, 260);
  c.beginPath(); c.moveTo(250, -340); c.bezierCurveTo(330, -280, 292, -150, 330, -90); c.quadraticCurveTo(350 + sw * 0.6, -48, 396 + sw, -78); c.strokeStyle = shade(col, -0.2); c.lineWidth = 62; c.lineCap = 'round'; c.stroke(); c.strokeStyle = col; c.lineWidth = 46; c.stroke();
  [[296, -240], [308, -190], [318, -140]].forEach(([x, y]) => line(c, [[x - 24, y - 4], [x, y + 6], [x + 22, y - 8]], 'rgba(50,40,56,.4)', 5));
  vol(c, ell(190, -362, 128, 124, 0.15), col, 160, -400, 150);
  P(c, (g) => { g.moveTo(262, -292); g.quadraticCurveTo(330, -214, 404, -244); g.quadraticCurveTo(348, -232, 296, -312); g.closePath(); }, '#fbf2dc', { sa: 0.3 });
  c.save(); c.translate(140, -420); c.rotate(flap); vol(c, (g) => { g.moveTo(0, -4); g.bezierCurveTo(-150, -70, -176, 100, -66, 160); g.quadraticCurveTo(6, 156, 26, 64); g.closePath(); }, col, -60, 40, 130); P(c, (g) => { g.moveTo(-14, 22); g.bezierCurveTo(-110, -14, -124, 88, -60, 128); g.quadraticCurveTo(-14, 120, 2, 62); g.closePath(); }, '#c8949c', { shadow: false }); c.restore();
  c.beginPath(); ell(236, -386, 16, t % 3.6 < 0.12 ? 2 : 18)(c); c.fillStyle = '#170f14'; c.fill(); c.beginPath(); ell(231, -393, 5.5, 5.5)(c); c.fillStyle = '#fff'; c.fill(); line(c, [[210, -416], [240, -426], [266, -412]], '#3a3440', 7);
  c.beginPath(); ell(214, -340, 28, 18)(c); c.fillStyle = 'rgba(220,110,100,.28)'; c.fill();
}
model('buffalo', 'สัตว์', 'ควาย', (c, t) => C4.buffalo(c, 0, 0, 1, t, {}), { rel: 0.95, face: [0.15, 0.4] });
model('rooster', 'สัตว์', 'ไก่แก้บน (รูปปั้นไก่บนฐานทอง)', (c) => C4.rooster(c, 0, 0, 1), { rel: 0.45, face: [0.7, 0.25] });
model('duck', 'สัตว์', 'เป็ด', (c) => duck(c, 0, 0, 1.4, 0), { rel: 0.3 });
model('catfish', 'สัตว์', 'ปลาบึก/ปลาดุก', (c, t) => C2.catfish(c, 0, 0, 1, t), { rel: 0.75, anchor: 'center', slot: 'air' });
model('porcupine', 'สัตว์', 'เม่น', (c, t) => C2.porcupine(c, 0, 0, 1, t), { rel: 0.7 });
model('horse', 'สัตว์', 'ม้า', (c, t, p) => horseShape(c, t, p.color || '#8a5230'), { rel: 1.15, face: [0.86, 0.2] });
function horseShape(c, t, col) {
  shadowBase(c, 230);
  const dk = shade(col, -0.45), swish = Math.sin(t * 2.2) * 16;
  line(c, [[-190, -250], [-262, -210 + swish], [-240, -96 + swish]], dk, 40);
  [[-140, -1], [96, 1]].forEach(([x, m]) => { limb(c, [[x + 24, -190], [x + 44, -96], [x + 30, -14]], shade(col, -0.2), 34); vol(c, box(x + 10, -26, 42, 26, 8), '#2a1c14', x + 30, -14, 26); });
  vol(c, ell(-30, -230, 190, 98, -0.04), col, -30, -240, 190);
  [[-168, 0], [70, 1]].forEach(([x]) => { limb(c, [[x, -200], [x - 14, -104], [x, -14]], col, 40); vol(c, box(x - 20, -28, 44, 28, 8), '#2a1c14', x, -14, 28); });
  vol(c, (g) => { g.moveTo(70, -292); g.quadraticCurveTo(130, -420, 196, -452); g.lineTo(236, -400); g.quadraticCurveTo(190, -300, 158, -226); g.closePath(); }, col, 150, -340, 110);
  vol(c, (g) => { g.moveTo(182, -462); g.quadraticCurveTo(232, -476, 262, -440); g.quadraticCurveTo(316, -388, 310, -362); g.quadraticCurveTo(286, -340, 252, -368); g.quadraticCurveTo(196, -388, 182, -462); }, col, 232, -420, 80);
  [[188, -462, -0.5], [214, -466, 0.1]].forEach(([x, y, a]) => vol(c, ell(x, y - 18, 11, 28, a), col, x, y - 18, 26));
  line(c, [[186, -454], [120, -400], [92, -320], [66, -288]], dk, 30); line(c, [[190, -466], [236, -448], [250, -424]], dk, 16);
  c.beginPath(); ell(232, -424, 10, 11)(c); c.fillStyle = '#170b06'; c.fill(); c.beginPath(); ell(229, -428, 3.5, 3.5)(c); c.fillStyle = '#fff'; c.fill(); c.beginPath(); ell(296, -370, 6, 5)(c); c.fillStyle = '#2a1208'; c.fill();
  line(c, [[-30, -320], [30, -322]], '#b8301c', 16); vol(c, box(-90, -330, 130, 56, 20), '#c8402c', -30, -310, 70); line(c, [[-90, -288], [40, -288]], '#f2b822', 8);
}
model('dog', 'สัตว์', 'หมา', (c, t, p) => petShape(c, t, p.color || '#c8924c', 'dog'), { rel: 0.5, face: [0.72, 0.3] });
model('cat', 'สัตว์', 'แมว', (c, t, p) => petShape(c, t, p.color || '#e8e0d0', 'cat'), { rel: 0.45, face: [0.72, 0.35] });
function petShape(c, t, col, kind) {
  shadowBase(c, 140);
  const dk = shade(col, -0.35), wag = Math.sin(t * (kind === 'dog' ? 7 : 2.4)) * 26;
  line(c, [[-96, -84], [-156, -110], [-160 + wag * 0.4, -190 + Math.abs(wag) * 0.3]], dk, kind === 'dog' ? 26 : 20);
  vol(c, ell(-34, -84, 100, 70), col, -34, -96, 100);
  [-84, -30, 18, 56].forEach((x, i) => { limb(c, [[x, -62], [x + 4, -12]], i % 2 ? col : dk, 28); vol(c, ell(x + 8, -9, 19, 11), col, x + 8, -9, 18); });
  if (kind === 'cat') [[18, -218, -22], [104, -222, 22]].forEach(([x, y, d]) => { vol(c, poly([[x, y + 34], [x + d * 0.6, y - 40], [x + 46, y + 22]]), col, x + 20, y, 40); P(c, poly([[x + 11, y + 24], [x + d * 0.5 + 7, y - 16], [x + 35, y + 18]]), '#e8a0a0', { shadow: false }); });
  else [[4, -196, 0.5], [128, -198, -0.5]].forEach(([x, y, a]) => vol(c, ell(x, y + 18, 24, 54, a), dk, x, y + 18, 50));
  vol(c, ell(68, -160, 76, 68), col, 62, -170, 80);
  vol(c, ell(80, -134, 42, 28), shade(col, 0.4), 76, -140, 40, { shadow: false });
  [[42, -174], [100, -176]].forEach(([x, y]) => { c.beginPath(); ell(x, y, 13, (t % 3.2 < 0.12) ? 2 : 15)(c); c.fillStyle = '#1c0e08'; c.fill(); c.beginPath(); ell(x - 4, y - 5, 4.5, 4.5)(c); c.fillStyle = '#fff'; c.fill(); });
  vol(c, ell(80, -146, 13, 9), kind === 'dog' ? '#2a1610' : '#d86a72', 80, -146, 14); line(c, [[66, -126], [80, -120], [94, -126]], '#4a1c10', 4.5);
  if (kind === 'cat') [-1, 1].forEach((m) => [-6, 8].forEach((d) => line(c, [[80 + m * 24, -136 + d * 0.4], [80 + m * 78, -140 + d * 1.6]], 'rgba(70,40,30,.55)', 3)));
}
model('birds', 'สัตว์', 'ฝูงนกบิน', (c, t) => { for (let i = 0; i < 5; i++) { const x = -240 + i * 120, y = (i % 2) * 60 - 40 + Math.sin(t * 2 + i) * 12, f = Math.sin(t * 9 + i * 2) * 22; line(c, [[x - 44, y - f], [x - 18, y - 14 - f * 0.2], [x, y]], '#2a1e22', 10); line(c, [[x, y], [x + 18, y - 14 - f * 0.2], [x + 44, y - f]], '#2a1e22', 10); } }, { rel: 0.35, anchor: 'center', slot: 'sky', box: [-300, -110, 300, 90] });

// ---------- ธรรมชาติ ----------
model('tree', 'ธรรมชาติ', 'ต้นไม้ใหญ่', (c, t) => bigTree(c, 0, 0, 1, 'day', t), { rel: 2.0, slot: 'back' });
model('palm_tree', 'ธรรมชาติ', 'ต้นตาล/มะพร้าว', (c, t) => palm(c, 0, 0, 560, '#4f8a48', 40, Math.sin(t * 1.1) * 8), { rel: 1.9, slot: 'back' });
model('chanod', 'ธรรมชาติ', 'ต้นชะโนด', (c, t) => C2.chanod(c, 0, 0, 640, t, {}), { rel: 2.0, slot: 'back' });
model('bush', 'ธรรมชาติ', 'พุ่มไม้', (c) => C2.bush(c, 0, -80, 150, '#3f7a32', 7), { rel: 0.55 });
model('reeds', 'ธรรมชาติ', 'กอกก', (c, t) => reeds(c, 0, 0, 1.3, t), { rel: 0.85 });
model('lotus', 'ธรรมชาติ', 'ดอกบัว', (c, t) => lotus(c, 0, -30, 1.4, t), { rel: 0.35 });
model('cloud', 'ธรรมชาติ', 'ก้อนเมฆ', (c, t) => cloud(c, -90, 0, 1.4, '#f7f4ec'), { rel: 0.5, anchor: 'center', slot: 'sky' });
model('sugarcane', 'ธรรมชาติ', 'กออ้อย', (c, t) => C5.caneRow(c, 0, 380, 18, 5, t, 41, -140, 140), { rel: 1.3 });
model('rice', 'ธรรมชาติ', 'กอข้าว', (c, t) => C6.riceRow(c, 0, 200, 4, t, 7, -160, 160), { rel: 0.6 });
model('sheaves', 'ธรรมชาติ', 'ฟ่อนข้าว', (c, t) => C6.sheaves(c, 0, 0, 1.2, t), { rel: 0.6 });
model('island', 'ธรรมชาติ', 'เกาะป่า', (c, t) => C2.island(c, 0, 0, 1, t, { reflect: false }), { rel: 1.2, slot: 'back' });
model('rock', 'ธรรมชาติ', 'โขดหิน', (c) => { shadowBase(c, 210); [[-90, -70, 120, 88, '#7a7470'], [96, -56, 104, 70, '#6a6462'], [6, -118, 128, 132, '#8c847c']].forEach(([x, y, rx, ry, col]) => vol(c, (g) => { g.moveTo(x - rx, 0); g.lineTo(x - rx * 0.78, y - ry * 0.36); g.lineTo(x - rx * 0.2, y - ry * 0.8); g.lineTo(x + rx * 0.5, y - ry * 0.55); g.lineTo(x + rx, 0); g.closePath(); }, col, x, y, rx)); }, { rel: 0.55 });
model('fire', 'ธรรมชาติ', 'กองไฟ', (c, t) => { shadowBase(c, 150); [-0.35, 0.35, 0].forEach((a, i) => { c.save(); c.translate(0, -18 - i * 6); c.rotate(a); P(c, box(-120, -16, 240, 34, 14), vgrad(c, -16, 18, ['#8a5a30', '#3a2010'])); c.restore(); }); flame(c, -48, -30, 0.9, t); flame(c, 52, -30, 0.8, t + 2); flame(c, 0, -34, 1.5, t + 1); }, { rel: 0.65 });

// ---------- ของใช้ ----------
model('ship', 'ยานพาหนะ', 'เรือสำเภา', (c, t, p) => C6.junk(c, 0, 0, 1, t, { sail: 1 }), { rel: 1.7, slot: 'back', face: [0.5, 0.5] });
model('raft', 'ยานพาหนะ', 'แพไม้ไผ่ (ว่าง)', (c, t) => C3.raft(c, 0, 0, 1, t, { image: false }), { rel: 0.5 });
model('cart', 'ยานพาหนะ', 'เกวียน', (c, t) => C3.cart(c, 0, 0, 1, t, { image: false }), { rel: 1.0 });
model('pushcart', 'ยานพาหนะ', 'รถเข็นไม้', (c, t) => C4.pushcart(c, 0, 0, 1, t, {}), { rel: 0.75 });
model('furnace', 'ของใช้', 'เตาหลอม', (c, t) => C3.furnace(c, 0, 0, 1.2, t, 1), { rel: 0.85 });
model('jar', 'ของใช้', 'ไหดินเผา', (c) => C5.jar(c, 0, 0, 1.6), { rel: 0.5 });
model('water_jar', 'ของใช้', 'โอ่งน้ำ', (c) => C6.bigJar(c, 0, 0, 1.2), { rel: 0.65 });
model('cane_press', 'ของใช้', 'หีบอ้อยไม้โบราณ', (c, t) => C5.canePress(c, 0, 0, 1, t), { rel: 1.1 });
model('cradle', 'ของใช้', 'เปลผ้าเด็กอ่อน', (c, t) => C6.cradle(c, 0, 0, 1, t, { ax: 390, ay: -470 }), { rel: 1.2 });
model('bed', 'ของใช้', 'เตียงมีคนนอน', (c, t) => { c.translate(-470, -1550); C5.bed(c, t); }, { rel: 0.7, face: [0.24, 0.3] });
model('ledger', 'ของใช้', 'สมุดบัญชี/เอกสาร (ใส่ "text")', (c, t, p) => C6.ledger(c, 0, 0, 1, 0, p.text || 'เอกสาร'), { rel: 0.6, anchor: 'center', slot: 'air' });
model('torn_ledger', 'ของใช้', 'เอกสารถูกฉีก (ใส่ "text")', (c, t, p) => C6.ledger(c, 0, 0, 1, ease((p.age ?? 1) / 0.9) * 0.8, p.text || 'เอกสาร'), { rel: 0.6, anchor: 'center', slot: 'air', box: [-280, -220, 280, 220] });
model('firecrackers', 'ของใช้', 'ประทัด', (c, t, p) => C4.crackers(c, 0, -420, 0, t, clamp((p.age ?? 0) / 2.5)), { rel: 1.2, box: [-80, -500, 80, 10] });
model('slingshot', 'ของใช้', 'หนังสติ๊ก', (c) => C4.slingshot(c, 0, 0, 1.6), { rel: 0.4, anchor: 'center' });
model('sign', 'ของใช้', 'ป้ายไม้ (ใส่ข้อความ "text")', (c, t, p) => { const text = p.text || 'ป้าย'; c.font = FONT(74); const w = c.measureText(text).width + 100; [-w * 0.3, w * 0.3].forEach((x) => limb(c, [[x, 0], [x, -170]], '#6a4224', 26)); woodSign(c, 0, -230, text, 74); }, { rel: 0.65 });
model('flag_big', 'ของใช้', 'ธงสีบนเสา', (c, t, p) => { shadowBase(c, 60); limb(c, [[0, 0], [0, -560]], '#8a6a3a', 22); vol(c, ell(0, -566, 20, 20), '#f2b822', 0, -566, 22); const col = p.color || '#c8342c'; P(c, (g) => { g.moveTo(8, -548); g.quadraticCurveTo(130, -590 + Math.sin(t * 4) * 26, 290, -530 + Math.sin(t * 4 + 2) * 18); g.lineTo(276, -372 + Math.sin(t * 4 + 2) * 18); g.quadraticCurveTo(140, -420 + Math.sin(t * 4) * 26, 8, -380); g.closePath(); }, vgrad(c, -570, -380, [shade(col, 0.2), col, shade(col, -0.35)]), { sa: 0.3 }); }, { rel: 1.5 });

// ---------- ประวัติศาสตร์โลก ----------
const hist = (id, th, draw, o = {}) => model(id, 'ประวัติศาสตร์', th, draw, { slot: 'back', ...o });
hist('pyramid', 'พีระมิด', (c) => { shadowBase(c, 470); P(c, poly([[-440, 0], [40, -520], [60, 0]]), lgrad(c, -440, 0, 60, -500, ['#f6d890', '#d8a850']), { sa: 0.3 }); P(c, poly([[60, 0], [40, -520], [450, 0]]), lgrad(c, 40, -500, 450, 0, ['#b8843c', '#6e4a1c']), { sa: 0.3 }); for (let i = 1; i < 12; i++) { const k = i / 12, y = -520 * (1 - k); line(c, [[40 - 480 * k, y], [40 + 14 * k, y + 4]], 'rgba(110,70,20,.35)', 4); line(c, [[40 + 14 * k, y + 4], [40 + 410 * k, y]], 'rgba(50,28,6,.4)', 4); } P(c, box(-30, -86, 70, 86, 6), '#4a3010'); }, { rel: 1.3 });
hist('greek_temple', 'วิหารเสาหินกรีก/โรมัน', (c) => { shadowBase(c, 440); [[900, 0], [840, -34], [780, -68]].forEach(([w, y]) => block(c, 0, y, w, w, 34, '#e8e0cc')); for (let i = 0; i < 6; i++) { const x = -300 + i * 120; block(c, x, -102, 74, 60, 310, '#f4eee0'); [-22, 0, 22].forEach((d) => line(c, [[x + d, -116], [x + d * 0.82, -398]], 'rgba(120,100,70,.35)', 5)); block(c, x, -410, 80, 94, 24, '#e0d4b8'); } block(c, 0, -434, 760, 760, 54, '#e8dec6'); P(c, poly([[-420, -488], [0, -650], [420, -488]]), vgrad(c, -650, -488, ['#fbf4e2', '#c8b890']), { sa: 0.3 }); P(c, poly([[-300, -506], [0, -620], [300, -506]]), '#d8a868', { shadow: false }); }, { rel: 1.4 });
hist('castle', 'ปราสาทหิน/ป้อม', (c, t) => { shadowBase(c, 470); const wall = '#a8a096'; block(c, 0, 0, 620, 600, 270, wall); bricks(c, -300, -270, 600, 270, 6); for (let i = -4; i <= 4; i++) block(c, i * 66, -270, 40, 40, 42, wall); [-360, 360].forEach((x) => { block(c, x, 0, 200, 170, 450, '#b8aea2'); bricks(c, x - 84, -440, 168, 440, 9); P(c, poly([[x - 118, -444], [x, -640], [x + 118, -444]]), lgrad(c, x - 110, 0, x + 110, 0, ['#d8503c', '#7a1e16']), { sa: 0.3 }); line(c, [[x, -636], [x, -720]], '#5a3a1c', 8); P(c, poly([[x, -720], [x + 76 + Math.sin(t * 5 + x) * 8, -696], [x, -672]]), '#f2b822'); P(c, box(x - 24, -360, 48, 76, 24), '#3a2c28'); }); P(c, (g) => { g.moveTo(-90, 0); g.lineTo(-90, -110); g.arc(0, -110, 90, Math.PI, 0); g.lineTo(90, 0); g.closePath(); }, vgrad(c, -200, 0, ['#5a3418', '#2a160a'])); [-45, 0, 45].forEach((x) => line(c, [[x, -190], [x, 0]], 'rgba(0,0,0,.4)', 6)); }, { rel: 1.5 });
hist('city_wall', 'กำแพงเมืองโบราณพร้อมประตู', (c) => { shadowBase(c, 520); block(c, 0, 0, 1040, 1000, 250, '#e8dcc0'); bricks(c, -500, -250, 1000, 250, 5, 'rgba(120,90,50,.25)'); for (let i = -7; i <= 7; i++) P(c, (g) => { g.moveTo(i * 66 - 24, -250); g.lineTo(i * 66 - 24, -290); g.quadraticCurveTo(i * 66, -326, i * 66 + 24, -290); g.lineTo(i * 66 + 24, -250); g.closePath(); }, '#f4ead0'); P(c, (g) => { g.moveTo(-100, 0); g.lineTo(-100, -130); g.arc(0, -130, 100, Math.PI, 0); g.lineTo(100, 0); g.closePath(); }, vgrad(c, -230, 0, ['#8a2c1c', '#3a100a'])); line(c, [[0, -228], [0, 0]], 'rgba(0,0,0,.45)', 7); [-1, 1].forEach((m) => [-150, -100, -50].forEach((y) => vol(c, ell(m * 42, y, 9, 9), '#f2b822', m * 42, y, 10))); P(c, poly([[-190, -290], [0, -420], [190, -290]]), vgrad(c, -420, -290, ['#c8503a', '#6e1c14'])); line(c, [[-190, -290], [0, -420], [190, -290]], '#f2b822', 12); }, { rel: 1.0 });
hist('prang', 'ปรางค์/ปราสาทหินแบบขอม', (c) => { shadowBase(c, 380); const col = '#b8865a'; [[680, 0, 60], [560, -60, 54], [450, -114, 50]].forEach(([w, y, h]) => { block(c, 0, y, w, w - 24, h, col); line(c, [[-w / 2 + 16, y - h * 0.5], [w / 2 - 16, y - h * 0.5]], 'rgba(60,30,10,.3)', 5); }); block(c, 0, -164, 330, 320, 190, '#c89468'); P(c, (g) => { g.moveTo(-56, -164); g.lineTo(-56, -270); g.quadraticCurveTo(0, -340, 56, -270); g.lineTo(56, -164); g.closePath(); }, '#3a2214'); let y = -354, w = 320; for (let i = 0; i < 6; i++) { const h = 74 - i * 5; block(c, 0, y, w, w * 0.8, h, i % 2 ? '#a87a50' : '#c89468'); for (let k = -2; k <= 2; k++) P(c, poly([[k * w * 0.17 - 14, y - h + 8], [k * w * 0.17, y - h - 30], [k * w * 0.17 + 14, y - h + 8]]), '#d8a878'); y -= h; w *= 0.8; } P(c, (g) => { g.moveTo(-w / 2, y); g.quadraticCurveTo(-w / 3, y - 80, 0, y - 110); g.quadraticCurveTo(w / 3, y - 80, w / 2, y); g.closePath(); }, '#c89468'); line(c, [[0, y - 108], [0, y - 160]], '#8a5a34', 10); }, { rel: 1.8 });
hist('pavilion_cn', 'ศาลาจีนโบราณ', (c) => { shadowBase(c, 380); block(c, 0, 0, 660, 640, 46, '#b8a898'); [[-240, 0], [-80, 0], [80, 0], [240, 0]].forEach(([x]) => block(c, x, -46, 42, 42, 240, '#c0382c')); [[-286, 800], [-470, 560]].forEach(([y, w]) => { P(c, (g) => { g.moveTo(-w / 2, y); g.quadraticCurveTo(-w / 2 - 40, y - 8, -w / 2 - 50, y - 50); g.quadraticCurveTo(-w * 0.28, y - 30, -w * 0.18, y - 130); g.lineTo(w * 0.18, y - 130); g.quadraticCurveTo(w * 0.28, y - 30, w / 2 + 50, y - 50); g.quadraticCurveTo(w / 2 + 40, y - 8, w / 2, y); g.closePath(); }, vgrad(c, y - 130, y, ['#4a8a6a', '#1e4a3a']), { sa: 0.34 }); for (let k = -5; k <= 5; k++) line(c, [[k * w * 0.03, y - 122], [k * w * 0.085, y - 8]], 'rgba(10,30,20,.4)', 6); line(c, [[-w * 0.2, y - 130], [w * 0.2, y - 130]], '#f2b822', 14); if (y === -286) block(c, 0, y - 130, 360, 340, 54, '#d8503c'); }); vol(c, ell(0, -624, 26, 26), '#f2b822', 0, -624, 28); }, { rel: 1.4 });
hist('house_old', 'บ้านไม้ใต้ถุน', (c) => hut(c, 0, 0, 2.4), { rel: 1.2 });
hist('cannon', 'ปืนใหญ่โบราณ', (c) => { shadowBase(c, 190); c.save(); c.translate(-20, -118); c.rotate(-0.2); P(c, (g) => { g.moveTo(-150, -52); g.lineTo(190, -34); g.lineTo(190, 34); g.lineTo(-150, 52); g.quadraticCurveTo(-196, 0, -150, -52); }, vgrad(c, -52, 52, ['#8a94a0', '#3a424c', '#14181e']), { sa: 0.35 }); [-110, 20, 176].forEach((x) => P(c, box(x, -56 + (x + 150) * 0.05, 22, 112 - (x + 150) * 0.1, 8), '#5a646e')); c.restore(); C3.wheel(c, -40, -72, 72, 0, '#7a4e2a'); }, { rel: 0.6, slot: null });
hist('treasure', 'หีบสมบัติ', (c, t) => { shadowBase(c, 170); P(c, (g) => { g.moveTo(-150, -150); g.quadraticCurveTo(-150, -260, 0, -262); g.quadraticCurveTo(150, -260, 150, -150); g.closePath(); }, vgrad(c, -262, -150, ['#7a4a22', '#4a280e'])); for (let i = 0; i < 26; i++) { const R = rng(i + 3), x = -118 + R() * 236, y = -150 - R() * 40 * (1 - Math.abs(x) / 150); vol(c, ell(x, y, 24, 14), '#f2b822', x, y, 24); } P(c, box(-156, -146, 312, 146, 16), vgrad(c, -146, 0, ['#a8703a', '#5a3414']), { sa: 0.34 }); [-110, 0, 110].forEach((x) => P(c, box(x - 13, -146, 26, 146, 5), '#d8a63a')); vol(c, box(-28, -120, 56, 60, 12), '#f2c84a', 0, -92, 36); sparkle(c, -60, -196, 30, 0.5 + 0.5 * Math.sin(t * 4)); sparkle(c, 88, -176, 22, 0.5 + 0.5 * Math.sin(t * 5 + 2)); }, { rel: 0.55, slot: null });
hist('coins', 'กองเหรียญทอง', (c, t) => { shadowBase(c, 170); [[-100, 5], [-18, 9], [70, 6], [128, 3], [-150, 2]].forEach(([x, n], j) => { for (let i = 0; i < n; i++) { const y = -14 - i * 24; vol(c, ell(x + (i % 2) * 5, y, 52, 17), '#f2b822', x, y, 52); } }); sparkle(c, -18, -250, 36, 0.5 + 0.5 * Math.sin(t * 4)); }, { rel: 0.55, slot: null });
hist('sword_shield', 'ดาบไขว้และโล่', (c) => { [-1, 1].forEach((m) => { c.save(); c.rotate(m * 0.62); P(c, poly([[-22, 80], [-18, -300], [0, -340], [18, -300], [22, 80]]), lgrad(c, -22, 0, 22, 0, ['#ffffff', '#b8c2cc', '#5a646e']), { sa: 0.3 }); limb(c, [[-62, 92], [62, 92]], '#e8b43a', 26); limb(c, [[0, 100], [0, 188]], '#5a3418', 30); c.restore(); }); P(c, (g) => { g.moveTo(-150, -150); g.lineTo(150, -150); g.quadraticCurveTo(150, 80, 0, 186); g.quadraticCurveTo(-150, 80, -150, -150); }, lgrad(c, -150, -150, 150, 150, ['#d8402c', '#7a1410']), { sa: 0.4 }); line(c, [[-122, -122], [122, -122], [90, 52], [0, 142], [-90, 52], [-122, -122]], '#f2b822', 16); vol(c, ell(0, -20, 52, 52), '#f2b822', 0, -20, 56); }, { rel: 0.9, anchor: 'center', slot: 'air' });
hist('drum', 'กลองศึก', (c, t, p) => { shadowBase(c, 190); limb(c, [[-130, 0], [-80, -90]], '#6a4224', 30); limb(c, [[130, 0], [80, -90]], '#6a4224', 30); vol(c, (g) => { g.moveTo(-140, -330); g.quadraticCurveTo(-210, -210, -140, -90); g.lineTo(140, -90); g.quadraticCurveTo(210, -210, 140, -330); g.closePath(); }, '#b0382c', 0, -220, 190); [-324, -96].forEach((y) => line(c, [[-142, y], [0, y + 16], [142, y]], '#f2b822', 18)); vol(c, ell(0, -330, 140, 42), '#f2e4c0', 0, -330, 140); const hit = Math.abs(Math.sin(t * 8)); limb(c, [[190, -470 + hit * 90], [52, -360 + hit * 20]], '#8a5a30', 22); vol(c, ell(52, -360 + hit * 20, 24, 20), '#d8c8a8', 52, -360 + hit * 20, 24); }, { rel: 0.9, slot: null });
hist('big_scroll', 'ม้วนจารึกคลี่ (ใส่ "text")', (c, t, p) => { const k = ease((p.age ?? 2) / 0.7); const h = 90 + 460 * k; P(c, box(-300, -h / 2, 600, h, 8), vgrad(c, -h / 2, h / 2, ['#fff6da', '#eed7a4', '#d8b87a']), { sa: 0.35, sy: 16 }); [-h / 2 - 8, h / 2 + 8].forEach((y) => { limb(c, [[-350, y], [350, y]], '#8a4a24', 44); [-362, 362].forEach((x) => vol(c, ell(x, y, 20, 30), '#e8b43a', x, y, 30)); }); c.save(); c.beginPath(); c.rect(-290, -h / 2 + 24, 580, h - 48); c.clip(); c.fillStyle = '#4a2410'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (p.text) { c.font = FONT(66, 700); const rows = wrapText(c, p.text, 520); rows.forEach((r, i) => c.fillText(r, 0, (i - (rows.length - 1) / 2) * 100)); } else for (let i = -3; i <= 3; i++) line(c, [[-220, i * 62], [-120, i * 62 - 10], [-20, i * 62 + 6], [100, i * 62 - 6], [220, i * 62]], 'rgba(90,44,16,.6)', 9); c.restore(); }, { rel: 0.85, anchor: 'center', slot: 'air', box: [-385, -310, 385, 310] });
hist('globe', 'ลูกโลกตั้งโต๊ะ', (c, t) => { shadowBase(c, 130); block(c, 0, 0, 200, 150, 36, '#8a5a30'); limb(c, [[0, -34], [0, -92]], '#c8922c', 26); c.beginPath(); c.arc(0, -250, 176, -0.7, 2.6); c.strokeStyle = '#d8a63a'; c.lineWidth = 18; c.stroke(); earthShape(c, 0, -250, 150, t * 0.25); }, { rel: 0.75, slot: null });
hist('hourglass', 'นาฬิกาทราย', (c, t, p) => { shadowBase(c, 140); const k = ((p.age ?? t) / 6) % 1; [-420, -20].forEach((y) => block(c, 0, y + 20, 280, 280, 34, '#8a5a30')); [-118, 118].forEach((x) => limb(c, [[x, -30], [x, -394]], '#a8703a', 20)); const glass = (g) => { g.moveTo(-92, -394); g.bezierCurveTo(-92, -290, -12, -250, -12, -214); g.bezierCurveTo(-12, -178, -92, -136, -92, -34); g.lineTo(92, -34); g.bezierCurveTo(92, -136, 12, -178, 12, -214); g.bezierCurveTo(12, -250, 92, -290, 92, -394); g.closePath(); }; P(c, glass, 'rgba(190,230,255,.45)', { sa: 0.15 }); c.save(); c.beginPath(); glass(c); c.clip(); c.fillStyle = '#f2b83c'; c.fillRect(-100, -350 + k * 130, 200, 136 - k * 130); c.beginPath(); c.moveTo(-100, -34); c.lineTo(0, -60 - k * 130); c.lineTo(100, -34); c.fill(); line(c, [[0, -218], [0, -60 - k * 120]], '#f2b83c', 6); c.restore(); line(c, [[-70, -370], [-30, -272]], 'rgba(255,255,255,.8)', 9); }, { rel: 0.8, slot: null, box: [-145, -430, 145, 14] });
