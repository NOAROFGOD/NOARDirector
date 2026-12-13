'use strict';
// HUD บนจอ (ช่อง "hud" ของช็อต) และทรานซิชันเปลี่ยนฉาก (ช่อง "trans")
// ทุกอย่างคำนวณจากเวลาเท่านั้น เฟรมเดิม = ภาพเดิมเสมอ (ใช้เรนเดอร์ทำต่อจากจุดค้างได้)

const HUDS = {};
function hud(id, th, draw, o = {}) { HUDS[id] = { id, th, draw, sound: 'pop', ...o }; }
const HUD_INK = 'rgba(12,16,30,.82)', HUD_CYAN = '#5ff0ff', HUD_GOLD = '#ffd23c', HUD_RED = '#ff4a3c';

// แผ่น HUD มุมตัด มีความหนาด้านหลังให้ดูลอย (2.5D)
function hudPlate(c, x, y, w, h, edge = HUD_CYAN) {
  const cut = 22;
  const path = (dx, dy) => poly([[x + cut + dx, y + dy], [x + w + dx, y + dy], [x + w + dx, y + h - cut + dy], [x + w - cut + dx, y + h + dy], [x + dx, y + h + dy], [x + dx, y + cut + dy]]);
  P(c, path(9, 11), 'rgba(0,0,0,.34)');
  P(c, path(0, 0), HUD_INK);
  c.beginPath(); path(0, 0)(c); c.strokeStyle = edge; c.lineWidth = 4; c.stroke();
  line(c, [[x + 14, y + h - 10], [x + 14 + Math.min(150, w * 0.3), y + h - 10]], edge, 6, 'butt');
}
function hudText(c, text, x, y, size, color, maxW, align = 'left') {
  fitFont(c, text, size, maxW); c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(text, x, y);
}
// เลื่อนเข้าจากขอบ
function hudIn(c, k, from = -1) { c.globalAlpha *= clamp(k * 2); c.translate((1 - easeOut(k)) * 420 * from, 0); }

// info: { text, value, y (ตำแหน่งบนจอ), k (0..1 การเข้า), age, target (จุดหน้าตัวละครบนจอ), head }
hud('quest', 'กล่องภารกิจ/เป้าหมาย', (c, t, d) => {
  hudIn(c, d.k, -1); hudPlate(c, 40, d.y, 640, 150, HUD_GOLD);
  hudText(c, '◆ ภารกิจ', 74, d.y + 40, 34, HUD_GOLD, 400);
  hudText(c, d.text, 74, d.y + 100, 52, '#fff', 575);
}, { sound: 'chime', needText: true });

hud('stat', 'หลอดค่าสถานะแบบเกม', (c, t, d) => {
  hudIn(c, d.k, -1); hudPlate(c, 40, d.y, 520, 132);
  hudText(c, d.text, 72, d.y + 44, 42, '#fff', d.value == null ? 450 : 320);
  const v = d.value == null ? 70 : d.value, run = easeOut(seg(d.age, 0.15, 1.2)), col = v <= 30 ? HUD_RED : v <= 60 ? HUD_GOLD : '#52e08a';
  if (d.value != null) hudText(c, `${Math.round(v * run)}%`, 530, d.y + 44, 46, col, 140, 'right');
  for (let i = 0; i < 12; i++) { const on = i < Math.round(v / 100 * 12 * run); P(c, poly([[78 + i * 37, d.y + 78], [108 + i * 37, d.y + 78], [100 + i * 37, d.y + 108], [70 + i * 37, d.y + 108]]), on ? col : 'rgba(255,255,255,.13)'); }
}, { needText: true });

