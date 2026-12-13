'use strict';
// อ่าน story.json แล้วจัดฉาก กล้อง ป้าย คำบรรยาย  ช่องต่อกับ scripts อยู่ที่ window.OP
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const buf = canvas(W, H), bx = buf.getContext('2d');
const prevBuf = canvas(W, H), px = prevBuf.getContext('2d');
const FADE = 0.2, CAP_Y = 1435;
let STORY = null, SHOTS = [], CAPS = [], DUR = 0;

// ตำแหน่งบนเวที: x,y = จุดยืน (หรือจุดกลางของของลอย)  u = ความสูงผู้ใหญ่ 1 คน  w = กว้างสุด
const SLOTS = {
  center: [540, 1560, 760, 900], left: [300, 1560, 640, 520], right: [780, 1560, 640, 520],
  'far-left': [185, 1430, 500, 340], 'far-right': [895, 1430, 500, 340],
  main: [540, 1340, 720, 1000], back: [540, 1190, 420, 640], 'back-left': [265, 1200, 400, 420], 'back-right': [815, 1200, 400, 420],
  front: [540, 1900, 700, 900], 'front-left': [235, 1900, 620, 430], 'front-right': [845, 1900, 620, 430],
  sky: [540, 430, 330, 640], 'sky-left': [270, 450, 300, 420], 'sky-right': [810, 450, 300, 420],
  air: [540, 880, 640, 900], 'air-left': [300, 880, 460, 480], 'air-right': [780, 880, 460, 480],
  'three-left': [215, 1510, 540, 380], 'three-mid': [540, 1590, 590, 400], 'three-right': [865, 1510, 540, 380],
};
const GROUND = ['center', 'left', 'right', 'far-left', 'far-right', 'three-left', 'three-mid', 'three-right'];
const VIEWS = ['wide', 'mid', 'close', 'face'];
const CAMS = ['drift', 'push', 'pull', 'left', 'right', 'up', 'down', 'still', 'shake'];
const ITEM_FX = ['glow', 'aura', 'sparkle', 'shake', 'float', 'spin', 'pulse', 'silhouette', 'ghost', 'dim', 'smoke', 'dust', 'ripples', 'splash', 'fire'];
const ENTER = ['pop', 'rise', 'left', 'right', 'fade', 'drop'];
const SOUNDS = ['chime', 'shine', 'whoosh', 'water', 'splash', 'creak', 'snap', 'thud', 'pop', 'bubble', 'chalk', 'thunder', 'boom', 'rumble', 'alarm', 'tick', 'heart', 'drum', 'gong', 'magic', 'riser', 'rocket', 'bird', 'rooster', 'roar', 'laser', 'coin', 'wind', 'fire', 'rain'];
const SHOT_KEYS = ['key', 'say', 'tts', 'bg', 'items', 'keep', 'same', 'view', 'focus', 'cam', 'title', 'label', 'date', 'big', 'card', 'number', 'bars', 'versus', 'timeline', 'map', 'stamp', 'bubble', 'fx', 'sfx', 'fg', 'light', 'cut', 'music', 'pause', 'amb', 'note', 'hud', 'trans', 'art'];
const ITEM_KEYS = ['m', 'mood', 'pose', 'hold', 'at', 's', 'dx', 'dy', 'flip', 'z', 'in', 'on', 'delay', 'to', 'tag', 'fx', 'alpha', 'talk', 'text', 'level', 'color', 'speed', 'tilt', 'skin', 'shirt', 'pants', 'sash', 'hairColor', 'name', 'rot'];
const TOP_KEYS = ['title', 'brand', 'music', 'sfx', 'shots', 'cover', 'post', 'voice', 'captionY', 'note', 'amb', 'flat', 'art'];

const MUSIC = ['auto', 'calm', 'mystery', 'tense', 'wonder', 'happy', 'sad', 'epic', 'none'];
const visibleLen = (s) => [...String(s || '').replace(/[\s|]/g, '')].filter((ch) => !/[ัิ-ฺ็-๎]/.test(ch)).length;

// ---------- ตรวจบท ----------
function parseItem(raw, where, errors) {
  let it;
  if (typeof raw === 'string') {
    const m = raw.match(/^([a-z0-9_]+)((?::[a-z_\-]*)*)(?:@([a-z\-0-9]+))?(?:\*([0-9.]+))?$/);
    if (!m) { errors.push(`${where}: เขียนของในฉากผิดรูป "${raw}" ต้องเป็น "รหัส:อารมณ์:ท่า@ตำแหน่ง*ขนาด"`); return null; }
    it = { m: m[1] };
    const parts = m[2].split(':').slice(1);
    ['mood', 'pose', 'hold'].forEach((k, i) => { if (parts[i]) it[k] = parts[i]; });
    if (m[3]) it.at = m[3];
    if (m[4]) it.s = +m[4];
  } else it = { ...raw };
  Object.keys(it).forEach((k) => { if (!ITEM_KEYS.includes(k)) errors.push(`${where}: ไม่รู้จักช่อง "${k}" ใกล้เคียง: ${nearest(k, ITEM_KEYS).join(', ')}`); });
  const check = (val, list, what) => { if (val !== undefined && !list.includes(val)) errors.push(`${where}: ไม่มี${what} "${val}" ใกล้เคียง: ${nearest(val, list).join(', ')}`); };
  if (!MODELS[it.m]) { errors.push(`${where}: ไม่มีโมเดล "${it.m}" ใกล้เคียง: ${nearest(it.m, Object.keys(MODELS)).join(', ')}`); return null; }
  const person_ = MODELS[it.m].kind === 'person';
  check(it.at, Object.keys(SLOTS), 'ตำแหน่ง'); check(it.to, Object.keys(SLOTS), 'ตำแหน่ง'); check(it.in, ENTER, 'ท่าเข้าฉาก');
  if (person_) { check(it.mood, Object.keys(MOODS), 'อารมณ์'); check(it.pose, POSES, 'ท่า'); check(it.hold, [...Object.keys(HELD), 'none'], 'ของถือ'); }
  it.fx = [].concat(it.fx || []); it.fx.forEach((f) => check(f, ITEM_FX, 'เอฟเฟกต์ของโมเดล'));
  return it;
}

function autoSlots(items, hasPanel) {
  const isP = (it) => ['person'].includes(MODELS[it.m].kind);
  const people = items.filter((it) => isP(it) && !it.at), things = items.filter((it) => !isP(it) && !it.at);
  const anyPeople = items.some(isP);
  const lay = { 1: ['center'], 2: ['left', 'right'], 3: ['three-left', 'three-mid', 'three-right'], 4: ['far-left', 'left', 'right', 'far-right'] };
  if (people.length === 1 && things.length === 1 && !MODELS[things[0].m].slot && items.length === 2) { people[0].at = 'left'; things[0].at = 'right'; return; }
  people.forEach((it, i) => { it.at = (lay[Math.min(4, people.length)] || [])[i] || ['back-left', 'back-right', 'back'][i % 3]; });
  let big = 0, spare = 0;
  things.forEach((it) => {
    const m = MODELS[it.m];
    if (m.slot === 'air') it.at = anyPeople ? ['sky', 'sky-left', 'sky-right'][spare++ % 3] : hasPanel ? 'center' : ['air', 'sky-left', 'sky-right'][big++ % 3];
    else if (m.slot) it.at = m.slot === 'back' && !anyPeople && things.length === 1 ? 'main' : m.slot;
    else if (!anyPeople && big === 0) { it.at = m.anchor === 'center' ? 'air' : 'main'; big++; }
    else it.at = ['back-left', 'back-right', 'back'][spare++ % 3];
  });
  // ของสองชิ้นใหญ่ไม่มีคน ให้ยืนคู่กัน
  if (!anyPeople && items.length === 2 && things.length === 2) { const air = things.every((it) => MODELS[it.m].anchor === 'center'); things[0].at = air ? 'air-left' : 'left'; things[1].at = air ? 'air-right' : 'right'; }
}

