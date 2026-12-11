'use strict';
// ตัวละครคน: ต่อยอดจาก villager() ด้วยชุดแต่งกายและของถือ
const MOODS = {
  calm: { mouth: 'flat', eyes: 'open' }, smile: { mouth: 'smile', eyes: 'open' }, happy: { mouth: 'open', eyes: 'open' },
  serene: { mouth: 'smile', eyes: 'half' }, pray: { mouth: 'smile', eyes: 'closed' }, closed: { mouth: 'flat', eyes: 'closed' },
  sad: { mouth: 'sad', eyes: 'half' }, cry: { mouth: 'sad', eyes: 'closed', tears: true }, worry: { mouth: 'sad', eyes: 'open', sweat: true },
  shock: { mouth: 'open', eyes: 'wide' }, angry: { mouth: 'flat', eyes: 'open', brow: 'angry' }, shout: { mouth: 'open', eyes: 'open', brow: 'angry' },
  tired: { mouth: 'sad', eyes: 'half', sweat: true }, sly: { mouth: 'smile', eyes: 'half', brow: 'angry' }, wonder: { mouth: 'smile', eyes: 'wide' },
};
const POSES = ['stand', 'walk', 'run', 'wai', 'kneel', 'sit', 'tired', 'cheer', 'point', 'carry', 'calm', 'halt', 'wave', 'think', 'hold', 'shock', 'plead', 'pull', 'fall', 'cling'];