hud('warning', 'แถบเตือนภัยกลางบน', (c, t, d) => {
  const sc = 0.7 + 0.3 * back(d.k); c.globalAlpha *= clamp(d.k * 3); c.translate(540, d.y + 70); c.scale(sc, sc);
  const blink = 0.75 + 0.25 * Math.sin(t * 9);
  P(c, box(-462, -62, 940, 146, 16), 'rgba(0,0,0,.34)'); P(c, box(-470, -72, 940, 146, 16), '#b3160e');
  c.save(); c.beginPath(); box(-470, -72, 940, 146, 16)(c); c.clip();
  [-72, 52].forEach((y) => { for (let i = -12; i < 12; i++) { const x = i * 56 + (t * 90) % 56; P(c, poly([[x, y], [x + 28, y], [x + 8, y + 22], [x - 20, y + 22]]), HUD_GOLD); } });
  c.restore();
  c.globalAlpha *= blink; P(c, poly([[-390, 34], [-348, -38], [-306, 34]]), HUD_GOLD); hudText(c, '!', -348, 9, 46, '#3a0c06', 40, 'center');
  hudText(c, d.text || 'อันตราย', 40, 2, 66, '#fff', 620, 'center');
}, { sound: 'alarm' });

hud('target', 'กรอบล็อกเป้าตัวละคร', (c, t, d) => {
  if (!d.target) return;
  const [x, y] = d.target, r = clamp(d.head * 0.78, 90, 330) * (1 + 0.9 * (1 - easeOut(d.k)));
  c.globalAlpha *= clamp(d.k * 2); c.translate(x, y);
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { const q = [[sx * r, sy * r * 0.5], [sx * r, sy * r], [sx * r * 0.5, sy * r]]; line(c, [q[0], q[1]], 'rgba(0,0,0,.4)', 15); line(c, [q[1], q[2]], 'rgba(0,0,0,.4)', 15); line(c, [q[0], q[1]], HUD_RED, 9); line(c, [q[1], q[2]], HUD_RED, 9); });
  c.save(); c.rotate(t * 1.6); c.setLineDash([34, 26]); c.beginPath(); c.arc(0, 0, r * 1.16, 0, TAU); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 4; c.stroke(); c.restore();
  if (d.text && d.k > 0.6) { c.font = FONT(40); const w = c.measureText(d.text).width + 52; const bx_ = clamp(x - w / 2, 20, W - w - 20) - x; hudPlate(c, bx_, r + 26, w, 70, HUD_RED); hudText(c, d.text, bx_ + w / 2, r + 63, 40, '#fff', w - 30, 'center'); }
}, { sound: 'tick' });

hud('profile', 'การ์ดแนะนำตัวละคร', (c, t, d) => {
  hudIn(c, d.k, -1); c.font = FONT(58); const w = clamp(c.measureText(d.text).width + 120, 420, 760);
  P(c, box(49, d.y + 11, w, 128, 6), 'rgba(0,0,0,.34)');
  P(c, poly([[40, d.y], [40 + w, d.y], [w - 6, d.y + 128], [40, d.y + 128]]), HUD_INK);
  P(c, box(40, d.y, 18, 128), HUD_GOLD);
  hudText(c, d.text, 86, d.y + 54, 58, '#fff', w - 130);
  line(c, [[86, d.y + 102], [86 + (w - 160) * easeOut(seg(d.age, 0.2, 0.9)), d.y + 102]], HUD_GOLD, 6, 'butt');
}, { needText: true });

hud('place', 'ป้ายหมุดสถานที่', (c, t, d) => {
  hudIn(c, d.k, 1); c.font = FONT(46); const w = clamp(c.measureText(d.text).width + 150, 300, 720), x = W - 40 - w;
  hudPlate(c, x, d.y, w, 104);
  P(c, (g) => { g.moveTo(x + 56, d.y + 84); g.bezierCurveTo(x + 12, d.y + 36, x + 30, d.y + 16, x + 56, d.y + 16); g.bezierCurveTo(x + 82, d.y + 16, x + 100, d.y + 36, x + 56, d.y + 84); }, HUD_RED);
  P(c, ell(x + 56, d.y + 40, 11, 11), '#fff');
  hudText(c, d.text, x + 108, d.y + 54, 46, '#fff', w - 135);
}, { sound: 'chime', needText: true });