function compile(story, timeline) {
  const errors = [], warnings = [];
  if (!story || !Array.isArray(story.shots) || !story.shots.length) return { errors: ['story.json ต้องมี "shots" อย่างน้อยหนึ่งช็อต'], warnings };
  Object.keys(story).forEach((k) => { if (!TOP_KEYS.includes(k) && !k.startsWith('_')) errors.push(`ระดับบนสุด: ไม่รู้จักช่อง "${k}" ใกล้เคียง: ${nearest(k, TOP_KEYS).join(', ')}`); });
  const badMusic = (v, where) => { if (v !== undefined && !MUSIC.includes(v)) errors.push(`${where}: ไม่มีอารมณ์ดนตรี "${v}" ใช้ได้: ${MUSIC.join(', ')}`); };
  badMusic(story.music, 'ระดับบนสุด'); story.shots.forEach((x, i) => badMusic(x.music, `ช็อต ${i + 1}`));
  const raws = [];
  story.shots.forEach((src, i) => {
    const where = `ช็อต ${i + 1}`;
    Object.keys(src).forEach((k) => { if (!SHOT_KEYS.includes(k) && !k.startsWith('_')) errors.push(`${where}: ไม่รู้จักช่อง "${k}" ใกล้เคียง: ${nearest(k, SHOT_KEYS).join(', ')}`); });
    let s = { ...src };
    if (s.same !== undefined) { const base = raws[s.same - 1]; if (!base) errors.push(`${where}: "same": ${s.same} ต้องเป็นเลขช็อตก่อนหน้า`); else s = { bg: base.bg, items: base.items, view: base.view, focus: base.focus, map: base.map, fg: base.fg, light: base.light, ...src }; }
    const prev = raws[i - 1];
    if (!s.bg) s.bg = prev ? prev.bg : null;
    if (!s.items) s.items = s.keep && prev ? prev.items : [];
    if (s.map === undefined && s.bg === 'map' && prev && prev.bg === 'map') s.map = prev.map;
    raws.push(s);
  });
  const shots = raws.map((s, i) => {
    const where = `ช็อต ${i + 1}`;
    if (!String(s.say || '').trim()) errors.push(`${where}: ต้องมี "say" (ประโยคที่เล่า)`);
    if (!s.bg) errors.push(`${where}: ช็อตแรกต้องระบุ "bg"`); else if (!BGS[s.bg]) errors.push(`${where}: ไม่มีฉาก "${s.bg}" ใกล้เคียง: ${nearest(s.bg, Object.keys(BGS)).join(', ')}`);
    const items = [].concat(s.items || []).map((r, k) => parseItem(r, `${where} ของชิ้นที่ ${k + 1}`, errors)).filter(Boolean);
    const panel = !!(s.card || s.bars || s.timeline || s.number);
    autoSlots(items, panel);
    const fxs = [].concat(s.fx || []);
    fxs.forEach((f) => { if (!FX[f]) errors.push(`${where}: ไม่มีเอฟเฟกต์ "${f}" ใกล้เคียง: ${nearest(f, Object.keys(FX)).join(', ')}`); });
    if (s.view && !VIEWS.includes(s.view)) errors.push(`${where}: "view" ต้องเป็น ${VIEWS.join(', ')}`);
    if (s.cam && !CAMS.includes(s.cam)) errors.push(`${where}: "cam" ต้องเป็น ${CAMS.join(', ')}`);
    [].concat(s.sfx || []).forEach((q) => { const n = String(q).split('@')[0]; if (!SOUNDS.includes(n)) errors.push(`${where}: ไม่มีเสียง "${n}" ใกล้เคียง: ${nearest(n, SOUNDS).join(', ')}`); });
    const chunks = String(s.say || '').split('|').map((x) => x.trim()).filter(Boolean);
    chunks.forEach((x) => { if (visibleLen(x) > 22) warnings.push(`${where}: คำบรรยายท่อน "${x}" ยาวไป ใส่ | แบ่งเพิ่ม`); });
    [].concat(s.hud || []).forEach((h) => { if (!h || !HUDS[h.type]) errors.push(`${where}: ไม่มี HUD "${h && h.type}" ใช้ได้: ${Object.keys(HUDS).join(', ')}`); });
    if (s.trans && !TRANS[s.trans]) errors.push(`${where}: ไม่มีทรานซิชัน "${s.trans}" ใช้ได้: ${Object.keys(TRANS).join(', ')}`);
    let focus = null;
    if (s.focus !== undefined) { focus = typeof s.focus === 'number' ? items[s.focus - 1] : items.find((it) => it.m === s.focus); if (!focus) errors.push(`${where}: "focus" ${s.focus} ไม่ตรงกับของในช็อตนี้`); }
    focus = focus || items.find((it) => MODELS[it.m].kind === 'person') || items.find((it) => !it.at.startsWith('sky')) || items[0] || null;
    const people = items.filter((it) => MODELS[it.m].kind === 'person').length;
    const view = s.view || (items.length === 1 && people === 1 && !panel && !s.title && !s.big && !s.map ? 'mid' : 'wide');
    return { ...s, i, items, fxs, chunks, focus, view, cam: s.cam || (i === 0 ? 'push' : 'drift') };
  });
  if (errors.length) return { errors, warnings };

  // เวลา
  if (timeline && timeline.shots && timeline.shots.length !== shots.length) errors.push(`เวลาเสียงมี ${timeline.shots.length} ช็อต แต่บทมี ${shots.length} ช็อต ให้รัน align.py หรือ voice.py ใหม่`);
  if (errors.length) return { errors, warnings };
  let at = 0.25;
  const caps = [];
  shots.forEach((s, i) => {
    const tl = timeline && timeline.shots && timeline.shots[i];
    let spans;
    const weights = s.chunks.map((x) => Math.max(2, visibleLen(x)));
    if (tl && tl.chunks && tl.chunks.length === s.chunks.length) spans = tl.chunks;
    else {
      const a = tl ? tl.t0 : at, b = tl ? tl.t1 : at + Math.max(1.1, weights.reduce((x, y) => x + y, 0) / 11.5);
      const total = weights.reduce((x, y) => x + y, 0); let p = a;
      spans = weights.map((w) => { const q = p + (b - a) * w / total; const r = [p, q]; p = q; return r; });
    }
    s.t0 = spans[0][0]; s.t1 = spans[spans.length - 1][1]; s.spans = spans;
    at = s.t1 + 0.22 + (s.pause || 0);
    spans.forEach(([a, b], k) => caps.push({ text: s.chunks[k], s: a, e: b, shot: i }));
  });
  caps.forEach((x, k) => { const n = caps[k + 1]; if (n && n.s - x.e < 0.5) x.e = n.s; else x.e += 0.25; });
  shots.forEach((s, i) => { s.start = i === 0 ? 0 : Math.max(shots[i - 1].start + 0.4, s.t0 - 0.14); });
  const total = timeline && timeline.total ? timeline.total : shots[shots.length - 1].t1 + 1.1 + (shots[shots.length - 1].pause || 0);
  shots.forEach((s, i) => { s.end = i + 1 < shots.length ? shots[i + 1].start : total; });
  shots.forEach((s, i) => {
    if (s.end - s.start > 6.5) warnings.push(`ช็อต ${i + 1}: ยาว ${(s.end - s.start).toFixed(1)} วินาที ภาพจะนิ่งนาน ควรแบ่งเป็นสองช็อต`);
    s.items.forEach((it) => {
      const m = MODELS[it.m];
      it.appear = it.on ? (s.spans[Math.min(s.spans.length, it.on) - 1] || [s.start])[0] : s.start + (it.delay || 0);
      if (it.on && it.delay) it.appear += it.delay;
      const panel_ = !!(s.card || s.bars || s.timeline || s.number);
      it.pos = place(it, m, it.at, panel_);
      // ตัวละครอยู่กับที่ ไม่เดินข้ามจอ และไม่สไลด์เข้าจากขอบ
      if (m.kind === 'person') { if (it.in === 'left' || it.in === 'right') it.in = 'fade'; if (it.pose === 'walk' || it.pose === 'run') it.pose = 'stand'; }
      else if (it.to) it.dest = place(it, m, it.to, panel_);
    });
  });
  return { errors, warnings, shots, caps, total };
}

