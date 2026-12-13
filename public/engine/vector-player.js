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
    const k = Math.min(1, age / dur);
    // มุมกล้อง: [ซูมเริ่ม, ซูมจบ, เลื่อนX, เลื่อนY]
    const [z0, z1, px, py] = {
      still: [1, 1, 0, 0], in: [1, 1.18, 0, 0], out: [1.18, 1, 0, 0], close: [1.35, 1.42, 0, 0],
      left: [1.18, 1.18, 1, 0], right: [1.18, 1.18, -1, 0], up: [1.18, 1.18, 0, 1], down: [1.18, 1.18, 0, -1],
      shake: [1.08, 1.08, 0, 0], tilt: [1.16, 1.2, 0, 0],
    }[shot.cam] || [1, 1.1, 0, 0];
    const e = k * k * (3 - 2 * k); // easeInOut
    const z = z0 + (z1 - z0) * e;
    c.clearRect(0, 0, W, H);
    c.save();
    c.translate(W / 2 + px * (e - 0.5) * W * 0.14, H / 2 + py * (e - 0.5) * H * 0.1);
    if (shot.cam === 'shake') c.translate(Math.sin(age * 45) * 12, Math.cos(age * 38) * 9);
    if (shot.cam === 'tilt') c.rotate((k - 0.5) * 0.06);
    c.scale(z, z); c.translate(-W / 2, -H / 2);
    if (images[shot.bg]) c.drawImage(images[shot.bg], 0, 0, W, H);
    shot.actors.forEach((id, i) => {
      const img = images[id];
      if (!img) return;
      const n = shot.actors.length, w = W * Math.min(0.42, 0.9 / n), h = w * img.height / img.width;
      const x = (W / n) * (i + 0.5) - w / 2;
      c.save();
      const u = Math.max(0, Math.min(1, (age - i * 0.1) / 0.45));
      const back = 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2; // easeOutBack
      const breath = 1 + Math.sin(age * 2 + i * 1.7) * 0.012;
      c.globalAlpha = Math.min(1, u * 2);
      // ยืดหดจากเท้า เหมือนหายใจ
      c.drawImage(img, x, H * 0.78 - h * breath + (1 - back) * 120, w, h * breath);
      c.restore();
    });
    c.restore();
    // เอฟเฟกต์: ไหลลงวนต่อเนื่อง
    const fx = images[shot.fx];
    if (fx) { const y = (age * 160) % H; c.drawImage(fx, 0, y, W, H); c.drawImage(fx, 0, y - H, W, H); }
    // HUD: เด้งเข้าตอนต้นช็อต
    const pop = Math.min(1, age / 0.25);
    c.save();
    c.globalAlpha = pop;
    if (images[shot.hud]) c.drawImage(images[shot.hud], 0, (1 - pop) * -60, W, H);
    if (shot.label) {
      c.font = '800 54px Kanit, Prompt, sans-serif';
      const w = c.measureText(shot.label).width + 64;
      c.fillStyle = 'rgba(10,16,32,.78)'; c.fillRect((W - w) / 2, 180 - (1 - pop) * 40, w, 92);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(shot.label, W / 2, 228 - (1 - pop) * 40);
    }
    c.restore();
  },
};