// ---------- ของถือ (วาดที่ตำแหน่งมือหน้า) ----------
const HELD = {
  spear: (c, x, y) => { limb(c, [[x - 8, y + 96], [x + 14, y - 190]], '#8a5a2e', 11); P(c, poly([[x + 2, y - 186], [x + 18, y - 256], [x + 30, y - 190], [x + 15, y - 176]]), lgrad(c, x, y - 250, x + 30, y - 180, ['#ffffff', '#b8c2cc', '#6a747e'])); line(c, [[x + 4, y - 176], [x - 6, y - 150]], '#c0302a', 10); },
  sword: (c, x, y) => { P(c, (g) => { g.moveTo(x - 6, y - 8); g.quadraticCurveTo(x + 24, y - 110, x + 74, y - 168); g.quadraticCurveTo(x + 52, y - 96, x + 14, y - 2); g.closePath(); }, lgrad(c, x, y - 150, x + 60, y - 30, ['#ffffff', '#c2ccd6', '#6a747e'])); line(c, [[x - 18, y - 18], [x + 24, y + 4]], '#e8b43a', 12); line(c, [[x, y - 6], [x - 14, y + 26]], '#5a3418', 12); },
  staff: (c, x, y) => { limb(c, [[x - 6, y + 90], [x + 8, y - 150]], '#7a4e2a', 13); vol(c, ell(x + 9, y - 158, 16, 16), '#c8963c', x + 9, y - 158, 18); },
  torch: (c, x, y, t) => { limb(c, [[x - 6, y + 28], [x + 14, y - 66]], '#7a4e2a', 14); flame(c, x + 16, y - 70, 0.55, t); },
  scroll: (c, x, y) => { P(c, box(x - 24, y - 70, 62, 84, 6), vgrad(c, y - 70, y + 14, ['#fff4d8', '#e8cf98'])); [-72, 14].forEach((d) => line(c, [[x - 34, y + d], [x + 48, y + d]], '#8a5a2e', 12)); [-52, -36, -20, -4].forEach((d) => line(c, [[x - 14, y + d], [x + 28, y + d]], 'rgba(90,50,20,.5)', 3.5)); },
  book: (c, x, y) => { P(c, box(x - 30, y - 62, 66, 80, 7), vgrad(c, y - 62, y + 18, ['#c8503a', '#7a241c'])); P(c, box(x - 20, y - 62, 52, 72, 4), '#f6ecd4', { shadow: false }); P(c, box(x - 14, y - 66, 56, 76, 6), lgrad(c, x - 14, 0, x + 42, 0, ['#d8644a', '#8c2c20'])); line(c, [[x, y - 40], [x + 28, y - 40]], '#f6c63c', 6); },
  flask: (c, x, y, t) => flaskShape(c, x + 6, y - 6, 0.42, t, '#4ad8a0'),
  phone: (c, x, y) => { P(c, box(x - 12, y - 66, 40, 74, 8), '#22262e'); P(c, box(x - 7, y - 59, 30, 56, 4), vgrad(c, y - 59, y - 3, ['#9fe4ff', '#3a78c8']), { shadow: false }); },
  magnifier: (c, x, y) => { limb(c, [[x, y + 6], [x + 28, y - 34]], '#7a4e2a', 14); P(c, ell(x + 48, y - 62, 38, 38), '#d8a63a'); P(c, ell(x + 48, y - 62, 28, 28), 'rgba(190,235,255,.75)', { shadow: false }); line(c, [[x + 32, y - 72], [x + 46, y - 84]], '#fff', 6); },
  basket: (c, x, y) => { c.beginPath(); c.arc(x + 8, y + 8, 34, Math.PI, 0); c.strokeStyle = '#8a5a2e'; c.lineWidth = 9; c.stroke(); P(c, poly([[x - 40, y + 8], [x + 56, y + 8], [x + 42, y + 62], [x - 26, y + 62]]), vgrad(c, y + 8, y + 62, ['#e0b46a', '#8c6028'])); [24, 42].forEach((d) => line(c, [[x - 34, y + d], [x + 50, y + d]], 'rgba(80,45,10,.5)', 4)); },
  bowl: (c, x, y) => { vol(c, (g) => { g.moveTo(x - 38, y - 22); g.quadraticCurveTo(x - 28, y + 24, x + 6, y + 24); g.quadraticCurveTo(x + 40, y + 24, x + 50, y - 22); g.closePath(); }, '#d89a30', x + 6, y, 46); vol(c, ell(x + 6, y - 22, 44, 11), '#f6d470', x + 6, y - 22, 46); },
  flower: (c, x, y) => { line(c, [[x, y + 24], [x + 12, y - 40]], '#4c8230', 9); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; vol(c, ell(x + 12 + Math.cos(a) * 18, y - 48 + Math.sin(a) * 18, 14, 14), '#f27a9a', x + 12, y - 48, 34); } vol(c, ell(x + 12, y - 48, 11, 11), '#ffd23c', x + 12, y - 48, 14); },
  lantern: (c, x, y, t) => { glow(c, x + 12, y + 22, 130, 'rgba(255,190,70,.75)', 0.8 + 0.2 * Math.sin(t * 9)); line(c, [[x + 4, y - 4], [x + 12, y + 18]], '#5a3a14', 6); vol(c, box(x - 14, y + 18, 52, 62, 18), '#e8742a', x + 12, y + 46, 40); [20, 76].forEach((d) => line(c, [[x - 8, y + d], [x + 32, y + d]], '#f6c63c', 8)); },
  flag: (c, x, y, t) => { limb(c, [[x - 4, y + 70], [x + 8, y - 210]], '#8a5a2e', 10); P(c, (g) => { g.moveTo(x + 10, y - 208); g.quadraticCurveTo(x + 70, y - 228 + Math.sin(t * 5) * 14, x + 128, y - 200); g.lineTo(x + 122, y - 128); g.quadraticCurveTo(x + 70, y - 150 + Math.sin(t * 5 + 1) * 14, x + 12, y - 134); g.closePath(); }, vgrad(c, y - 220, y - 130, ['#e85a40', '#a8221a'])); },
  telescope: (c, x, y) => { limb(c, [[x - 20, y + 6], [x + 78, y - 66]], '#b8862c', 28); limb(c, [[x + 56, y - 50], [x + 96, y - 79]], '#8a5a18', 38); vol(c, ell(x + 99, y - 82, 13, 21, 0.94), '#9fdcff', x + 99, y - 82, 20); },
  hammer: (c, x, y) => { limb(c, [[x - 6, y + 22], [x + 26, y - 58]], '#8a5a2e', 12); P(c, box(x - 2, y - 88, 66, 38, 8), vgrad(c, y - 88, y - 50, ['#c8d0d8', '#5a646e'])); },
  coin: (c, x, y, t) => { vol(c, ell(x + 10, y - 22, 28, 28), '#f2b822', x + 10, y - 22, 30); P(c, ell(x + 10, y - 22, 17, 17), '#ffd75a', { shadow: false }); sparkle(c, x + 28, y - 40, 20, 0.5 + 0.5 * Math.sin(t * 5)); },
  apple: (c, x, y) => appleShape(c, x + 10, y - 20, 0.36),
  paper: (c, x, y) => { P(c, box(x - 22, y - 72, 64, 82, 4), '#fbf7ec'); [-54, -38, -22, -6].forEach((d) => line(c, [[x - 12, y + d], [x + 30, y + d]], '#8a94a0', 4)); },
};

