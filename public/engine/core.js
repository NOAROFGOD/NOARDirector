'use strict';
// ทะเบียนโมเดล ฉาก เอฟเฟกต์ และเครื่องมือกลางของชุดสกิล
const MODELS = {}, BGS = {}, FX = {};
const FONT = (size, w = 800) => `${w} ${size}px Prompt, Kanit`;
const GOLDS = ['#fff4b0', '#f2b822', '#a86a08'];

// draw(c, t, o) วาดโมเดลที่จุดกำเนิดตามขนาดธรรมชาติ  ระบบจัดวางและย่อขยายจากกรอบภาพที่วัดได้
// o: rel = ความสูงเทียบผู้ใหญ่หนึ่งคน · anchor 'feet' (ยืนบนพื้น) หรือ 'center' (ลอย) · slot ตำแหน่งปกติ · box กรอบที่กำหนดเอง
function model(id, cat, th, draw, o = {}) {
  if (MODELS[id]) throw new Error('โมเดลซ้ำ: ' + id);
  MODELS[id] = { id, cat, th, draw, rel: 1, anchor: 'feet', slot: null, ...o };
}
// ฉากหลัง draw(c, t) วาดเต็มจอ เผื่อขอบ x -420..1500 และ y -700..2300
function bg(id, cat, th, draw, o = {}) {
  if (BGS[id]) throw new Error('ฉากซ้ำ: ' + id);
  BGS[id] = { id, cat, th, draw, fg: null, light: 0, music: null, ...o };
}
function fx(id, th, draw, o = {}) { FX[id] = { id, th, draw, ...o }; }

const BOXES = new Map();
// วัดกรอบภาพจริงของโมเดล (นับเฉพาะส่วนทึบ ไม่นับเงาจาง)
function boxOf(m, o = {}) {
  if (m.box) return m.box;
  const key = [m.id, o.variant || '', o.pose || '', o.text || ''].join('|');
  if (!BOXES.has(key)) {
    const S = 0.36, w = 1100, h = 1100, ox = w / 2, oy = h * 0.66;
    const k = canvas(w, h), g = k.getContext('2d', { willReadFrequently: true });
    g.translate(ox, oy); g.scale(S, S); m.draw(g, 1, { ...o, age: 9, measure: true });
    const d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 140) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) throw new Error('โมเดลวาดไม่ออก: ' + m.id);
    BOXES.set(key, [(x0 - ox) / S, (y0 - oy) / S, (x1 + 2 - ox) / S, (y1 + 2 - oy) / S]);
  }
  return BOXES.get(key);
}

// คำที่ใกล้เคียงที่สุด ใช้บอกว่าน่าจะพิมพ์ผิด
function nearest(word, list) {
  const dist = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  };
  const w = String(word);
  return [...list].map((x) => [dist(w, x) - (x.includes(w) || w.includes(x) ? 3 : 0), x]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]);
}

// ---------- ตัวหนังสือ ----------
// ตัดบรรทัดภาษาไทยตามคำ
const SEGMENTER = new Intl.Segmenter('th', { granularity: 'word' });
function wrapText(c, text, maxW) {
  const out = [];
  String(text).split('\n').forEach((para) => {
    let line_ = '';
    for (const { segment } of SEGMENTER.segment(para)) {
      if (line_ && c.measureText(line_ + segment).width > maxW) { out.push(line_.trim()); line_ = segment.trimStart(); }
      else line_ += segment;
    }
    if (line_.trim()) out.push(line_.trim());
  });
  return out;
}
// ย่อขนาดฟอนต์จนข้อความกว้างไม่เกิน maxW
function fitFont(c, text, size, maxW, w = 800) {
  c.font = FONT(size, w); const m = c.measureText(text).width;
  if (m > maxW) { size = Math.floor(size * maxW / m); c.font = FONT(size, w); }
  return size;
}
function outlined(c, text, x, y, fill = '#fff', stroke = '#2a140c', lw = 12) {
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(20,8,4,.45)'; c.lineWidth = lw + 5; c.strokeText(text, x + 3, y + 7);
  c.strokeStyle = stroke; c.lineWidth = lw; c.strokeText(text, x, y); c.fillStyle = fill; c.fillText(text, x, y);
}
