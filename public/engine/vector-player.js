'use strict';
// ตัวเล่นภาพเวกเตอร์ v5: วาดจากเวลาอย่างเดียว (ไม่มีสถานะ) พรีวิวและส่งออกจึงได้เฟรมเดียวกัน
//  - โซนปลอดภัย: ป้ายหัวข้ออยู่บน, คำบรรยาย (player.js) อยู่ล่าง, ตัวละครยืนเหนือโซนคำบรรยาย ไม่โดนบัง
//  - กล้อง in/out/close ซูมเข้าหาตัวละคร (ไม่ใช่กลางภาพ) และไม่ซูมจนตัวละครหลุดขอบ
//  - เงาใต้เท้า, โยกตัวเบาๆ, ป้ายหัวข้อย่อ/ตัดบรรทัดอัตโนมัติ, ทรานซิชัน fade/wipe/dip
const ZONE = { label: 170, feet: 0.72, maxActorH: 0.44 }; // สัดส่วนของความสูงเฟรม
const CAMERA = {
  // [ซูมเริ่ม, ซูมจบ, เลื่อนX, เลื่อนY, ซูมเข้าหาตัวละคร?]
  still: [1, 1, 0, 0, 0], in: [1, 1.18, 0, 0, 1], out: [1.18, 1, 0, 0, 1], close: [1.3, 1.42, 0, 0, 1],
  left: [1.18, 1.18, 1, 0, 0], right: [1.18, 1.18, -1, 0, 0], up: [1.18, 1.18, 0, 1, 0], down: [1.18, 1.18, 0, -1, 0],
  shake: [1.08, 1.08, 0, 0, 0], tilt: [1.16, 1.2, 0, 0, 0],
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;

// ตัดป้ายเป็น 1-2 บรรทัดให้พอดีความกว้าง (ลดขนาดตัวอักษรก่อน แล้วค่อยตัดบรรทัด)
function fitLabel(c, text, maxW) {
  let size = 54;
  for (; size >= 40; size -= 2) { c.font = `800 ${size}px Kanit, Prompt, sans-serif`; if (c.measureText(text).width <= maxW) return { size, lines: [text] }; }
  const words = seg ? Array.from(seg.segment(text), (x) => x.segment) : text.split(/(\s+)/);
  let a = '', best = 1e9, out = [text];
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join('').trim(), l2 = words.slice(i).join('').trim();
    const d = Math.abs(c.measureText(l1).width - c.measureText(l2).width);
    if (l1 && l2 && d < best) { best = d; out = [l1, l2]; }
  }
  for (size = 48; size >= 34; size -= 2) { c.font = `800 ${size}px Kanit, Prompt, sans-serif`; if (out.every((l) => c.measureText(l).width <= maxW)) break; }
  return { size, lines: out };
}

// การ์ดครีม: เด้งลงจากบน จางออกท้ายช็อต, end_card เต็มจอและค้างจนจบ
function drawCard(c, card, age, alpha, W, H) {
  const end = card.type === 'end_card', big = card.type === 'bignumber';
  const items = card.items || [], u = clamp(age / 0.35, 0, 1), e = 1 - (1 - u) ** 3;
  const boxH = 70 + (big ? 140 : 80) + items.length * 58;
  const y = end ? H * 0.3 : ZONE.label - (1 - e) * 60;
  c.globalAlpha = end ? u : alpha;
  c.fillStyle = '#f4ead8';
  if (end) c.fillRect(0, 0, W, H); else c.fillRect(70, y, W - 140, boxH);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2a1c14';
  c.font = `800 ${big ? 120 : end ? 76 : 52}px Kanit, Prompt, sans-serif`;
  c.fillText(card.title, W / 2, y + (big ? 105 : 75), W - 200);
  c.font = '600 40px Prompt, sans-serif';
  items.forEach((t, i) => {
    c.globalAlpha = (end ? u : alpha) * clamp((age - 0.3 - i * 0.25) / 0.2, 0, 1);
    c.fillText(t, W / 2, y + (big ? 220 : 165) + i * 58, W - 220);
  });
}

