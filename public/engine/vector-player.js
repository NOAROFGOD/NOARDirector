'use strict';
// ตัวเล่นภาพเวกเตอร์ v5: วาดจากเวลาอย่างเดียว (ไม่มีสถานะ) พรีวิวและส่งออกจึงได้เฟรมเดียวกัน
//  - โซนปลอดภัย: ป้ายหัวข้ออยู่บน, คำบรรยาย (player.js) อยู่ล่าง, ตัวละครยืนเหนือโซนคำบรรยาย ไม่โดนบัง
//  - กล้อง in/out/close ซูมเข้าหาตัวละคร (ไม่ใช่กลางภาพ) และไม่ซูมจนตัวละครหลุดขอบ
//  - เงาใต้เท้า, โยกตัวเบาๆ, ป้ายหัวข้อย่อ/ตัดบรรทัดอัตโนมัติ, ทรานซิชัน fade/wipe/dip
const ZONE = { label: 170, feet: 0.68, maxActorH: 0.44 }; // feet 0.68 = เท้าอยู่เหนือแถบคำบรรยาย (เริ่มราว 0.70) ตัวละครไม่ถูกตัวหนังสือทับ // สัดส่วนของความสูงเฟรม
const CAMERA = {
  // [ซูมเริ่ม, ซูมจบ, เลื่อนX, เลื่อนY, ซูมเข้าหาตัวละคร?]
  still: [1, 1.035, 0, 0, 0], in: [1, 1.18, 0, 0, 1], out: [1.18, 1, 0, 0, 1], close: [1.3, 1.42, 0, 0, 1],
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

// HUD การ์ดครีม: แถบสีซ้าย เด้งเข้า จางออก วาดจากเวลาอย่างเดียว
const INK = '#2a1c14', CREAM = '#f6eedc', RED = '#d6392f', GOLD = '#e0a526', GREEN = '#2e9d5b', BLUE = '#3f7fbf';
function box(c, x, y, w, h, r, fill) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fillStyle = fill; c.fill(); }
function txt(c, t, x, y, size, color, max, align = 'left', weight = 700) { c.font = `${weight} ${size}px Kanit, Prompt, sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(t, x, y, max); }
function drawCard(c, card, age, alpha, W, H) {
  const { type, title } = card, items = card.items || [];
  const u = clamp(age / 0.35, 0, 1), back = 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2;
  const step = (i) => clamp((age - 0.3 - i * 0.25) / 0.2, 0, 1);
  c.save();
  c.globalAlpha = alpha * u;
  if (type === 'end_card') {
    c.globalAlpha = u; c.fillStyle = '#0d1020'; c.fillRect(0, 0, W, H);
    txt(c, title, W / 2, H * 0.36, 96, '#fff', W - 120, 'center', 800);
    c.fillStyle = RED; c.fillRect(W / 2 - 180 * u, H * 0.36 + 90, 360 * u, 8);
    items.forEach((t, i) => { c.globalAlpha = step(i); txt(c, t, W / 2, H * 0.36 + 170 + i * 66, 46, '#cfd3e6', W - 160, 'center', 500); });
  } else if (type === 'stamp') {
    const k = 1 + (1 - u) * 1.2;
    c.translate(W * 0.7, 420); c.rotate(-0.17); c.scale(k, k);
    c.strokeStyle = RED; c.lineWidth = 12; c.strokeRect(-240, -85, 480, 170);
    txt(c, title, 0, 0, 84, RED, 430, 'center', 800);
  } else if (type === 'bubble') {
    c.font = '700 52px Kanit, Prompt, sans-serif';
    const w = Math.min(W - 160, c.measureText(title).width + 90);
    c.translate(W / 2, 430); c.scale(back, back);
    box(c, -w / 2, -65, w, 130, 62, '#fff');
    c.beginPath(); c.moveTo(-20, 60); c.lineTo(10, 118); c.lineTo(40, 60); c.fill();
    txt(c, title, 0, 2, 52, INK, w - 60, 'center');
  } else if (type === 'chip') {
    c.font = '800 66px Kanit, Prompt, sans-serif';
    const w = clamp(c.measureText(title).width + 100, 300, 700), x = W - 60 - w + (1 - back) * 300;
    box(c, x, 170, w, items[0] ? 160 : 120, 22, CREAM); c.fillStyle = GOLD; c.fillRect(x, 188, 12, items[0] ? 124 : 84);
    if (items[0]) txt(c, items[0], x + 40, 208, 32, '#7a6a58', w - 60, 'left', 500);
    txt(c, title, x + 40, items[0] ? 275 : 232, 66, INK, w - 60, 'left', 800);
  } else {
    const bar = type === 'bar', check = type === 'checklist', big = type === 'bignumber';
    const h = 130 + (big ? 80 : 0) + (bar ? 80 + items.length * 46 : items.length * 72);
    const x = 70, y = 170 - (1 - back) * 120, w = W - 140;
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowOffsetY = 14; box(c, x, y, w, h, 28, CREAM); c.shadowColor = 'transparent'; c.shadowOffsetY = 0;
    c.fillStyle = check ? GREEN : bar ? GOLD : big ? RED : BLUE; c.fillRect(x, y + 28, 14, h - 56);
    txt(c, title, x + 52, y + (big ? 110 : 68), big ? 116 : 50, INK, w - 90, 'left', 800);
    const colors = [GOLD, RED, BLUE, GREEN];
    const vals = items.map((t) => parseFloat((t.split(':')[1] || '').replace(/,/g, '')) || 0);
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    let bx = x + 52;
    items.forEach((t, i) => {
      const yy = y + (big ? 225 : 150) + i * 72, a = alpha * step(i);
      c.globalAlpha = a;
      if (bar) {
        const bw = (w - 100) * vals[i] / total;
        c.fillStyle = colors[i]; c.fillRect(bx, y + 115, bw * step(i), 46); bx += bw;
        c.fillRect(x + 52, y + 190 + i * 46, 24, 24);
        txt(c, t.replace(':', '  '), x + 92, y + 202 + i * 46, 34, INK, w - 130, 'left', 500);
        return;
      }
      if (check) {
        box(c, x + 52, yy - 24, 48, 48, 10, GREEN);
        c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.moveTo(x + 63, yy); c.lineTo(x + 73, yy + 11); c.lineTo(x + 90, yy - 11); c.stroke();
      }
      txt(c, t, x + (check ? 124 : 52), yy, 42, INK, w - 170, 'left', 500);
    });
  }
  c.restore();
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
      let w = host ? host.w * 0.55 : W * 0.7, h = w * img.height / img.width;
      if (!host && h > H * 0.46) { h = H * 0.46; w = h * img.width / img.height; } // ภาพแทรกของล้วน: ใหญ่เต็มตาแต่ไม่ล้นโซนคำบรรยาย
      if (!host) return { img, w, h, x: W / 2 + i * w * 0.3, y: H * 0.4 };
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
    const screen = c.getTransform();
    c.save();
    c.globalAlpha = base;
    c.translate(px * (e - 0.5) * W * 0.07, py * (e - 0.5) * H * 0.05);
    if (shot.cam === 'shake') c.translate(Math.sin(age * 45) * 12, Math.cos(age * 38) * 9);
    c.translate(pivX, pivY);
    if (shot.cam === 'tilt') c.rotate((k - 0.5) * 0.06);
    c.scale(z, z); c.translate(-pivX, -pivY);
    if (images[shot.bg]) c.drawImage(images[shot.bg], 0, 0, W, H);
    // HUD และแสง/วง (ที่ไม่ใช่อนุภาค) วาดหลังตัวละคร จะได้ไม่บังหน้า
    const fx = images[shot.fx];
    c.save(); c.setTransform(screen);
    if (fx && !fx.isParticles) { c.globalAlpha = base * (0.8 + 0.2 * Math.sin(age * 1.8)); c.drawImage(fx, 0, 0, W, H); }
    const hud = images[shot.hud];
    if (!shot.card && hud && !hud.isBlank) {
      const inT = Math.min(1, age / 0.25);
      c.globalAlpha = base * inT * clamp((dur - age) / 0.25, 0, 1);
      c.drawImage(hud, 0, (1 - inT) * -60, W, H);
    }
    c.restore();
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
      c.shadowColor = 'rgba(6,4,16,.45)'; c.shadowBlur = 26; c.shadowOffsetY = 10; // เงานุ่มแยกตัวละครออกจากพื้นหลัง
      c.drawImage(a.img, a.x - a.w / 2 + par, feet - a.h * breath + (1 - back) * 120, a.w, a.h * breath);
      c.restore();
    });
    this.props(images, shot, cast, W, H).forEach((a, i) => {
      c.save();
      c.globalAlpha = base * clamp(age / 0.3, 0, 1);
      c.shadowColor = 'rgba(6,4,16,.4)'; c.shadowBlur = 22; c.shadowOffsetY = 12;
      c.translate(a.x + par, a.y + Math.sin(age * 1.6 + i) * 6); c.rotate(Math.sin(age * 0.9 + i) * 0.025);
      c.drawImage(a.img, -a.w / 2, -a.h / 2, a.w, a.h);
      c.restore();
    });
    c.restore();
    // ขอบมืดแบบภาพยนตร์ (สร้าง gradient ครั้งเดียวต่อ context)
    if (!c.vignette) { c.vignette = c.createRadialGradient(W / 2, H * 0.45, W * 0.45, W / 2, H / 2, H * 0.68); c.vignette.addColorStop(0, 'rgba(8,6,18,0)'); c.vignette.addColorStop(1, 'rgba(8,6,18,.5)'); }
    c.save(); c.globalAlpha = base; c.fillStyle = c.vignette; c.fillRect(0, 0, W, H); c.restore();
    // เอฟเฟกต์: เฉพาะอนุภาค (วงกลมทึบ) ไหลลง นอกนั้นอยู่นิ่งแล้วหายใจด้วยความโปร่ง
    c.save(); c.globalAlpha = base;
    if (fx && fx.isParticles) { const y = (age * 160) % H; c.drawImage(fx, 0, y, W, H); c.drawImage(fx, 0, y - H, W, H); }
    // HUD + ป้ายหัวข้อ: เด้งเข้าตอนต้นช็อต จางออกท้ายช็อต
    const pop = Math.min(1, age / 0.25), tail = clamp((dur - age) / 0.25, 0, 1);
    c.globalAlpha = base * pop * tail;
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
