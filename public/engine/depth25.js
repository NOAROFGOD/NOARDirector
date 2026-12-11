'use strict';
// ระบบ 2.5D: ความหนาของชิ้นตัดกระดาษ แสงด้านข้าง เงาทอดบนพื้น พารัลแลกซ์ และฉากหลังนุ่มตอนใกล้
// ปิดได้ด้วย story.flat = true
const D25 = (() => {
  let lit, side;
  const buf = (cv, w, h) => { if (!cv) cv = canvas(w, h); if (cv.width < w) cv.width = w; if (cv.height < h) cv.height = h; return cv; };

  // กล้องแกว่งช้าๆ ให้แต่ละชั้นเลื่อนไม่เท่ากัน
  const sway = (t) => Math.sin(t * 0.7) * 13 + Math.sin(t * 0.31 + 1.7) * 7;
  const factor = (y) => clamp((y - 1150) / 620, -0.25, 1.4);

  // วาดโมเดลหนึ่งชิ้นแบบมีมิติ  paint(g) = ฟังก์ชันวาดเดิม  area = กรอบบนพิกัดโลก  footY = ระดับพื้น (null = ลอย)
  function item(c, paint, area, footY, alpha) {
    const m = c.getTransform();
    const x0 = Math.floor(clamp(m.a * area[0] + m.e, -200, W + 200)), x1 = Math.ceil(clamp(m.a * area[2] + m.e, -200, W + 200));
    const y0 = Math.floor(clamp(m.d * area[1] + m.f, -200, H + 200)), y1 = Math.ceil(clamp(m.d * area[3] + m.f, -200, H + 200));
    const w = x1 - x0, h = y1 - y0;
    if (w < 4 || h < 4) return paint(c);
    lit = buf(lit, w, h); side = buf(side, w, h);
    const l = lit.getContext('2d'), s = side.getContext('2d');
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.clearRect(0, 0, lit.width, lit.height);
    l.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0); l.under25 = { c, x: x0, y: y0, alpha: c.globalAlpha }; paint(l); l.under25 = null;
    // เนื้อด้านข้าง (ความหนา) และต้นแบบของเงา
    s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, side.width, side.height);
    s.drawImage(lit, 0, 0, w, h, 0, 0, w, h);
    // ยกกำลังค่าโปร่งใส: แสงเรืองจางๆ (คบไฟ/โคม) ไม่ถูกนับเป็นเนื้อวัตถุ จึงไม่เกิดเงาดำรอบแสง
    s.globalCompositeOperation = 'destination-in'; s.drawImage(lit, 0, 0, w, h, 0, 0, w, h); s.drawImage(lit, 0, 0, w, h, 0, 0, w, h);
    s.globalCompositeOperation = 'source-in'; s.fillStyle = '#1c0f14'; s.fillRect(0, 0, w, h);
    // แสงจากขวาบน เงาด้านซ้าย
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-atop';
    const bx0 = w * 0.18, bx1 = w * 0.82;
    l.fillStyle = lgrad(l, bx0, 0, bx1, 0, [[0, 'rgba(24,12,44,.30)'], [0.45, 'rgba(24,12,44,0)'], [0.7, 'rgba(255,236,196,0)'], [1, 'rgba(255,236,196,.24)']]);
    l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = 'source-over';
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    if (footY !== null) {
      // เงาทอดเฉียงบนพื้น: พลิกเงารูปทรงลงรอบเส้นพื้น
      const fy = m.d * footY + m.f - y0;
      c.save(); c.globalAlpha *= 0.22 * alpha; c.translate(x0, y0 + fy); c.transform(1, 0, 0.55, 0.24, 0, 0); c.drawImage(side, 0, 0, w, h, 0, -fy, w, h); c.restore();
    }
    const depth = Math.max(3, 7 * m.a);
    c.save(); c.globalAlpha *= 0.5 * alpha; c.drawImage(side, 0, 0, w, h, x0 - depth, y0 + depth * 0.5, w, h); c.restore();
    c.drawImage(lit, 0, 0, w, h, x0, y0, w, h);
    c.restore();
  }

  // ฉากหลังวาดครึ่งความละเอียดแล้วขยาย = ชัดตื้นแบบไม่ต้องเบลอทุกเฟรม
  let half;
  function soft(c, paint) {
    half = half || canvas(W / 2, H / 2);
    const g = half.getContext('2d'), m = c.getTransform();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, half.width, half.height);
    g.setTransform(m.a / 2, m.b / 2, m.c / 2, m.d / 2, m.e / 2, m.f / 2); paint(g);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(half, 0, 0, W, H); c.restore();
  }
  return { sway, factor, item, soft };
})();