// ขนาดของถือเทียบมือ (รัศมีมือ = 11): [ย่อ, จุดจับ x, จุดจับ y] จุดจับ = ตำแหน่งในรูปเดิมที่ให้อยู่กลางมือ
const GRIP = {
  spear: [0.62, 2, 0], sword: [0.5, -6, 12], staff: [0.62, 1, 0], torch: [0.55, 2, -8], scroll: [0.46, 6, -16], book: [0.44, -2, -12],
  flask: [0.52, 6, -20], phone: [0.52, 8, -18], magnifier: [0.5, 7, -5], basket: [0.48, 8, -20], bowl: [0.5, 6, 4], flower: [0.55, 3, 6],
  lantern: [0.52, 4, -2], flag: [0.55, 1, 0], telescope: [0.48, 18, -22], hammer: [0.55, 4, -4], coin: [0.48, 10, -6], apple: [0.5, 10, -4], paper: [0.46, -4, -10],
};
function drawHeld(g, id, x, y, t, skin) {
  const [k, gx, gy] = GRIP[id] || [0.55, 0, 0];
  g.save(); g.translate(x, y); g.scale(k, k); HELD[id](g, -gx, -gy, t); g.restore();
  // นิ้วโอบทับของ ให้ดูจับอยู่จริง
  vol(g, ell(x + 4, y + 3, 9, 4.6, -0.2), skin, x + 4, y + 3, 10);
  vol(g, ell(x + 3, y - 5, 5, 3.4, 0.5), skin, x + 3, y - 5, 6);
}

