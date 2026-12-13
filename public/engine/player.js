'use strict';
// ตัวเล่น: ภาพ SVG ที่ AI วาด + คำบรรยาย ไม่มีคลังภาพหรือเอฟเฟกต์
(() => {
  const cv = document.getElementById('cv'), c = cv.getContext('2d');
  let story = null, shots = [], images = {}, total = 0;
  function caption(text) {
    let size = 68;
    do { c.font = `800 ${size}px Kanit, Prompt, sans-serif`; size -= 4; } while (c.measureText(text).width > 950 && size > 30);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 11; c.strokeStyle = '#2a140c'; c.strokeText(text, 540, 1500);
    c.fillStyle = '#fff'; c.fillText(text, 540, 1500);
  }
  function draw(t) {
    t = Math.max(0, Math.min(t, total - 0.001));
    let i = 0; while (i + 1 < shots.length && t >= shots[i + 1].start) i++;
    const s = shots[i], dur = s.end - s.start, v = story.vector;
    c.globalAlpha = 1; c.fillStyle = '#1b2233'; c.fillRect(0, 0, 1080, 1920);
    if (v && v.shots.length) VectorPlayer.draw(c, images, v.shots[Math.min(i, v.shots.length - 1)], t - s.start, dur);
    const parts = s.say.split('|').map((x) => x.trim()).filter(Boolean);
    if (parts.length) caption(parts[Math.min(parts.length - 1, Math.floor((t - s.start) / dur * parts.length))]);
    if (story.brand) { c.font = '700 34px Prompt, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(story.brand, 540, 92); }
  }
  window.OP = {
    async load(next, timing) {
      images = await VectorPlayer.load(next.vector ? next.vector.art : {});
      story = next; total = timing.total;
      const starts = timing.shots.map((x) => Math.max(0, x.t0 - 0.14));
      shots = next.shots.map((s, i) => ({ say: s.say, start: starts[i], end: starts[i + 1] ?? total }));
      return { errors: [], warnings: [], duration: total, shots: shots.length };
    },
    draw,
    duration: () => total,
  };
  window.ready = (async () => {
    for (const [file, family, weight] of [['Prompt-Thai-700.woff2', 'Prompt', '700'], ['Kanit-ExtraBold.ttf', 'Kanit', '800']]) {
      const f = new FontFace(family, `url(fonts/${file})`, { weight }); document.fonts.add(await f.load());
    }
    return true;
  })();
})();