hud('countdown', 'วงนับถอยหลัง/ตัวจับเวลา', (c, t, d) => {
  const x = 930, y = d.y + 92, left = d.value == null ? 1 - clamp(d.age / 4) : (d.value / 100) * (1 - clamp(d.age / 6));
  c.globalAlpha *= clamp(d.k * 2); c.translate(x, y); c.scale(back(d.k), back(d.k));
  P(c, ell(8, 10, 88, 88), 'rgba(0,0,0,.34)'); P(c, ell(0, 0, 88, 88), HUD_INK);
  const ring = (a1, color) => { c.beginPath(); c.arc(0, 0, 70, -Math.PI / 2, a1); c.strokeStyle = color; c.lineWidth = 15; c.stroke(); };
  ring(Math.PI * 1.5, 'rgba(255,255,255,.14)'); ring(-Math.PI / 2 + TAU * left, left < 0.35 ? HUD_RED : HUD_CYAN);
  line(c, [[0, 0], [Math.cos(-Math.PI / 2 + TAU * left) * 46, Math.sin(-Math.PI / 2 + TAU * left) * 46]], '#fff', 8); P(c, ell(0, 0, 10, 10), '#fff');
  if (d.text) hudText(c, d.text, 0, 124, 38, '#fff', 200, 'center');
}, { sound: 'tick' });

hud('notify', 'ข้อความแจ้งเตือนแบบมือถือ', (c, t, d) => {
  c.globalAlpha *= clamp(d.k * 2); c.translate(0, (1 - easeOut(d.k)) * -260);
  P(c, box(79, d.y + 11, 940, 150, 40), 'rgba(0,0,0,.28)'); P(c, box(70, d.y, 940, 150, 40), 'rgba(250,250,252,.95)');
  P(c, box(100, d.y + 31, 88, 88, 24), '#ff8a3c'); P(c, ell(144, d.y + 68, 24, 24), '#fff'); P(c, box(118, d.y + 86, 52, 10, 5), '#fff'); P(c, ell(144, d.y + 104, 9, 9), '#fff');
  hudText(c, 'การแจ้งเตือน', 214, d.y + 46, 30, '#70747f', 500);
  hudText(c, d.text, 214, d.y + 100, 48, '#14161c', 760);
}, { needText: true });

hud('scan', 'เส้นสแกนวิเคราะห์ทั้งจอ', (c, t, d) => {
  c.globalAlpha *= clamp(d.k * 2);
  const y = 200 + ((d.age * 620) % 1250);
  c.fillStyle = vgrad(c, y - 150, y, ['rgba(95,240,255,0)', 'rgba(95,240,255,.28)']); c.fillRect(0, y - 150, W, 150);
  line(c, [[0, y], [W, y]], HUD_CYAN, 5, 'butt');
  [[40, 150, 1, 1], [1040, 150, -1, 1], [40, 1700, 1, -1], [1040, 1700, -1, -1]].forEach(([px, py, sx, sy]) => { line(c, [[px, py], [px, py + sy * 90]], HUD_CYAN, 8); line(c, [[px, py], [px + sx * 90, py]], HUD_CYAN, 8); });
  if (d.text) { c.font = FONT(40); const w = c.measureText(d.text).width + 60; hudPlate(c, 540 - w / 2, d.y, w, 76); hudText(c, d.text, 540, d.y + 40, 40, HUD_CYAN, w - 30, 'center'); }
}, { sound: 'magic' });

hud('rec', 'กรอบกล้องกำลังบันทึก', (c, t, d) => {
  c.globalAlpha *= clamp(d.k * 2);
  [[44, 140, 1, 1], [1036, 140, -1, 1], [44, 1720, 1, -1], [1036, 1720, -1, -1]].forEach(([x, y, sx, sy]) => { line(c, [[x, y], [x + sx * 110, y]], '#fff', 9); line(c, [[x, y], [x, y + sy * 110]], '#fff', 9); });
  if (d.age % 1 < 0.65) P(c, ell(96, 196, 17, 17), HUD_RED);
  hudText(c, 'REC', 128, 199, 42, '#fff', 120);
  const s = Math.floor(d.age); hudText(c, `00:${String(s).padStart(2, '0')}`, 984, 199, 42, '#fff', 200, 'right');
}, { sound: 'tick' });