// คำนวณตำแหน่งและขนาดของโมเดลในช่องที่กำหนด
function place(it, m, slot, panel_) {
  const [sx, sy0, u0, mw] = SLOTS[slot], low = panel_ && slot.startsWith('air'), sy = low ? 1100 : sy0, u = low ? u0 * 0.78 : u0, mult = it.s || 1, x = sx + (it.dx || 0), y = sy + (it.dy || 0);
  const box_ = boxOf(m, { pose: it.pose, text: it.text }), bw = box_[2] - box_[0], bh = box_[3] - box_[1];
  if (m.kind === 'person') {
    const s = u * (m.rel || 1) * mult / 320;
    // ช่องฉากหน้า: ล็อกใบหน้าให้อยู่เหนือคำบรรยาย ตัวล้นขอบล่างได้
    const fy = slot.startsWith('front') ? 1205 + 224 * s + (it.dy || 0) : y;
    return { x, y: fy, s, ox: x, oy: fy, face: [x, fy - 224 * s], head: 175 * s, top: fy - 330 * s * (m.rel < 0.9 ? 0.98 : 1), box: [x - 118 * s, fy - 330 * s, x + 118 * s, fy + 14 * s] };
  }
  let s = u * m.rel * mult / bh;
  s = Math.min(s, mw * mult / bw, 1300 * mult / bh);
  const cx = (box_[0] + box_[2]) / 2, cy = m.anchor === 'center' ? (box_[1] + box_[3]) / 2 : box_[3];
  // ของ (ไม่ใช่คน) ในช่องระดับพื้นต้องไม่จมอยู่ใต้คำบรรยาย
  let base = sy;
  if (GROUND.includes(slot)) { if (m.anchor === 'center') base = Math.min(sy, 1345 - bh * s / 2); else if (bh * s < 560) base = Math.min(sy, 1355); }
  const py = base + (it.dy || 0), ox = x - cx * s * (it.flip ? -1 : 1), oy = py - cy * s;
  const b = [x - bw * s / 2, oy + box_[1] * s, x + bw * s / 2, oy + box_[3] * s];
  const f = m.face || [0.5, 0.38], fxx = it.flip ? 1 - f[0] : f[0];
  return { x, y: py, s, ox, oy, face: [b[0] + (b[2] - b[0]) * fxx, b[1] + (b[3] - b[1]) * f[1]], head: (b[3] - b[1]) * 0.48, top: b[1], box: b };
}

// ---------- กล้อง ----------
function camera(sh, t) {
  const k = clamp((t - sh.start) / Math.max(0.5, sh.end - sh.start));
  const f = sh.focus ? sh.focus.pos : null;
  let z = 1, fx_ = 540, fy = 960, ax = 540, ay = 960;
  if (sh.view !== 'wide' && f) {
    if (sh.view === 'mid') { z = 1.2; fx_ = lerp(540, f.face[0], 0.72); fy = f.face[1]; ay = 780; }
    else { z = sh.view === 'close' ? clamp(600 / f.head, 1.3, 2.3) : clamp(840 / f.head, 1.7, 3); fx_ = f.face[0]; fy = f.face[1]; ay = sh.view === 'close' ? 850 : 880; }
  }
  const c = sh.cam;
  if (c === 'drift') z *= 1 + 0.055 * k;
  if (c === 'push') z *= 1 + 0.14 * ease(k);
  if (c === 'pull') z *= 1.17 - 0.15 * ease(k);
  if (c === 'left' || c === 'right') { z *= 1.14; fx_ += (c === 'left' ? 1 : -1) * (0.5 - ease(k)) * 130; }
  if (c === 'up' || c === 'down') { z *= 1.14; fy += (c === 'up' ? 1 : -1) * (0.5 - ease(k)) * 170; }
  // ไม่ให้กล้องหลุดขอบฉาก
  fx_ = clamp(fx_, -300 + ax / z, 1380 - (W - ax) / z); fy = clamp(fy, -500 + ay / z, 2220 - (H - ay) / z);
  let jx = 0, jy = 0;
  const age = t - sh.start, quake = sh.fxs.includes('shake') ? 1 : c === 'shake' ? Math.max(0, 1 - age / 0.7) : 0;
  if (quake) { jx = Math.sin(t * 61) * 17 * quake; jy = Math.cos(t * 47) * 14 * quake; if (z < 1.05) z = 1.05; }
  return { z, fx: fx_, fy, ax: ax + jx, ay: ay + jy };
}
const toScreen = (m, p) => [m.ax + (p[0] - m.fx) * m.z, m.ay + (p[1] - m.fy) * m.z];

