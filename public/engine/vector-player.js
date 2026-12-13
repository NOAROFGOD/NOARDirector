'use strict';
// ตัวเล่นภาพเวกเตอร์: ซูมพื้นหลังช้าๆ และให้ตัวละครขยับเบาๆ (ไม่ใช้คลังภาพ/HUD/เอฟเฟกต์)
window.VectorPlayer = {
  async load(art) {
    const out = {};
    await Promise.all(Object.entries(art).map(([id, svg]) => new Promise((done) => {
      const img = new Image();
      img.onload = () => { out[id] = img; done(); };
      img.onerror = done;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    })));
    return out;
  },
  // age = วินาทีตั้งแต่เริ่มช็อต, dur = ความยาวช็อต
  draw(c, images, shot, age, dur, W = 1080, H = 1920) {
    const k = Math.min(1, age / dur), z = 1 + 0.08 * k;
    c.clearRect(0, 0, W, H);
    const bg = images[shot.bg];
    if (bg) c.drawImage(bg, (W - W * z) / 2, (H - H * z) / 2, W * z, H * z);
    shot.actors.forEach((id, i) => {
      const img = images[id];
      if (!img) return;
      const w = W * 0.42, h = w * img.height / img.width;
      const x = shot.actors.length === 1 ? (W - w) / 2 : W * (0.06 + 0.46 * i);
      c.save();
      c.globalAlpha = Math.min(1, age / 0.4);
      c.drawImage(img, x, H * 0.78 - h + Math.sin(age * 2 + i) * 8, w, h);
      c.restore();
    });
  },
};

// ต่อเข้ากับ window.OP: ถ้าเรื่องมีภาพเวกเตอร์ ให้วาดแทนภาพจากคลัง (ยังใช้คำบรรยายและแบรนด์เดิม)
(() => {
  const load = window.OP.load, draw = window.OP.draw;
  let vector = null, images = {};
  window.OP.load = async (story, timeline) => {
    vector = null;
    const r = await load(story, timeline);
    if (!r.errors.length && story.vector) {
      images = await VectorPlayer.load(story.vector.art);
      vector = story.vector;
    }
    return r;
  };
  window.OP.draw = (t) => {
    if (!vector) return draw(t);
    t = clamp(t, 0, DUR - 0.001);
    let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].start) i++;
    const s = SHOTS[i], c = document.getElementById('cv').getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    VectorPlayer.draw(c, images, vector.shots[Math.min(i, vector.shots.length - 1)], t - s.start, s.end - s.start);
    captions(c, t); brand(c);
  };
})();