// ---------- เครื่องแต่งกาย ----------
const coatDeco = (color) => (c) => {
  [-1, 1].forEach((m) => vol(c, (g) => { g.moveTo(m * 8, -152); g.quadraticCurveTo(m * 44, -150, m * 48, -120); g.lineTo(m * 56, -20); g.lineTo(m * 12, -18); g.lineTo(m * 10, -108); g.closePath(); }, color, m * 30, -90, 80));
  [-1, 1].forEach((m) => line(c, [[m * 8, -150], [m * 22, -122], [m * 10, -104]], shade(color, -0.3), 4));
  line(c, [[24, -66], [46, -66]], shade(color, -0.35), 4);
};
const suitDeco = (color, tie = '#b02a24') => (c) => {
  [-1, 1].forEach((m) => vol(c, (g) => { g.moveTo(m * 10, -153); g.quadraticCurveTo(m * 46, -150, m * 48, -116); g.lineTo(m * 44, -58); g.lineTo(m * 3, -58); g.lineTo(m * 12, -122); g.closePath(); }, color, m * 28, -108, 56));
  P(c, poly([[-4, -146], [8, -146], [11, -92], [2, -76], [-7, -92]]), tie, { sa: 0.1 });
};
const skirtDeco = (color, low = -18) => (c) => {
  vol(c, poly([[-45, -88], [45, -88], [62, low], [-62, low]]), color, 0, -55, 74);
  [-28, 0, 28].forEach((x) => line(c, [[x * 0.7, -76], [x * 1.2, low - 8]], shade(color, -0.32), 4));
};
const armorDeco = (plate, trim = '#f2b822') => (c) => {
  vol(c, (g) => { g.moveTo(-40, -148); g.quadraticCurveTo(0, -160, 40, -148); g.lineTo(42, -76); g.quadraticCurveTo(0, -64, -42, -76); g.closePath(); }, plate, 0, -112, 62);
  [-124, -104, -86].forEach((y) => line(c, [[-34, y], [0, y + 8], [34, y]], shade(plate, -0.35), 4));
  line(c, [[-38, -146], [0, -132], [38, -146]], trim, 9); vol(c, ell(2, -114, 10, 10), trim, 2, -114, 12);
  [-1, 1].forEach((m) => vol(c, ell(m * 44, -140, 20, 14, m * 0.4), plate, m * 44, -140, 22));
};
const glasses = (c) => { [[7, -6, 22], [48, -6, 19]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r + 2, 0, TAU); c.strokeStyle = '#2a2a30'; c.lineWidth = 5; c.stroke(); line(c, [[x - r * 0.5, y - r * 0.5], [x - r * 0.1, y - r * 0.75]], 'rgba(255,255,255,.85)', 4); }); line(c, [[28, -8], [31, -8]], '#2a2a30', 5); line(c, [[-17, -9], [-42, -2]], '#2a2a30', 5); };
const beard = (color, long = 0) => (c) => { vol(c, (g) => { g.moveTo(-34, 30); g.quadraticCurveTo(-30, 92 + long, 22, 96 + long); g.quadraticCurveTo(64, 88 + long, 62, 28); g.quadraticCurveTo(50, 62, 26, 66); g.quadraticCurveTo(-4, 62, -34, 30); }, color, 14, 70, 60); line(c, [[6, 34], [26, 30], [48, 33]], color, 9); };
const helmetGlass = (c) => { c.beginPath(); c.arc(2, -6, 118, 0, TAU); c.fillStyle = rgrad(c, -40, -60, 10, 150, ['rgba(255,255,255,.28)', 'rgba(150,210,255,.08)', 'rgba(150,210,255,.24)']); c.fill(); c.strokeStyle = '#eef2f6'; c.lineWidth = 12; c.stroke(); line(c, [[-78, -58], [-48, -92], [-8, -104]], 'rgba(255,255,255,.9)', 10); P(c, box(-62, 94, 128, 30, 14), vgrad(c, 94, 124, ['#f4f6f8', '#98a4b0'])); };
const pithHelmet = (c) => { c.translate(0, -16); vol(c, (g) => { g.moveTo(-70, -34); g.bezierCurveTo(-66, -132, 66, -132, 70, -34); g.closePath(); }, '#d8c690', 0, -78, 86); vol(c, ell(2, -34, 102, 18), '#c8b478', 2, -38, 100); line(c, [[-64, -52], [0, -62], [66, -52]], '#7a5a2c', 11); c.translate(0, 16); };
const romanHelmet = (c) => { P(c, (g) => { g.moveTo(-76, -70); g.bezierCurveTo(-60, -176, 60, -176, 78, -70); g.lineTo(60, -92); g.bezierCurveTo(30, -132, -30, -132, -60, -92); g.closePath(); }, vgrad(c, -160, -70, ['#ff5a40', '#a01a14'])); vol(c, (g) => { g.moveTo(-70, -22); g.bezierCurveTo(-72, -124, 72, -124, 72, -26); g.quadraticCurveTo(0, -56, -70, -22); }, '#d8a63a', 0, -68, 80); vol(c, box(-70, -14, 20, 62, 8), '#c8922c', -60, 14, 30); };
const nemes = (c) => { vol(c, (g) => { g.moveTo(-66, -40); g.bezierCurveTo(-60, -124, 60, -124, 70, -40); g.quadraticCurveTo(0, -66, -66, -40); }, '#f2c63c', 0, -74, 80); vol(c, poly([[-58, -52], [-104, 92], [-62, 96], [-52, 8]]), '#f2c63c', -76, 20, 70); vol(c, poly([[66, -46], [100, 84], [74, 88], [68, -2]]), '#f2c63c', 82, 20, 64); [-92, -76, -60].forEach((y) => line(c, [[-52, y + 14], [0, y], [54, y + 14]], '#2a5a9a', 8)); [10, 40, 68].forEach((y) => { line(c, [[-56 - y * 0.14, y - 6], [-78 - y * 0.24, y + 4]], '#2a5a9a', 7); line(c, [[70 + y * 0.12, y - 6], [84 + y * 0.18, y + 2]], '#2a5a9a', 6); }); vol(c, ell(2, -84, 11, 16), '#f2b822', 2, -84, 16); };
const scholarHat = (c) => { vol(c, box(-56, -112, 112, 54, 16), '#2a2430', 0, -88, 66); [-1, 1].forEach((m) => vol(c, ell(m * 86, -66, 38, 9, m * 0.1), '#2a2430', m * 86, -66, 38)); vol(c, ell(0, -88, 9, 9), '#e8b43a', 0, -88, 10); };
const gradCap = (c) => { c.translate(0, 16); vol(c, box(-44, -100, 88, 34, 10), '#242a36', 0, -84, 48); P(c, poly([[-92, -104], [0, -140], [92, -104], [0, -76]]), vgrad(c, -140, -76, ['#3a4254', '#1a1e28'])); line(c, [[4, -108], [72, -96], [78, -48]], '#f2b822', 6); c.translate(0, -16); };
const crownLeaf = (c) => { for (let i = -5; i <= 5; i++) vol(c, ell(i * 13, -60 - Math.cos(i / 4) * 20, 8, 17, i * 0.2), '#d8b43a', i * 13, -76, 20); };
const stetho = (c) => { line(c, [[-22, -150], [-30, -106], [4, -92], [30, -110], [24, -150]], '#3a4250', 6); vol(c, ell(6, -84, 11, 11), '#b8c2cc', 6, -84, 14); };
const neckGold = (c) => { line(c, [[-30, -150], [0, -108], [34, -150]], '#f6c63c', 9); vol(c, ell(1, -104, 12, 12), '#e8a81e', 1, -104, 14); };
const capeBack = (color) => (c, t) => P(c, (g) => { g.moveTo(-38, -150); g.quadraticCurveTo(-108, -80 + Math.sin(t * 2.4) * 8, -96, -6); g.quadraticCurveTo(0, -30, 70, -8); g.quadraticCurveTo(74, -92, 40, -150); g.closePath(); }, vgrad(c, -150, -6, [shade(color, 0.15), color, shade(color, -0.4)]));
const wings = (c, t) => [-1, 1].forEach((m) => { const f = Math.sin(t * 3) * 10; for (let i = 0; i < 4; i++) vol(c, ell(m * (66 + i * 22), -150 - i * 14 + f * i / 3, 52 - i * 5, 16, m * (-0.5 - i * 0.12)), '#fbf4e2', m * (66 + i * 22), -150 - i * 14, 52); });
const both = (...fs) => (c, t) => fs.forEach((f) => f(c, t));