// ---------- วาดโมเดลหนึ่งชิ้น ----------
function drawItem(c, sh, it, t, order) {
  const m = MODELS[it.m], age = t - it.appear;
  if (age < -0.001) return;
  let { ox, oy, s } = it.pos, alpha = (it.alpha ?? m.alpha ?? 1), scale = 1, rot = it.rot || 0;
  let pose = it.pose, face = m.kind === 'person' ? (it.pos.x > 620 ? -1 : 1) : 1;
  if (it.dest) {
    const a = it.appear + 0.15, b = Math.max(a + 0.6, sh.end - 0.25), k = ease(seg(t, a, b));
    ox = lerp(it.pos.ox, it.dest.ox, k); oy = lerp(it.pos.oy, it.dest.oy, k); s = lerp(it.pos.s, it.dest.s, k);
    if (k > 0 && k < 1) { if (m.kind === 'person' && pose !== 'run') pose = 'walk'; if (m.kind === 'person' && Math.abs(it.dest.x - it.pos.x) > 40) face = it.dest.x > it.pos.x ? 1 : -1; }
  }
  if (it.flip) face = -face;
  if (it.in) {
    const k = seg(t, it.appear, it.appear + (it.in === 'pop' ? 0.35 : 0.65));
    if (it.in === 'pop') scale = Math.max(0.01, back(k));
    if (it.in === 'rise') { oy += (1 - easeOut(k)) * 280; alpha *= clamp(k * 2.5); }
    if (it.in === 'left') ox -= (1 - easeOut(k)) * 900;
    if (it.in === 'right') ox += (1 - easeOut(k)) * 900;
    if (it.in === 'fade') alpha *= ease(k);
    if (it.in === 'drop') oy -= k < 0.72 ? (1 - (k / 0.72) ** 2) * 1300 : Math.sin((k - 0.72) / 0.28 * Math.PI) * 50;
  }
  const has = (f) => it.fx.includes(f), b = it.pos.box, midX = (b[0] + b[2]) / 2 + ox - it.pos.ox, midY = (b[1] + b[3]) / 2 + oy - it.pos.oy, bw = b[2] - b[0], bh = b[3] - b[1];
  if (has('shake')) ox += Math.sin(t * 47) * 11;
  if (has('float')) oy += Math.sin(t * 2.1 + order) * 22;
  if (has('pulse')) scale *= 1 + 0.045 * Math.sin(t * 5.4);
  if (has('ghost')) alpha *= 0.55;
  if (has('glow')) { C6.rays(c, midX, midY - bh * 0.18, t, 1); glow(c, midX, midY, Math.max(bw, bh) * 0.85, 'rgba(255,206,90,.6)'); }
  if (has('aura')) glow(c, midX, midY, Math.max(bw, bh) * 0.75, 'rgba(130,220,255,.65)', 0.75 + 0.25 * Math.sin(t * 4));
  const opts = { ...it, pose, face, seed: order * 1.7 + it.m.length, age };
  const paint = (g) => {
    g.save(); g.globalAlpha *= alpha;
    const pivotY = m.anchor === 'center' ? midY : oy + (m.kind === 'person' ? 0 : b[3] - it.pos.oy);
    if (scale !== 1 || rot) { g.translate(midX, pivotY); g.scale(scale, scale); g.rotate(rot); g.translate(-midX, -pivotY); }
    if (has('spin')) { g.translate(midX, midY); g.rotate(t * 0.9); g.translate(-midX, -midY); }
    g.translate(ox, oy); g.scale(s * (it.flip && m.kind !== 'person' ? -1 : 1), s);
    m.draw(g, t, opts); g.restore();
  };
  if (has('silhouette')) C5.layer(c, paint, 1, '#170a12', 0.93); else if (has('dim')) C5.layer(c, paint, 1, '#0a1024', 0.55);
  else if (STORY.flat || has('glow')) paint(c);
  else {
    // กรอบเผื่อของถือ/ท่าทางที่ยื่นออกนอกตัว
    const grow = Math.max(1, scale) * (rot || has('spin') || (it.in === 'pop') ? 1.35 : 1), mx = bw * 0.45 * grow + 40, my = bh * 0.3 * grow + 40;
    const ground = m.anchor !== 'center' && !it.at.startsWith('sky') && !it.at.startsWith('air') && !rot && !has('spin') && !it.in;
    D25.item(c, paint, [midX - bw / 2 - mx, midY - bh / 2 - my, midX + bw / 2 + mx, midY + bh / 2 + my], ground ? b[3] + oy - it.pos.oy : null, alpha);
  }
  const base = b[3] + oy - it.pos.oy;
  if (has('sparkle')) twinkle(c, t, order + 31, 9, midX - bw * 0.65, midY - bh * 0.62, bw * 1.3, bh * 1.1, 28);
  if (has('smoke')) C4.smoke(c, midX, base, t, 0.8, 14, bw * 0.9, order + 3);
  if (has('dust')) C4.dust(c, midX, base, t, 14, bw);
  if (has('ripples')) C2.ripples(c, midX, base - 12, bw * 0.55, t, 1);
  if (has('splash')) splash(c, midX, base - 20, (age % 1.6) / 1.1, bw * 0.6);
  if (has('fire')) for (let i = 0; i < 5; i++) flame(c, midX - bw * 0.4 + i * bw * 0.2, base - 4, bw / 430 * (i % 2 ? 1 : 1.35), t + i);
}