// ตำแหน่งแนวตั้งของ HUD: เลือก "ช่องว่างที่ไม่ชน" จากรายการช่อง แทนการฟิกซ์แถวเดียว
// หลบ: แผงข้อมูล/หัวเรื่อง (ล้อตามขนาดแผงจริง), ใบหน้าตัวละคร, และคำบรรยาย (CAP_Y ± 70)
const HUD_H = 170; // ความสูงโดยประมาณของ HUD หนึ่งชิ้น (แผ่น + เงา)
function panelBottom(sh) {
  let b = 0;
  if (sh.card) { const d = sh.card, rows = (d.lines || []).reduce((a, l) => a + ([].concat(l)[0].length > 18 ? 2 : 1), 0); b = Math.max(b, 190 + Math.min(560, (d.title ? 150 : 60) + rows * 87 + 40)); }
  if (sh.bars) b = Math.max(b, 190 + (sh.bars.title ? 150 : 60) + (sh.bars.items || []).length * 118 + 30);
  if (sh.timeline) { const k = (sh.timeline.points || []).length, gap = Math.min(150, 480 / Math.max(1, k - 1)); b = Math.max(b, 190 + (k - 1) * gap + 150); }
  if (sh.number) b = Math.max(b, 720);
  if (sh.versus) b = Math.max(b, 470);
  if (sh.title) b = Math.max(b, 270 + 138 * ([].concat(sh.title).length) + 70);
  if (sh.big) b = Math.max(b, (sh.label || sh.title ? 620 : 440) + 90 + ([].concat(sh.big).length - 1) * 140);
  if (sh.label) b = Math.max(b, 390);
  if (sh.date) b = Math.max(b, (sh.label ? 470 : 320) + 60);
  if (sh.stamp) b = Math.max(b, 800);
  return b;
}
function drawHuds(c, sh, t, mat, toScreen_) {
  const list = [].concat(sh.hud || []).slice(0, 2);
  const used = panelBottom(sh);
  const capTop = (typeof CAP_Y === 'number' ? CAP_Y : 1435) - 70;
  const f = sh.focus && sh.focus.pos, target = f ? toScreen_(mat, f.face) : null;
  const faceBand = target ? [target[1] - f.head * mat.z / 2 - 20, target[1] + f.head * mat.z / 2 + 20] : null;
  const taken = []; // ช่วง y ที่ HUD ก่อนหน้าในช็อตนี้ใช้ไปแล้ว
  const free = (y) => y >= 130 && y + HUD_H <= capTop && y >= (used ? used + 20 : 130) && !(faceBand && y < faceBand[1] && y + HUD_H > faceBand[0]) && taken.every(([a, b]) => y + HUD_H <= a || y >= b);
  list.forEach((h, i) => {
    const def = HUDS[h.type]; if (!def) return;
    const start = sh.start + 0.2 + i * 0.35, age = t - start; if (age < 0) return;
    const framing = ['target', 'rec', 'scan'].includes(h.type); // กรอบ/เส้นสแกนไม่กินพื้นที่ จึงไม่ต้องหาช่อง
    let y;
    if (framing) y = used ? 1165 : (h.type === 'scan' ? 190 : 170);
    else {
      // ช่องที่ลอง: ชั้นล่างเหนือคำบรรยาย (ถ้าโซนบนถูกใช้) หรือแถวบน (ถ้าโซนบนว่าง) แล้วค่อยหาช่องสำรอง
      const cands = used ? [1165, used + 30, 1000, 1280] : [170, 350, 1165, 1000, 1280];
      y = cands.find(free) ?? cands.find((q) => q + HUD_H <= capTop && q >= 130) ?? 1165;
      taken.push([y, y + HUD_H]);
    }
    c.save(); def.draw(c, t, { text: h.text || '', value: h.value, y, age, k: clamp(age / 0.4), target, head: f ? f.head * mat.z : 0 }); c.restore();
  });
}