window.VectorPlayer = {
  async load(art) {
    const out = {};
    await Promise.all(Object.entries(art).map(([id, svg]) => new Promise((done) => {
      const img = new Image();
      // ต้องตรงกับ isPropArt/isBlankHud ใน shared/vector-direct.ts (โปรเจกต์เก่าไม่ผ่านด่านกำกับ จึงตรวจที่นี่ด้วย)
      const shapes = svg.replace(/<defs>[\s\S]*?<\/defs>/g, '').match(/<(path|circle|ellipse|rect|polygon|polyline|line)\b/g) || [];
      img.isProp = id[0] === 'p' || !/<(path|circle|ellipse)\b/.test(svg);
      img.isBlank = shapes.length === 1 && shapes[0] === '<rect';
      img.isParticles = shapes.length > 0 && shapes.every((t) => t === '<circle') && !/fill="none"/.test(svg);
      img.onload = () => { out[id] = img; done(); };
      img.onerror = done;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    })));
    return out;
  },

  // จัดตำแหน่ง/ขนาดตัวละครของช็อต (คืนรายการ {img,x,w,h}) ไม่ให้ล้นขอบแม้ตอนซูมสุด
  layout(images, shot, W, H, zMax) {
    const ids = shot.actors.filter((id) => images[id] && !images[id].isProp);
    const n = ids.length;
    if (!n) return [];
    const maxH = H * ZONE.maxActorH;
    const vis = W * 0.94 / zMax; // ความกว้างที่ยังเห็นได้ตอนซูมสุด
    const list = ids.map((id, i) => {
      const img = images[id];
      let w = W * Math.min(0.42, 0.9 / n), h = w * img.height / img.width;
      if (h > maxH) { h = maxH; w = h * img.width / img.height; }
      const fx = Array.isArray(shot.at) && shot.at.length === n && Number.isFinite(shot.at[i]) ? shot.at[i] : (i + 0.5) / n;
      return { img, w, h, x: fx * W };
    });
    // รวมให้อยู่ในหน้าต่างที่เห็นได้: ถ้ากว้างเกินให้หดตัวละครลง ถ้าเลยขอบให้เลื่อนกลับ
    const span = () => Math.max(...list.map((a) => a.x + a.w / 2)) - Math.min(...list.map((a) => a.x - a.w / 2));
    if (span() > vis) {
      const k = vis / span();
      list.forEach((a) => { a.w *= k; a.h *= k; a.x = W / 2 + (a.x - W / 2) * k; });
    }
    const lo = Math.min(...list.map((a) => a.x - a.w / 2)), hi = Math.max(...list.map((a) => a.x + a.w / 2));
    const shift = lo < W / 2 - vis / 2 ? W / 2 - vis / 2 - lo : hi > W / 2 + vis / 2 ? W / 2 + vis / 2 - hi : 0;
    list.forEach((a) => { a.x += shift; });
    return list;
  },

  // ของประกอบ: มีตัวละคร = ถือระดับอก ข้างตัวละครคนแรก / ไม่มีตัวละคร = ภาพแทรกใหญ่กลางจอ (ไม่ยืนบนพื้นเหมือนคน)
  props(images, shot, cast, W, H) {
    const feet = H * ZONE.feet;
    return shot.actors.filter((id) => images[id] && images[id].isProp).map((id, i) => {
      const img = images[id];
      const host = cast[i % (cast.length || 1)];
      const w = host ? host.w * 0.55 : W * 0.55, h = w * img.height / img.width;
      if (!host) return { img, w, h, x: W / 2 + i * w * 0.3, y: H * 0.42 };
      const side = host.x > W / 2 ? -1 : 1;
      return { img, w, h, x: host.x + side * host.w * 0.42, y: feet - host.h * 0.34 };
    });
  },

  // age = วินาทีตั้งแต่เริ่มช็อต, dur = ความยาวช็อต, opt.alpha = ความโปร่งทั้งช็อต, opt.clear=false วางทับภาพเดิม
  draw(c, images, shot, age, dur, W = 1080, H = 1920, opt = {}) {
    const base = opt.alpha == null ? 1 : opt.alpha;
    const k = clamp(age / dur, 0, 1);
    const cam = CAMERA[shot.cam] || [1, 1.1, 0, 0, 0];
    let [z0, z1, px, py, toward] = cam;
    const e = k * k * (3 - 2 * k); // easeInOut
    const feet = H * ZONE.feet;
    // ระยะภาพ: คูณกับซูมของกล้อง จำกัดรวมไม่เกิน 1.65 เท่า
    const sz = { mid: 1.2, close: 1.45 }[shot.size] || 1;
    z0 = Math.min(1.65, z0 * sz); z1 = Math.min(1.65, z1 * sz);
    if (sz > 1) toward = 1;
    const cast = this.layout(images, shot, W, H, Math.max(z0, z1));
    // ซูมเข้าหาตัวละคร: จุดหมุนอยู่กลางกลุ่มตัวละครที่ระดับใบหน้า (ไม่เปิดขอบพื้นหลังเพราะหมุนจากจุดในเฟรมเสมอ)
    let pivX = W / 2, pivY = H / 2;
    if (toward && cast.length) {
      pivX = cast.reduce((s, a) => s + a.x, 0) / cast.length;
      pivY = clamp(feet - Math.max(...cast.map((a) => a.h)) * 0.72, H * 0.3, H * 0.6);
    } else if (sz > 1 && !shot.actors.length) {
      [pivX, pivY] = shot.size === 'close' ? [W * 0.68, H * 0.32] : [W * 0.34, H * 0.55];
    }
    const z = z0 + (z1 - z0) * e;
    if (opt.clear !== false) c.clearRect(0, 0, W, H);
    c.save();
    c.globalAlpha = base;
    c.translate(px * (e - 0.5) * W * 0.07, py * (e - 0.5) * H * 0.05);
    if (shot.cam === 'shake') c.translate(Math.sin(age * 45) * 12, Math.cos(age * 38) * 9);
    c.translate(pivX, pivY);
    if (shot.cam === 'tilt') c.rotate((k - 0.5) * 0.06);
    c.scale(z, z); c.translate(-pivX, -pivY);
    if (images[shot.bg]) c.drawImage(images[shot.bg], 0, 0, W, H);
    // ตัวละคร: เลื่อนช้ากว่าพื้นหลังเล็กน้อยตอนแพน (ให้เกิดมิติ) + เงาใต้เท้า + โยก + หายใจ
    const par = -px * (e - 0.5) * W * 0.02;
    cast.forEach((a, i) => {
      // ตัวละครที่อยู่ต่อจากช็อตก่อนในฉากเดิม ไม่เด้งเข้าใหม่
      const u = opt.stay && opt.stay.includes(shot.actors.filter((id) => images[id] && !images[id].isProp)[i]) ? 1 : clamp((age - i * 0.1) / 0.45, 0, 1);
      const back = 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2; // easeOutBack
      const breath = 1 + Math.sin(age * 2 + i * 1.7) * 0.012;
      const sway = Math.sin(age * 1.3 + i * 2.1) * 0.006;
      c.save();
      c.globalAlpha = base * Math.min(1, u * 2);
      c.fillStyle = 'rgba(0,0,0,.26)';
      c.beginPath(); c.ellipse(a.x + par, feet + 8, a.w * 0.3 * (0.7 + 0.3 * u), a.h * 0.028, 0, 0, Math.PI * 2); c.fill();
      c.translate(a.x + par, feet); c.rotate(sway); c.translate(-a.x - par, -feet);
      c.drawImage(a.img, a.x - a.w / 2 + par, feet - a.h * breath + (1 - back) * 120, a.w, a.h * breath);
      c.restore();
    });
    this.props(images, shot, cast, W, H).forEach((a, i) => {
      c.save();
      c.globalAlpha = base * clamp(age / 0.3, 0, 1);
      c.translate(a.x + par, a.y + Math.sin(age * 1.6 + i) * 6); c.rotate(Math.sin(age * 0.9 + i) * 0.025);
      c.drawImage(a.img, -a.w / 2, -a.h / 2, a.w, a.h);
      c.restore();
    });
    c.restore();
    // เอฟเฟกต์: เฉพาะอนุภาค (วงกลมทึบ) ไหลลง นอกนั้นอยู่นิ่งแล้วหายใจด้วยความโปร่ง
    c.save(); c.globalAlpha = base;
    const fx = images[shot.fx];
    if (fx && fx.isParticles) { const y = (age * 160) % H; c.drawImage(fx, 0, y, W, H); c.drawImage(fx, 0, y - H, W, H); }
    else if (fx) { c.globalAlpha = base * (0.8 + 0.2 * Math.sin(age * 1.8)); c.drawImage(fx, 0, 0, W, H); }
    // HUD + ป้ายหัวข้อ: เด้งเข้าตอนต้นช็อต จางออกท้ายช็อต
    const pop = Math.min(1, age / 0.25), tail = clamp((dur - age) / 0.25, 0, 1);
    c.globalAlpha = base * pop * tail;
    if (!shot.card && images[shot.hud] && !images[shot.hud].isBlank) c.drawImage(images[shot.hud], 0, (1 - pop) * -60, W, H);
    if (shot.card) drawCard(c, shot.card, age, base * pop * tail, W, H);
    else if (shot.label) {
      const f = fitLabel(c, shot.label, W - 160), lh = f.size * 1.25, boxH = lh * f.lines.length + 36;
      const w = Math.max(...f.lines.map((l) => c.measureText(l).width)) + 64, y0 = ZONE.label - (1 - pop) * 40;
      c.fillStyle = 'rgba(10,16,32,.78)'; c.fillRect((W - w) / 2, y0, w, boxH);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      f.lines.forEach((l, i) => c.fillText(l, W / 2, y0 + 18 + lh * (i + 0.5)));
    }
    c.restore();
  },
};