// ---------- ป้ายและแผง (พิกัดจอ) ----------
const appearAt = (sh, v) => (v && typeof v === 'object' && v.on ? (sh.spans[Math.min(sh.spans.length, v.on) - 1] || [sh.start])[0] : sh.start + 0.12);
const textOf = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v.text : v);
let PANEL_BOTTOM = 0;
function panel(c, y0, h, k) {
  PANEL_BOTTOM = Math.max(PANEL_BOTTOM, y0 + h);
  c.translate(540, y0 + h / 2); c.scale(0.9 + 0.1 * back(k), 0.9 + 0.1 * back(k)); c.translate(-540, -(y0 + h / 2)); c.globalAlpha = clamp(k * 3);
  P(c, box(70, y0, 940, h, 30), vgrad(c, y0, y0 + h, ['#fff9ea', '#f4e2b8']), { sa: 0.4, sy: 16 });
  c.strokeStyle = 'rgba(150,100,40,.45)'; c.lineWidth = 4; c.beginPath(); c.roundRect(90, y0 + 20, 900, h - 40, 20); c.stroke();
}
function overlays(c, sh, t, mat) {
  const at = (v) => seg(t, appearAt(sh, v), appearAt(sh, v) + 0.4);
  sh.items.forEach((it) => {
    if (!it.tag) return; const k = seg(t, it.appear + 0.25, it.appear + 0.6); if (k <= 0) return;
    const p = toScreen(mat, [(it.dest || it.pos).x, (it.dest || it.pos).top]);
    c.font = FONT(48, 700); const half = c.measureText(it.tag).width / 2 + 34;
    paperTag(c, clamp(p[0], half + 10, W - half - 10), clamp(p[1] - 40, 190, 1280), it.tag, 48, k);
  });
  if (sh.bubble) {
    const b = typeof sh.bubble === 'string' ? { text: sh.bubble } : sh.bubble, who = b.who ? sh.items[b.who - 1] : sh.focus, k = at(sh.bubble);
    if (k > 0 && who) {
      c.save(); c.font = FONT(54, 700); const rows = wrapText(c, b.text, 520), w = Math.max(...rows.map((r) => c.measureText(r).width)) + 80, h = rows.length * 78 + 46;
      const p = toScreen(mat, who.pos.face), top = toScreen(mat, [who.pos.x, who.pos.top]);
      const x = clamp(p[0], w / 2 + 30, W - w / 2 - 30), y = clamp(top[1] - h / 2 - 54, 130 + h / 2, 1200);
      c.translate(x, y); c.scale(back(k), back(k));
      P(c, (g) => { g.roundRect(-w / 2, -h / 2, w, h, 44); g.moveTo(-30, h / 2 - 4); g.lineTo(clamp(p[0] - x, -w / 3, w / 3), h / 2 + 52); g.lineTo(34, h / 2 - 4); }, '#fffdf8', { sa: 0.35 });
      c.fillStyle = '#2a1a10'; c.textAlign = 'center'; c.textBaseline = 'middle'; rows.forEach((r, i) => c.fillText(r, 0, (i - (rows.length - 1) / 2) * 78 + 3)); c.restore();
    }
  }
  if (sh.title) {
    const lines = [].concat(textOf(sh.title));
    lines.forEach((text, i) => { const k = seg(t, sh.start + 0.05 + i * 0.16, sh.start + 0.45 + i * 0.16); if (k <= 0) return; c.save(); c.translate(540, 270 + i * 138); c.scale(back(k), back(k)); fitFont(c, text, i ? 112 : 92, 960); outlined(c, text, 0, 0, i ? '#ffd83c' : '#ffffff', '#3a150a', 20); c.restore(); });
  }
  if (sh.label) { const k = at(sh.label); if (k > 0) { const text = textOf(sh.label); const size = fitFont(c, text, 62, 800); ribbon(c, 540, 320, text, size, k); } }
  if (sh.date) { const k = at(sh.date); if (k > 0) { c.font = FONT(58, 700); paperTag(c, 540, sh.label ? 470 : 320, textOf(sh.date), 58, k); } }
  if (sh.versus) {
    const k = at(sh.versus); if (k > 0) {
      [].concat(sh.versus.items || sh.versus).slice(0, 2).forEach((text, i) => { c.save(); c.translate(i ? 810 : 270, 330); c.scale(back(k), back(k)); const size = fitFont(c, text, 66, 380); const w = c.measureText(text).width + 70; P(c, box(-w / 2, -size, w, size * 2, 26), i ? '#2a6ac0' : '#c83a2c', { sa: 0.4 }); c.font = FONT(size); outlined(c, text, 0, 4, '#fff', '#1a0c08', 9); c.restore(); });
      c.save(); c.translate(540, 330); c.scale(back(k), back(k)); c.rotate(-0.1); P(c, ell(0, 0, 76, 76), '#ffd23c', { sa: 0.4 }); c.font = FONT(70); outlined(c, 'VS', 0, 5, '#fff', '#3a150a', 12); c.restore();
    }
  }
  if (sh.big) {
    const k = at(sh.big); if (k > 0) {
      const lines = [].concat(textOf(sh.big)); c.save(); c.translate(540, sh.label || sh.title ? 620 : 440); c.scale(back(k), back(k)); c.rotate(-0.06);
      c.font = FONT(120); let size = 120; const wide = Math.max(...lines.map((x) => c.measureText(x).width)); if (wide > 800) size = Math.floor(120 * 800 / wide);
      const rx = Math.min(520, Math.max(250, wide * size / 120 / 2 + 130)), ry = 110 + lines.length * size * 0.55;
      P(c, (g) => { for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14, d = i % 2 ? 0.8 : 1.06; g.lineTo(Math.cos(a) * rx * d, Math.sin(a) * ry * d); } g.closePath(); }, rgrad(c, 0, 0, 20, rx, ['#ffffff', '#fff0a8', '#ffb438']), { sa: 0.35, sy: 14 });
      c.font = FONT(size); lines.forEach((text, i) => outlined(c, text, 0, (i - (lines.length - 1) / 2) * size * 1.16 + 6, '#b8240f', '#fff6da', 14)); c.restore();
    }
  }
  if (sh.number) {
    const n = sh.number, k = at(n); if (k > 0) {
      const run = easeOut(seg(t, appearAt(sh, n), appearAt(sh, n) + (n.dur || 1.5))), from = n.from ?? 0, v = lerp(from, n.to, run), dec = n.decimals || 0;
      const text = (n.prefix || '') + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: n.group !== false });
      c.save(); panel(c, 200, 520, k);
      c.fillStyle = '#5a2c14'; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (n.label) { fitFont(c, n.label, 58, 820, 700); c.fillText(n.label, 540, 285); }
      fitFont(c, (n.prefix || '') + n.to.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: n.group !== false }), 230, 840); outlined(c, text, 540, 465, '#c8341c', '#fff2d0', 18);
      if (n.unit) { c.fillStyle = '#5a2c14'; fitFont(c, n.unit, 68, 820, 700); c.textAlign = 'center'; c.fillText(n.unit, 540, 638); }
      c.restore();
    }
  }
  if (sh.card) {
    const d = sh.card, k = at(d); if (k > 0) {
      c.save(); let size = 56, rows;
      const lay = () => { c.font = FONT(size, 700); rows = []; (d.lines || []).forEach((raw, j) => { const [text, color] = [].concat(raw); wrapText(c, text, 780).forEach((r, q) => rows.push({ r, color, j, first: q === 0 })); }); return (d.title ? 150 : 60) + rows.length * size * 1.55 + 40; };
      let h = lay(); while (h > 560 && size > 34) { size -= 3; h = lay(); }
      panel(c, 190, h, k); c.textBaseline = 'middle';
      if (d.title) { c.textAlign = 'center'; fitFont(c, d.title, 70, 820); c.fillStyle = '#b8301c'; c.fillText(d.title, 540, 278); line(c, [[200, 336], [880, 336]], 'rgba(184,48,28,.5)', 5); }
      c.textAlign = 'left'; const top = 190 + (d.title ? 190 : 82);
      rows.forEach((row, i) => { const show = seg(t, appearAt(sh, d) + 0.25 + row.j * (d.step ?? 0.45), appearAt(sh, d) + 0.55 + row.j * (d.step ?? 0.45)); if (show <= 0) return; c.globalAlpha = show; const y = top + i * size * 1.55; if (row.first) { c.beginPath(); c.arc(145, y, size * 0.17, 0, TAU); c.fillStyle = '#e8941c'; c.fill(); } c.font = FONT(size, 700); c.fillStyle = row.color === 'red' ? '#c82a18' : row.color === 'green' ? '#1c7a34' : row.color === 'blue' ? '#1c5aa8' : '#3a2214'; c.fillText(row.r, 185 + (1 - show) * 60, y + 3); });
      c.restore();
    }
  }
  if (sh.bars) {
    const d = sh.bars, k = at(d); if (k > 0) {
      const list = d.items || [], h = (d.title ? 150 : 60) + list.length * 118 + 30, top = 190 + (d.title ? 150 : 56), max = d.max || Math.max(...list.map((x) => x[1]), 1);
      c.save(); panel(c, 190, h, k); c.textBaseline = 'middle';
      if (d.title) { c.textAlign = 'center'; fitFont(c, d.title, 62, 840); c.fillStyle = '#5a2c14'; c.fillText(d.title, 540, 272); }
      list.forEach(([name, value, color], i) => {
        const grow = easeOut(seg(t, appearAt(sh, d) + 0.25 + i * 0.3, appearAt(sh, d) + 1.25 + i * 0.3)), y = top + i * 118 + 18;
        const val = `${Math.round(value * grow * 100) / 100 === value ? value.toLocaleString('en-US') : Math.round(value * grow).toLocaleString('en-US')}${d.unit ? ' ' + d.unit : ''}`;
        c.textAlign = 'left'; c.fillStyle = '#3a2214'; fitFont(c, name, 40, 560, 700); c.fillText(name, 120, y);
        c.textAlign = 'right'; fitFont(c, val, 40, 270); c.fillText(val, 955, y);
        P(c, box(120, y + 30, 840, 40, 20), 'rgba(120,80,40,.18)', { shadow: false });
        if (grow > 0.01) P(c, box(120, y + 30, Math.max(40, 840 * (value / max) * grow), 40, 20), color || ['#d8402c', '#2a8ac8', '#3aa85a', '#e8981c', '#8a5ac8'][i % 5], { sa: 0.2 });
      });
      c.restore();
    }
  }
  if (sh.timeline) {
    const d = sh.timeline, k = at(d); if (k > 0) {
      const pts = d.points || [], gap = Math.min(150, 480 / Math.max(1, pts.length - 1)), h = (pts.length - 1) * gap + 150;
      c.save(); panel(c, 190, h, k); c.textBaseline = 'middle';
      const run = easeOut(seg(t, appearAt(sh, d) + 0.2, appearAt(sh, d) + 1.2)), now = (d.now || pts.length) - 1;
      line(c, [[360, 265], [360, 265 + now * gap * run + 0.1]], '#d8402c', 12);
      if (now < pts.length - 1) line(c, [[360, 265 + now * gap], [360, 265 + (pts.length - 1) * gap]], 'rgba(120,80,40,.28)', 12);
      pts.forEach(([year, text], i) => { const y = 265 + i * gap, on = i === now; P(c, ell(360, y, on ? 28 : 18, on ? 28 : 18), i <= now ? '#d8402c' : '#c8b490', { sa: 0.25 }); if (on) { c.beginPath(); c.arc(360, y, 40 + Math.sin(t * 6) * 6, 0, TAU); c.strokeStyle = 'rgba(216,64,44,.6)'; c.lineWidth = 6; c.stroke(); } c.textAlign = 'right'; c.fillStyle = on ? '#b8281a' : '#5a3a20'; fitFont(c, String(year), on ? 52 : 44, 210); c.fillText(String(year), 300, y + 3); c.textAlign = 'left'; c.fillStyle = on ? '#2a1408' : '#6a5038'; fitFont(c, text, on ? 50 : 42, 520, 700); c.fillText(text, 420, y + 3); });
      c.restore();
    }
  }
  if (sh.stamp) { const k = seg(t, appearAt(sh, sh.stamp) + 0.1, appearAt(sh, sh.stamp) + 0.32); if (k > 0) { const text = textOf(sh.stamp); c.save(); c.translate(540, stampY(sh, mat)); c.rotate(-0.16); const sc = 2.4 - 1.4 * easeOut(k); c.scale(sc, sc); c.globalAlpha = clamp(k * 1.5); const size = fitFont(c, text, 130, 760); const w = c.measureText(text).width + 100; c.beginPath(); c.roundRect(-w / 2, -size * 0.95, w, size * 1.9, 26); c.fillStyle = 'rgba(255,244,226,.86)'; c.fill(); c.strokeStyle = '#c01c10'; c.lineWidth = 16; c.stroke(); c.fillStyle = '#c01c10'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 8); c.restore(); } }
}