// ---------- เครื่องมือกำกับภาพ (ดัดแปลงแนวคิดจาก huashu-art-motion, MIT) ----------
// ตัวอักษรเด้งทีละคำ
hud('kinetic', 'ตัวอักษรเคลื่อนไหวทีละคำ', (c, t, d) => {
  const words = [...new Intl.Segmenter('th', { granularity: 'word' }).segment(d.text)].map((s) => s.segment).filter((w) => w.trim());
  c.font = FONT(92);
  const full = words.reduce((a, w) => a + c.measureText(w).width, 0), sc = Math.min(1, 960 / full);
  let x = 540 - (full * sc) / 2;
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  words.forEach((w, i) => {
    const k = clamp((d.age - i * 0.14) / 0.17), width = c.measureText(w).width * sc;
    if (k > 0) {
      const z = sc * (1 + 0.55 * (1 - easeOut(k)));
      c.save(); c.translate(x + width / 2, d.y + 80); c.scale(z, z);
      c.lineWidth = 16; c.strokeStyle = HUD_INK; c.strokeText(w, -width / sc / 2, 0);
      c.fillStyle = i === words.length - 1 ? HUD_GOLD : '#fff'; c.fillText(w, -width / sc / 2, 0); c.restore();
    }
    x += width;
  });
}, { sound: 'thud', needText: true });

// ตัวเลขใหญ่วิ่งขึ้น (ใช้ตัวเลขจากบทเท่านั้น)
hud('counter', 'ตัวเลขใหญ่วิ่งขึ้น', (c, t, d) => {
  if (d.value == null) return;
  hudIn(c, d.k, -1); hudPlate(c, 190, d.y, 700, 220, HUD_GOLD);
  const run = easeOut(seg(d.age, 0.1, 1.1)), digits = (String(d.value).split('.')[1] || '').length;
  const n = (d.value * run).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  hudText(c, n, 540, d.y + (d.text ? 90 : 112), 120, HUD_GOLD, 640, 'center');
  if (d.text) hudText(c, d.text, 540, d.y + 180, 40, '#fff', 640, 'center');
}, { sound: 'tick' });

// วงปากกาแดงล้อมจุดสำคัญ
hud('circle', 'วงปากกาเน้นจุดสำคัญ', (c, t, d) => {
  const [x, y] = d.target || [540, 900], r = clamp(d.head * 0.85, 130, 330), p = easeOut(seg(d.age, 0.05, 0.7));
  c.lineCap = 'round'; c.strokeStyle = HUD_RED; c.lineWidth = 14;
  c.beginPath();
  for (let i = 0; i <= 80 * p; i++) {
    const a = -2.2 + (i / 80) * TAU * 1.08, q = r * (1 + 0.05 * Math.sin(i / 9) + i / 1600);
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q * 0.9);
  }
  c.stroke();
}, { sound: 'chalk' });

// ป้ายกระดาษแปะเทป
hud('tape', 'ป้ายกระดาษแปะเทป', (c, t, d) => {
  c.font = FONT(56); const w = clamp(c.measureText(d.text).width + 100, 260, 900), sc = 1 + 0.4 * (1 - easeOut(d.k));
  c.globalAlpha *= clamp(d.k * 3); c.translate(540, d.y + 70); c.rotate(-0.035); c.scale(sc, sc);
  P(c, box(-w / 2 + 10, -52, w, 124, 4), 'rgba(0,0,0,.3)'); P(c, box(-w / 2, -62, w, 124, 4), '#fff1cc');
  P(c, box(-70, -86, 140, 44, 2), 'rgba(255,210,60,.75)');
  hudText(c, d.text, 0, 6, 56, '#161a28', w - 60, 'center');
}, { sound: 'pop', needText: true });