// ---------- รายชื่อตัวละคร ----------
const T = { skin: '#b97c4f' };
function person(id, th, base, o = {}) {
  const rel = o.rel || 1;
  model(id, o.cat || 'คน', th, (c, t, p) => drawPerson(c, t, base, p), { rel, kind: 'person', box: [-118, -342, 118, 14], ...o });
}
function drawPerson(c, t, base, p) {
  const mood = MOODS[p.mood] || MOODS[base.mood] || MOODS.calm;
  const held = p.hold || base.hold || null;
  let pose = p.pose || (p.hold ? 'hold' : base.pose) || 'stand';
  const face = p.face || 1;
  const o = { ...T, ...base, x: 0, y: 0, s: 1, face, t, seed: p.seed || 1, alpha: 1, ...mood, pose, sweat: !!mood.sweat };
  ['skin', 'shirt', 'pants', 'sash', 'hairColor'].forEach((k) => { if (p[k]) o[k] = p[k]; });
  if (p.talk && Math.sin(t * 19) > 0.1) o.mouth = o.mouth === 'open' ? 'smile' : 'open';
  if (held && held !== 'none' && HELD[held]) o.held = (g, x, y) => drawHeld(g, held, x, y, t, o.gloveColor || o.skin);
  if (mood.tears) { const deco = o.headDeco; o.headDeco = (g) => { if (deco) deco(g, t); [[0, 16], [50, 14]].forEach(([x, y], i) => { const k = (t * 1.1 + i * 0.5) % 1; P(g, ell(x, y + k * 44, 7, 11), '#bfe8ff', { shadow: false }); }); }; }
  villager(c, o);
}