// ตราประทับหลบใบหน้า: ถ้าหน้าใครอยู่แถวกลางจอ ให้ขึ้นไปเหนือหัว หรือถ้าไม่มีที่ ลงไปใต้คาง
function stampY(sh, mat) {
  const heads = sh.items.filter((it) => MODELS[it.m].kind === 'person' || MODELS[it.m].solemn).map((it) => { const pos = it.dest || it.pos, p = toScreen(mat, pos.face), r = pos.head * mat.z / 2; return [p[1] - r, p[1] + r]; });
  const free = (y) => heads.every(([a, b]) => b < y - 130 || a > y + 130);
  return [760, 600, 470, 340, 1180, 1250].find(free) ?? 430;
}

// หมุดและเส้นทางบนฉากแผนที่ (พิกัดโลก 0..1)
function mapLayer(c, sh, t) {
  const d = sh.map; if (!d) return;
  const at = (p) => [150 + p[0] * 780, 280 + p[1] * 980];
  const t0 = sh.start + 0.2;
  if (d.route && d.route.length > 1) {
    const pts = d.route.map(at), lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), total = lens.reduce((a, b) => a + b, 0);
    let left = total * ease(seg(t, t0 + 0.2, Math.max(t0 + 1, sh.end - 0.5))), head = pts[0];
    c.save(); c.setLineDash([30, 22]); c.lineCap = 'round';
    for (let i = 0; i < lens.length && left > 0; i++) { const k = Math.min(1, left / lens[i]), q = [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; line(c, [pts[i], q], 'rgba(60,14,6,.35)', 22); line(c, [pts[i], q], '#c8281a', 15); head = q; left -= lens[i]; }
    c.restore(); P(c, ell(head[0], head[1], 20, 20), '#ffd23c', { sa: 0.35 });
  }
  (d.pins || []).forEach(([x, y, name], i) => {
    const k = back(seg(t, t0 + i * 0.35, t0 + 0.4 + i * 0.35)); if (k <= 0) return;
    const [px, py] = at([x, y]); c.save(); c.translate(px, py); c.scale(k, k);
    c.fillStyle = 'rgba(40,16,6,.3)'; c.beginPath(); c.ellipse(0, 6, 30, 10, 0, 0, TAU); c.fill();
    P(c, (g) => { g.moveTo(0, 0); g.bezierCurveTo(-16, -34, -42, -52, -42, -86); g.arc(0, -86, 42, Math.PI, 0); g.bezierCurveTo(42, -52, 16, -34, 0, 0); }, vgrad(c, -128, 0, ['#ff6a4a', '#b01c10']), { sa: 0.4 });
    P(c, ell(0, -86, 16, 16), '#fff6e0', { shadow: false }); c.restore();
    if (name) paperTag(c, clamp(px, 190, 890), py + 62, name, 46, seg(t, t0 + 0.2 + i * 0.35, t0 + 0.55 + i * 0.35));
  });
}

// ---------- ประกอบภาพ ----------
const grain = canvas(W, H);
(() => {
  const g = grain.getContext('2d');
  const v = g.createRadialGradient(W / 2, H * 0.45, H * 0.28, W / 2, H * 0.5, H * 0.66); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,8,4,.4)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
})();

// SVG ที่ AI วาด: วาดหลังตัวละคร จะได้ไม่บังหน้า
const ART = {}, ART_AT = { left: [270, 1150], right: [810, 1150], center: [540, 1050], top: [540, 780] };
function drawArt(c, sh) {
  const img = sh.art && ART[sh.art.id]; if (!img) return;
  const [x, y] = ART_AT[sh.art.at] || ART_AT.right, k = 380 / Math.max(img.width, img.height), w = img.width * k, h = img.height * k;
  c.drawImage(img, x - w / 2, y - h / 2, w, h);
}
async function loadArt(art) {
  for (const id of Object.keys(ART)) delete ART[id];
  await Promise.all(Object.entries(art || {}).map(([id, svg]) => new Promise((done) => {
    const img = new Image(); img.onload = () => { ART[id] = img; done(); }; img.onerror = done; // วาดไม่ได้ = ข้าม ไม่ให้ทั้งเรื่องล้ม
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  })));
}