// ---------- ทรานซิชัน ----------
// draw(c, prev, next, k) : c ว่างอยู่  prev/next คือภาพเต็มจอของสองช็อต  k = 0..1
const TRANS = {};
function trans(id, th, dur, draw, sound = 'whoosh') { TRANS[id] = { id, th, dur, draw, sound }; }
const dip = (color) => (c, a, b, k) => { c.drawImage(k < 0.5 ? a : b, 0, 0); c.globalAlpha = k < 0.42 ? ease(k / 0.42) : k > 0.58 ? ease((1 - k) / 0.42) : 1; c.fillStyle = color; c.fillRect(0, 0, W, H); c.globalAlpha = 1; };
trans('fade', 'ละลายภาพ', 0.35, (c, a, b, k) => { c.drawImage(a, 0, 0); c.globalAlpha = ease(k); c.drawImage(b, 0, 0); c.globalAlpha = 1; }, null);
trans('black', 'จอดำมืดแล้วเปิดฉากใหม่', 0.9, dip('#000'), 'boom');
trans('white', 'จอขาววาบ', 0.5, dip('#fffdf4'), 'shine');
trans('iris', 'วงกลมหุบแล้วเปิด', 0.8, (c, a, b, k) => {
  c.drawImage(k < 0.5 ? a : b, 0, 0);
  const r = 1150 * ease(Math.abs(k - 0.5) * 2);
  c.beginPath(); c.rect(0, 0, W, H); c.arc(540, 900, Math.max(0.1, r), 0, TAU, true); c.fillStyle = '#05040a'; c.fill('evenodd');
});
trans('wipe', 'กระดาษกวาดจอ', 0.6, (c, a, b, k) => {
  const x = -300 + ease(k) * (W + 600);
  c.drawImage(a, 0, 0);
  c.save(); c.beginPath(); poly([[-400, -10], [x + 120, -10], [x - 120, H + 10], [-400, H + 10]])(c); c.clip(); c.drawImage(b, 0, 0); c.restore();
  line(c, [[x + 138, -20], [x - 102, H + 20]], 'rgba(0,0,0,.35)', 40, 'butt'); line(c, [[x + 120, -20], [x - 120, H + 20]], '#fff1cc', 22, 'butt');
});
trans('slide', 'ดันฉากซ้อนชั้นแบบมีมิติ', 0.55, (c, a, b, k) => {
  const e = ease(k);
  c.drawImage(a, -W * 0.3 * e, 0); c.globalAlpha = 0.55 * e; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  const x = W * (1 - e);
  c.fillStyle = lgrad(c, x - 70, 0, x, 0, ['rgba(0,0,0,0)', 'rgba(0,0,0,.5)']); c.fillRect(x - 70, 0, 70, H);
  c.drawImage(b, x, 0);
});
trans('zoom', 'พุ่งทะลุเข้าฉากใหม่', 0.5, (c, a, b, k) => {
  const e = ease(k), za = 1 + e * 0.9, zb = 0.8 + e * 0.2;
  c.drawImage(b, 540 - 540 * zb, 960 - 960 * zb, W * zb, H * zb);
  c.globalAlpha = 1 - e; c.drawImage(a, 540 - 540 * za, 960 - 960 * za, W * za, H * za); c.globalAlpha = 1;
});
trans('glitch', 'ภาพกระตุกแบบดิจิทัล', 0.45, (c, a, b, k) => {
  const src = k < 0.5 ? a : b, power = 1 - Math.abs(k - 0.5) * 2, R = rng(11 + Math.floor(k * 12));
  c.drawImage(src, 0, 0);
  for (let i = 0; i < 18; i++) { const y = R() * H, h = 20 + R() * 130, dx = (R() - 0.5) * 260 * power; c.drawImage(src, 0, y, W, h, dx, y, W, h); if (i % 3 === 0) { c.globalAlpha = 0.35 * power; c.fillStyle = i % 2 ? '#00f0ff' : '#ff0060'; c.fillRect(0, y, W, h * 0.35); c.globalAlpha = 1; } }
}, 'laser');
trans('blinds', 'ม่านแถบพับเปิด', 0.6, (c, a, b, k) => {
  c.drawImage(a, 0, 0);
  for (let i = 0; i < 8; i++) { const h = H / 8, p = ease(clamp(k * 1.5 - i * 0.07)); if (p > 0) { c.drawImage(b, 0, i * h, W, h * p, 0, i * h, W, h * p); c.fillStyle = `rgba(0,0,0,${0.45 * (1 - p)})`; c.fillRect(0, i * h + h * p - 10, W, 10); } }
});