const robeM = { hair: 'bald', robe: true, pants: '#b96a10', sash: '#e08d1c', mood: 'smile' };
person('monk', 'พระภิกษุ', { ...robeM, skin: '#b5784c' }, { solemn: true });
person('monk_elder', 'หลวงตา (พระสูงอายุ)', { ...robeM, skin: '#a8714a', pants: '#8c4a14', sash: '#a85a18', wrinkle: true }, { solemn: true });
person('novice', 'สามเณร', { ...robeM, skin: '#c28a60', pants: '#c47616', sash: '#f0a02c', child: true }, { rel: 0.74, solemn: true });
person('nun', 'แม่ชี', { hair: 'bald', robe: true, shirt: '#fbf8ef', pants: '#ebe4d2', sash: '#fffdf6', mood: 'serene' }, { solemn: true });
person('white_robe', 'คนนุ่งขาวห่มขาว', { hair: 'bun', shirt: '#fbf8ef', pants: '#ebe4d2', sash: '#fffdf6', mood: 'serene' });
person('man', 'ชายชาวบ้าน', { hair: 'short', pants: '#2f5d78', sash: '#c0433a' });
person('man2', 'ชายชาวบ้าน โพกผ้า', { skin: '#9f6a45', hair: 'short', pants: '#425e3b', sash: '#b0443a', hat: 'cloth' });
person('woman', 'หญิงชาวบ้าน', { skin: '#c58b5d', hair: 'bun', shirt: '#b4533f', pants: '#43355c', sash: '#d8b56a', bodyDeco: skirtDeco('#43355c') });
person('woman2', 'หญิงชาวบ้าน ผมยาว', { skin: '#c28a60', hair: 'long', shirt: '#34767a', pants: '#6d3a43', sash: '#e6c57a', bodyDeco: skirtDeco('#6d3a43') });
person('farmer', 'ชาวนา ใส่งอบ', { skin: '#a96c43', hair: 'short', shirt: '#3a4a66', pants: '#2c3448', sash: '#a85a34', hat: 'ngob' });
person('fisher', 'ชาวประมง/ลูกเรือ', { skin: '#9f6a45', hair: 'short', pants: '#5a4a34', sash: '#2f6d72', hat: 'cloth' });
person('grandpa', 'ตา ผู้เฒ่าชาย', { skin: '#b0744a', hair: 'short', shirt: '#e8dcc0', pants: '#5a4632', sash: '#7a3a2a', old: true });
person('grandma', 'ยาย ผู้เฒ่าหญิง', { skin: '#b8805a', hair: 'bun', hairColor: '#cfc9bd', shirt: '#8a6a8c', pants: '#4a3a4a', sash: '#d8c890', wrinkle: true, mood: 'smile', bodyDeco: skirtDeco('#4a3a4a') });
person('boy', 'เด็กชาย ผมจุก', { skin: '#c98d60', hair: 'topknot', shirt: '#c8402c', pants: '#2f5d78', sash: '#f0b92e', child: true, mood: 'smile' }, { rel: 0.7 });
person('girl', 'เด็กหญิง', { skin: '#c98d60', hair: 'bun', shirt: '#e87aa0', pants: '#7a3a6a', sash: '#ffe08a', child: true, mood: 'smile', bodyDeco: skirtDeco('#7a3a6a') }, { rel: 0.7 });
person('merchant', 'พ่อค้า', { hair: 'topknot', shirt: '#e8d0a0', pants: '#6a3a24', sash: '#2f7a5a', hold: 'basket' });
person('rich', 'เศรษฐี', { skin: '#c58b5d', hair: 'short', shirt: '#7a2a6a', pants: '#b8801c', sash: '#f0c24a', bodyDeco: neckGold });
person('soldier', 'ทหารโบราณ', { skin: '#a96c43', hair: 'short', shirt: '#8c2c24', pants: '#3a2a24', sash: '#e0a437', hat: 'cloth', mood: 'angry', hold: 'spear', bodyDeco: armorDeco('#6a4a2c') });
person('official', 'ขุนนาง/ข้าราชการโบราณ', { hair: 'short', shirt: '#2f5a8a', pants: '#8c2c3a', sash: '#f0c24a', bodyDeco: both(neckGold) });
person('deva', 'เทวดา', { skin: '#d09a70', hair: 'topknot', shirt: '#f8d860', pants: '#c88a24', sash: '#c8342c', hat: 'chada', mood: 'serene', behind: wings }, { cat: 'ตำนาน' });
person('ghost', 'วิญญาณ', { skin: '#cfe0e6', hair: 'long', hairColor: '#3a4450', shirt: '#eef6f8', pants: '#d8e6ea', sash: '#c8dce2', mood: 'sad', ghost: true }, { cat: 'ตำนาน', alpha: 0.78 });
person('modern_man', 'ผู้ชายยุคปัจจุบัน', { belt: '#2a2018', skin: '#c28a60', hair: 'short', shirt: '#3a7ac8', pants: '#33405a', sash: '#33405a', legColor: '#33405a', shoeColor: '#2a2018', sleeveColor: null });
person('modern_woman', 'ผู้หญิงยุคปัจจุบัน', { belt: '#2a2018', skin: '#cf9a70', hair: 'long', shirt: '#e8745a', pants: '#3a4a70', sash: '#3a4a70', legColor: '#3a4a70', shoeColor: '#5a2a28' });
person('office', 'พนักงานใส่สูท', { belt: '#2a2018', skin: '#c28a60', hair: 'short', shirt: '#f4f4f0', pants: '#242c40', sash: '#242c40', legColor: '#242c40', shoeColor: '#161210', sleeveColor: '#2c3650', bodyDeco: suitDeco('#2c3650') });
person('student', 'นักเรียนชาย', { belt: '#2a2018', skin: '#c98d60', hair: 'short', shirt: '#fbfbf6', pants: '#3a2c24', sash: '#2a2220', shoeColor: '#2a2018', child: true }, { rel: 0.74, cat: 'คน' });
person('student_girl', 'นักเรียนหญิง', { skin: '#cf9a70', hair: 'bun', shirt: '#fbfbf6', pants: '#28365a', sash: '#28365a', shoeColor: '#2a2018', child: true, bodyDeco: skirtDeco('#28365a', -30) }, { rel: 0.74 });
person('teacher', 'ครู/นักปราชญ์', { skin: '#b97c4f', hair: 'bun', shirt: '#5a7a4a', pants: '#3a3a4a', sash: '#d8b56a', headDeco: glasses, hold: 'book', bodyDeco: skirtDeco('#3a3a4a') });
person('scientist', 'นักวิทยาศาสตร์ชาย', { belt: '#2a2018', skin: '#c58b5d', hair: 'short', shirt: '#7ab0d8', pants: '#3a4254', sash: '#3a4254', legColor: '#3a4254', shoeColor: '#1e1a18', sleeveColor: '#f6f8fa', headDeco: glasses, bodyDeco: coatDeco('#f6f8fa'), hold: 'flask' }, { cat: 'วิทยาศาสตร์' });
person('scientist_girl', 'นักวิทยาศาสตร์หญิง', { belt: '#2a2018', skin: '#cf9a70', hair: 'long', shirt: '#e8908a', pants: '#3a4254', sash: '#3a4254', legColor: '#3a4254', shoeColor: '#1e1a18', sleeveColor: '#f6f8fa', headDeco: glasses, bodyDeco: coatDeco('#f6f8fa') }, { cat: 'วิทยาศาสตร์' });
person('professor', 'ศาสตราจารย์ผมขาว', { belt: '#2a2018', skin: '#cf9a70', hair: 'short', hairColor: '#e4e0d8', shirt: '#c8a86a', pants: '#4a3a2c', sash: '#4a3a2c', legColor: '#4a3a2c', shoeColor: '#1e1a18', sleeveColor: '#f6f8fa', headDeco: both(glasses, beard('#e4e0d8')), bodyDeco: coatDeco('#f6f8fa') }, { cat: 'วิทยาศาสตร์' });
person('doctor', 'หมอ', { belt: '#2a2018', skin: '#c28a60', hair: 'short', shirt: '#8ac8c0', pants: '#2f4a5a', sash: '#2f4a5a', legColor: '#2f4a5a', shoeColor: '#1e1a18', sleeveColor: '#f6f8fa', bodyDeco: both(coatDeco('#f6f8fa'), stetho) }, { cat: 'วิทยาศาสตร์' });
person('astronaut', 'นักบินอวกาศ', { skin: '#c58b5d', hair: 'short', shirt: '#eef0f2', pants: '#e2e6ea', sash: '#e8742a', legColor: '#dfe4e8', shoeColor: '#8a949e', sleeveColor: '#eef0f2', gloveColor: '#b8c2cc', headDeco: helmetGlass, bodyDeco: (c) => { vol(c, box(-24, -132, 50, 38, 9), '#98a8b8', 0, -114, 34); [['#e8402c', -12], ['#3ac86a', 2], ['#f2c22a', 16]].forEach(([col, x]) => { c.beginPath(); ell(x, -112, 5.5, 5.5)(c); c.fillStyle = col; c.fill(); }); }, behind: (c) => vol(c, box(-72, -170, 50, 112, 18), '#c2cad2', -46, -114, 62) }, { cat: 'วิทยาศาสตร์' });
person('explorer', 'นักสำรวจ/นักโบราณคดี', { belt: '#2a2018', skin: '#c58b5d', hair: 'short', shirt: '#b89a5a', pants: '#6a5a34', sash: '#5a3a1c', legColor: '#6a5a34', shoeColor: '#4a2c14', headDeco: pithHelmet, hold: 'magnifier' }, { cat: 'ประวัติศาสตร์' });
person('caveman', 'มนุษย์ยุคหิน', { skin: '#a8704a', hair: 'long', hairColor: '#4a2c18', pants: '#a87a3c', sash: '#6a4a24', headDeco: beard('#4a2c18', 6), hold: 'staff', bodyDeco: (c) => { vol(c, poly([[-44, -150], [-6, -154], [44, -92], [40, -62], [-44, -62]]), '#b8863c', -10, -104, 66); [[-24, -122], [-6, -88], [18, -76], [-28, -80]].forEach(([x, y]) => { c.beginPath(); ell(x, y, 7, 5)(c); c.fillStyle = '#6a4416'; c.fill(); }); } }, { cat: 'ประวัติศาสตร์' });
person('egyptian', 'ชาวอียิปต์โบราณ', { skin: '#b07848', hair: 'bald', pants: '#f2ecd8', sash: '#2a6a9a', headDeco: nemes, bodyDeco: neckGold }, { cat: 'ประวัติศาสตร์' });
person('roman', 'ทหารโรมัน', { skin: '#c28a60', hair: 'short', shirt: '#a8261c', pants: '#8c2018', sash: '#d8a63a', mood: 'angry', headDeco: romanHelmet, bodyDeco: armorDeco('#b8862c'), behind: capeBack('#b0281c'), hold: 'spear' }, { cat: 'ประวัติศาสตร์' });
person('greek', 'นักปราชญ์กรีก', { skin: '#c89068', hair: 'short', hairColor: '#cfc8bc', pants: '#f0ead8', sash: '#e8e0cc', robe: true, headDeco: both(beard('#cfc8bc', 14), crownLeaf), hold: 'scroll' }, { cat: 'ประวัติศาสตร์' });
person('chinese', 'ขุนนางจีนโบราณ', { skin: '#d0a078', hair: 'short', shirt: '#8c1e24', pants: '#7a181e', sash: '#f0c24a', robe: false, headDeco: scholarHat, bodyDeco: both(skirtDeco('#7a181e', -14), neckGold), sleeveColor: '#8c1e24' }, { cat: 'ประวัติศาสตร์' });
person('viking', 'นักรบไวกิ้ง', { skin: '#d09a74', hair: 'long', hairColor: '#c8722a', shirt: '#4a5a6a', pants: '#4a3424', sash: '#7a5a2c', legColor: '#4a3424', shoeColor: '#2e1c10', mood: 'shout', hold: 'sword', headDeco: both(beard('#c8722a', 22), (c) => { vol(c, (g) => { g.moveTo(-70, -30); g.bezierCurveTo(-66, -118, 66, -118, 72, -32); g.quadraticCurveTo(0, -56, -70, -30); }, '#8a96a2', 0, -66, 80); [-1, 1].forEach((m) => P(c, (g) => { g.moveTo(m * 60, -62); g.quadraticCurveTo(m * 122, -80, m * 112, -150); g.quadraticCurveTo(m * 96, -102, m * 52, -94); g.closePath(); }, '#f2e8cc')); }), behind: capeBack('#6a3a2c') }, { cat: 'ประวัติศาสตร์' });
person('graduate', 'บัณฑิต', { belt: '#2a2018', skin: '#c28a60', hair: 'short', shirt: '#242a36', pants: '#1e222c', sash: '#c83a2c', legColor: '#1e222c', shoeColor: '#100c0a', sleeveColor: '#242a36', mood: 'happy', headDeco: gradCap }, { cat: 'คน' });

model('yaksha', 'ตำนาน', 'ยักษ์/ท้าวเวสสุวรรณ ถือกระบอง', (c, t, p) => C5.yaksha(c, 0, 0, 1, t, { skin: p.skin || '#2f8a5c', cloth: p.shirt || '#b4281e', kind: p.mood === 'smile' || p.mood === 'serene', club: p.hold !== 'none' }), { rel: 1.7, box: [-300, -1060, 300, 30], face: [0.5, 0.3] });