function scene(c, i, t, clean = false) {
  const sh = SHOTS[i], back_ = BGS[sh.bg], m = camera(sh, t), age = t - sh.start;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
  // ฉากหลังขยับตามกล้องน้อยกว่าของข้างหน้า ให้ดูมีระยะ
  c.save(); const D = 1, /* ฉากกับตัวละครขยับเท่ากัน เท้าไม่ไถล */ bz = 1 + (m.z - 1) * D;
  c.translate(540 + (m.ax - 540) * D, 960 + (m.ay - 960) * D); c.scale(bz, bz); c.translate(-(540 + (m.fx - 540) * D), -(960 + (m.fy - 960) * D));
  const sway = 0; // ไม่แกว่งชั้นภาพ ตัวละครจึงยืนติดพื้นฉาก
  c.translate(-sway * 0.55, 0);
  if (!STORY.flat && !sh.map && (sh.view === 'close' || sh.view === 'face')) D25.soft(c, (g) => back_.draw(g, t)); else back_.draw(c, t);
  mapLayer(c, sh, t); c.restore();
  sh.fxs.forEach((f) => { if (FX[f].under) FX[f].draw(c, t, age); });
  c.save(); c.translate(m.ax, m.ay); c.scale(m.z, m.z); c.translate(-m.fx, -m.fy);
  drawArt(c, sh);
  const depth = (it) => it.z ?? (it.at.startsWith('sky') ? -2000 + it.pos.y : it.at.startsWith('air') && MODELS[it.m].kind !== 'person' ? 1195 : it.pos.y);
  sh.items.map((it, k) => [it, k]).sort((a, b) => depth(a[0]) - depth(b[0])).forEach(([it, k]) => { c.save(); c.translate(sway * D25.factor(it.pos.y) / m.z, 0); drawItem(c, sh, it, t, k + 1); c.restore(); });
  c.restore();
  const light = sh.light ?? back_.light; if (light) lightShafts(c, t, '255,238,190', +light);
  const fg = sh.fg ?? back_.fg; if (fg && sh.view !== 'face') {
    c.save(); if (sway) { c.translate(540 + sway * 1.7, 960); c.scale(1.07, 1.07); c.translate(-540, -960); }
    typeof fg === 'function' ? fg(c, t) : foreground(c, typeof fg === 'string' ? fg : 'day', t); c.restore();
  }
  sh.fxs.forEach((f) => { if (!FX[f].under) { c.save(); FX[f].draw(c, t, age); c.restore(); } });
  if (!clean) { c.save(); overlays(c, sh, t, m); c.restore(); c.save(); drawHuds(c, sh, t, m, toScreen); c.restore(); }
}

function captions(c, t) {
  const cap = CAPS.find((x) => t >= x.s && t < x.e); if (!cap) return;
  const k = seg(t, cap.s, cap.s + 0.13), sc = 0.86 + 0.14 * back(k);
  c.save(); c.translate(540, STORY.captionY || CAP_Y); c.scale(sc, sc); c.globalAlpha = seg(t, cap.s, cap.s + 0.07);
  fitFont(c, cap.text, 68, 950); outlined(c, cap.text, 0, 0, '#fff', '#2a140c', 11);
  // คำสำคัญสีเหลือง ทับบนตำแหน่งเดิมในบรรทัด
  const key = SHOTS[cap.shot] && SHOTS[cap.shot].key, at = key ? cap.text.indexOf(key) : -1;
  if (at >= 0) { c.textAlign = 'left'; c.fillStyle = '#ffd83c'; c.fillText(key, c.measureText(cap.text.slice(0, at)).width - c.measureText(cap.text).width / 2, 0); }
  c.restore();
}
function brand(c) { if (!STORY.brand) return; c.save(); c.font = FONT(34, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = 'rgba(30,12,4,.6)'; c.fillStyle = 'rgba(255,255,255,.88)'; c.strokeText(STORY.brand, 540, 92); c.fillText(STORY.brand, 540, 92); c.restore(); }

function draw(t) {
  t = clamp(t, 0, DUR - 0.001);
  let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].start) i++;
  const since = t - SHOTS[i].start;
  const tr = TRANS[SHOTS[i].trans], trDur = tr ? Math.min(tr.dur, (SHOTS[i].end - SHOTS[i].start) * 0.6) : 0;
  if (tr && since < trDur) {
    // ช็อตแรกเปิดจากจอดำ
    if (i > 0) scene(px, i - 1, t); else { px.setTransform(1, 0, 0, 1, 0, 0); px.globalAlpha = 1; px.fillStyle = '#000'; px.fillRect(0, 0, W, H); }
    scene(bx, i, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, W, H);
    ctx.save(); tr.draw(ctx, prevBuf, buf, clamp(since / trDur)); ctx.restore();
  } else if (!tr && i > 0 && since < FADE && !SHOTS[i].cut) {
    scene(ctx, i - 1, t); scene(bx, i, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = ease(since / FADE); ctx.drawImage(buf, 0, 0); ctx.globalAlpha = 1;
  } else scene(ctx, i, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(grain, 0, 0);
  brand(ctx); captions(ctx, t);
}

function drawCover() {
  const o = STORY.cover || {}, i = clamp((o.shot || 1) - 1, 0, SHOTS.length - 1), sh = SHOTS[i];
  const t = lerp(sh.start, sh.end, o.at ?? 0.85);
  scene(ctx, i, t, true); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(grain, 0, 0);
  const lines = [].concat(o.title || STORY.title || []);
  ctx.fillStyle = vgrad(ctx, 0, 760, ['rgba(10,4,2,.62)', 'rgba(10,4,2,0)']); ctx.fillRect(0, 0, W, 760);
  lines.forEach((text, k) => { const size = fitFont(ctx, text, k ? 170 : 120, 990); outlined(ctx, text, 540, 300 + k * 190 - (size < 100 ? 10 : 0), k ? '#ffd83c' : '#ffffff', '#3a150a', 26); });
  if (o.tag) { const size = fitFont(ctx, o.tag, 62, 780); ribbon(ctx, 540, 1560, o.tag, size, 1); }
  brand(ctx);
}

// ---------- ตรวจภาพ ----------
const thumb = canvas(W, H);
function shrink(scale, q) {
  if (scale === 1) return cv.toDataURL('image/jpeg', q);
  thumb.width = Math.round(W * scale / 2) * 2; thumb.height = Math.round(H * scale / 2) * 2;
  const g = thumb.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL('image/jpeg', q);
}
// ใบหน้าถูกบัง ตกขอบ หรือซ้อนกัน และเฟรมมืดผิดปกติ
function audit() {
  const issues = [];
  SHOTS.forEach((sh) => {
    const t = lerp(sh.start, sh.end, 0.8), m = camera(sh, t), heads = [];
    PANEL_BOTTOM = 0; draw(t);
    const small = canvas(54, 96), g = small.getContext('2d'); g.drawImage(cv, 0, 0, 54, 96);
    const px = g.getImageData(0, 0, 54, 96).data; let sum = 0; for (let i = 0; i < px.length; i += 4) sum += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
    if (sum / (px.length / 4) < 14 && !sh.fxs.includes('dark')) issues.push(`ช็อต ${sh.i + 1}: ภาพเกือบดำทั้งเฟรม`);
    sh.items.forEach((it) => {
      const md = MODELS[it.m]; if (md.kind !== 'person' && !md.solemn) return;
      const pos = it.dest || it.pos, p = toScreen(m, pos.face), r = pos.head * m.z / 2, name = `ช็อต ${sh.i + 1}: ${it.m}`;
      if (p[0] < r * 0.35 || p[0] > W - r * 0.35 || p[1] < r * 0.4 || p[1] > H - r) issues.push(`${name} ใบหน้าตกขอบจอ (ลอง "view": "wide" หรือเปลี่ยน "at")`);
      else if (p[1] + r * 0.45 > (STORY.captionY || CAP_Y) - 70 && p[1] - r * 0.45 < (STORY.captionY || CAP_Y) + 70) issues.push(`${name} ใบหน้าอยู่ใต้คำบรรยาย (เลื่อนขึ้นด้วย "dy" หรือเปลี่ยน "at"/"view")`);
      else if (PANEL_BOTTOM && p[1] - r * 0.5 < PANEL_BOTTOM) issues.push(`${name} แผงข้อความบังใบหน้า (ลดจำนวนบรรทัด ย้ายคนไปช่องล่าง หรือย่อด้วย "s")`);
      heads.forEach((h) => { if (Math.hypot(h.p[0] - p[0], h.p[1] - p[1]) < (h.r + r) * 0.55) issues.push(`${name} ซ้อนกับ ${h.m} (กำหนด "at" ให้ห่างกัน)`); });
      heads.push({ p, r, m: it.m });
    });
  });
  return issues;
}
function sheet(first, count, cols = 6) {
  const list = SHOTS.slice(first, first + count), tw = 270, th = 480, rows = Math.ceil(list.length / cols), out = canvas(cols * (tw + 6) + 6, rows * (th + 62) + 6), g = out.getContext('2d');
  g.fillStyle = '#1c1f26'; g.fillRect(0, 0, out.width, out.height);
  list.forEach((sh, k) => {
    const x = 6 + (k % cols) * (tw + 6), y = 6 + Math.floor(k / cols) * (th + 62);
    draw(lerp(sh.start, sh.end, 0.8)); g.drawImage(cv, x, y, tw, th);
    g.fillStyle = '#ffd83c'; g.font = FONT(22); g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText(`ช็อต ${sh.i + 1} · ${sh.start.toFixed(1)}–${sh.end.toFixed(1)} วิ`, x + 4, y + th + 4);
    g.fillStyle = '#e8e4dc'; g.font = FONT(19, 700); wrapText(g, sh.chunks.join(' '), tw - 8).slice(0, 1).forEach((r) => g.fillText(r, x + 4, y + th + 32));
  });
  return out.toDataURL('image/jpeg', 0.84);
}
// ลายเซ็นของช่วงภาพ ใช้ดูว่าท่อนวิดีโอเดิมยังใช้ได้ไหม
function signature(a, b) {
  const used = SHOTS.filter((s, i) => s.start < b + 1 && s.end > a - 1);
  return JSON.stringify([used, CAPS.filter((x) => x.s < b && x.e > a), STORY.brand || '', STORY.captionY || 0]);
}

// ---------- เสียงประกอบตามภาพ ----------
function cueList() {
  const cues = [], amb = [];
  SHOTS.forEach((sh, i) => {
    const add = (k, t, gain = 1) => cues.push({ k, t: +clamp(t, 0, DUR - 0.05).toFixed(3), gain });
    const auto = STORY.sfx !== false && sh.sfx === undefined;
    if (auto) {
      if (TRANS[sh.trans]) { if (TRANS[sh.trans].sound) add(TRANS[sh.trans].sound, sh.start + 0.05, 0.8); }
      else if (i > 0 && sh.bg !== SHOTS[i - 1].bg) add('whoosh', sh.start - 0.12, 0.8);
      [].concat(sh.hud || []).slice(0, 2).forEach((h, k) => { if (HUDS[h.type]) add(HUDS[h.type].sound, sh.start + 0.2 + k * 0.35, 0.7); });
      if (sh.label) add('chime', appearAt(sh, sh.label), 0.8);
      ['big', 'card', 'bars', 'versus', 'date', 'bubble', 'timeline', 'title'].forEach((k) => { if (sh[k]) add('pop', appearAt(sh, sh[k]), 0.9); });
      if (sh.number) { add('riser', appearAt(sh, sh.number), 0.7); add('chime', appearAt(sh, sh.number) + (sh.number.dur || 1.5), 0.9); }
      if (sh.stamp) add('thud', appearAt(sh, sh.stamp) + 0.2, 1.2);
      if (sh.map && sh.map.pins) sh.map.pins.forEach((_, k) => add('pop', sh.start + 0.25 + k * 0.35, 0.7));
      sh.items.forEach((it) => { if (it.in === 'pop') add('pop', it.appear, 0.8); if (it.in === 'drop') add('thud', it.appear + 0.46); if (it.in === 'left' || it.in === 'right') add('whoosh', it.appear, 0.7); if (it.fx.includes('splash')) add('splash', it.appear + 0.05); if (it.fx.includes('glow')) add('shine', it.appear + 0.15, 0.8); });
      sh.fxs.forEach((f) => (FX[f].hits || []).forEach(([k, d]) => { if (sh.start + d < sh.end) add(k, sh.start + d); }));
    }
    [].concat(sh.sfx || []).forEach((q) => { const [k, when] = String(q).split('@'); let t = sh.start + 0.1; if (when) t = when.startsWith('end') ? sh.end + parseFloat(when.slice(3) || '0') : sh.start + parseFloat(when); add(k, t); });
    const beds = new Set([sh.amb, ...sh.fxs.map((f) => FX[f].amb), /^(riverside|beach|waterfall|harbor|swamp|island|floating_market)_/.test(sh.bg) ? 'water' : null, /^underwater/.test(sh.bg) ? 'water' : null, /(forest|flower_field|village|paddy|temple_yard)_night/.test(sh.bg) ? 'night' : null, /^space_/.test(sh.bg) ? 'space' : null].filter((x) => x && x !== 'none'));
    if (STORY.amb !== 'none' && sh.amb !== 'none') beds.forEach((k) => { const last = amb.find((a) => a.k === k && Math.abs(a.t + a.d - sh.start) < 0.05); if (last) last.d = +(sh.end - last.t).toFixed(3); else amb.push({ k, t: +sh.start.toFixed(3), d: +(sh.end - sh.start).toFixed(3) }); });
  });
  return { cues, amb };
}
function musicPlan() {
  const plan = [];
  SHOTS.forEach((sh) => { const mood = sh.music || (STORY.music && STORY.music !== 'auto' ? STORY.music : BGS[sh.bg].music) || 'calm'; const last = plan[plan.length - 1]; if (STORY.music && STORY.music !== 'auto' && !sh.music && last) { last.end = sh.end; return; } if (last && last.mood === mood) last.end = sh.end; else plan.push({ mood, start: sh.start, end: sh.end }); });
  return plan;
}

window.OP = {
  async load(story, timeline) {
    try {
      const r = compile(story, timeline || null);
      if (r.errors.length) return { errors: r.errors, warnings: r.warnings };
      await loadArt(story.art);
      STORY = story; SHOTS = r.shots; CAPS = r.caps; DUR = r.total;
      return { errors: [], warnings: r.warnings, duration: DUR, shots: SHOTS.length };
    } catch (e) { return { errors: [String(e.stack || e)], warnings: [] }; }
  },
  draw, audit, sheet, signature,
  frame: (t, q = 0.92, scale = 1) => { draw(t); return shrink(scale, q); },
  still: (i, frac = 0.75) => { const s = SHOTS[i]; return OP.frame(lerp(s.start, s.end, frac), 0.86); },
  cover: (q = 0.93) => { drawCover(); return cv.toDataURL('image/jpeg', q); },
  duration: () => DUR,
  shots: () => SHOTS.map((s) => ({ n: s.i + 1, start: s.start, end: s.end, t0: s.t0, t1: s.t1, say: s.chunks.join(' '), bg: s.bg })),
  captions: () => CAPS,
  sound: () => ({ duration: DUR, ...cueList(), music: musicPlan() }),
};

window.ready = (async () => {
  for (const [file, family_, weight] of [['Prompt-Thai-700.woff2', 'Prompt', '700'], ['Prompt-Thai-800.woff2', 'Prompt', '800'], ['Kanit-Bold.ttf', 'Kanit', '700'], ['Kanit-ExtraBold.ttf', 'Kanit', '800']]) {
    const f = new FontFace(family_, `url(fonts/${file})`, { weight }); document.fonts.add(await f.load());
  }
  return true;
})();
