// NOAR Brain — ค้นความรู้จากคลังไฟล์เดียว (pure ESM, ไม่มี dependency)
//  * ค้นด้วย "คำ" ภาษาไทย (Intl.Segmenter) ไม่ใช้ n-gram ที่จับได้ทุกอย่าง
//  * การ์ดกำกับ (craft) จับคู่ด้วย cue ที่ต้องตรงขอบคำ และไม่นับเมื่อมีคำปฏิเสธนำหน้า
//  * formatBrainContext ใส่ทีละรายการทั้งก้อน แล้วรายงานเฉพาะ id ที่เข้า prompt จริง (ไม่ตัดกลางคัน)

export const BRAIN_FILE = 'noar-brain.json';

const STOP = new Set(['the', 'and', 'ที่', 'ใน', 'ของ', 'และ', 'เป็น', 'มี', 'ได้', 'ให้', 'ว่า', 'จะ', 'ไม่', 'กับ', 'การ', 'ความ', 'คน', 'แล้ว', 'ก็', 'มา', 'ไป', 'อยู่', 'หนึ่ง', 'นี้', 'นั้น', 'ถ้า', 'เลย', 'อย่า', 'ซึ่ง', 'จาก', 'ต้อง', 'ใช้']);
const segmenter = new Intl.Segmenter('th', { granularity: 'word' });
const norm = (s) => String(s || '').normalize('NFC').toLowerCase();

export function tokenize(text) {
  const out = new Set();
  for (const p of segmenter.segment(norm(text))) if (p.isWordLike && p.segment.length >= 2 && !STOP.has(p.segment)) out.add(p.segment);
  return out;
}

/** ขยายคำค้น: โจทย์สั้นๆ เช่น “หนีแฟนเที่ยว” แทบไม่ตรงคำในคลัง จึงเติมแนวคิดที่เกี่ยวข้อง */
const EXPAND = [
  [/แฟน|คู่รัก|สามี|ภรรยา|เมีย|ผัว/, 'ความสัมพันธ์ คู่รัก หึง งอน จับผิด ไว้ใจ'],
  [/หนี|แอบ|โกหก|ปิดบัง/, 'โกหก ปิดบัง ข้อแก้ตัว จับได้ หลักฐาน ความลับ'],
  [/เที่ยว|ปาร์ตี้|ผับ/, 'เพื่อน กลางคืน โทรศัพท์ ข้อความ รูปถ่าย ตำแหน่ง'],
  [/เงิน|หนี้|จน|รวย|หวย/, 'เงิน หนี้ ครอบครัว ความกดดัน การตัดสินใจ'],
  [/ผี|หลอน|ลึกลับ|คืน/, 'ความกลัว ความเงียบ เงา เสียง ความมืด'],
  [/งาน|หัวหน้า|ออฟฟิศ|บริษัท/, 'ออฟฟิศ หัวหน้า เพื่อนร่วมงาน ประชุม ความกดดัน'],
  [/แม่|พ่อ|ลูก|ครอบครัว|ยาย|ตา/, 'ครอบครัว ความผูกพัน ความรู้สึกผิด ความทรงจำ'],
];
export const expandQuery = (text) => [text, ...EXPAND.filter(([re]) => re.test(text)).map(([, more]) => more)].join(' ');

/** ตำแหน่งขอบคำของข้อความ ใช้กัน cue ไปจับกลางคำอื่น (เช่น "ตา" ใน "ตาม") */
function boundaries(s) {
  const b = new Set([0, s.length]);
  for (const p of segmenter.segment(s)) b.add(p.index);
  return b;
}

/** คืน cue ของการ์ดที่พบในข้อความ (ยาวสุดก่อน) */
export function matchCues(text, cards) {
  const s = norm(text);
  const b = boundaries(s);
  const hits = [];
  for (const card of cards) {
    let best = '';
    for (const cue of card.cues) {
      const c = norm(cue);
      for (let i = s.indexOf(c); i >= 0; i = s.indexOf(c, i + 1)) {
        if (!b.has(i) || !b.has(i + c.length) || /(ไม่|อย่า|ไม่ได้|หาย)\s*$/.test(s.slice(0, i))) continue;
        if (c.length > best.length) best = c;
        break;
      }
    }
    if (best) hits.push({ card, cue: best });
  }
  return hits.sort((x, y) => y.cue.length - x.cue.length || x.card.id.localeCompare(y.card.id));
}

const CONTRACT = new Set(['S00', 'S01', 'S19', 'S20', 'S23', 'S24']); // กติการะบบ: prompt หลักมีอยู่แล้ว
// ข้อมูลถูกเตรียมไว้ล่วงหน้าโดย scripts/split-brain.mjs จึงไม่ต้องตัดคำทั้งคลังตอนรัน
export const BRAIN_PARTS = ['base', 'expansion', 'banks', 'v2', 'v3'];
const section = ({ rows, post }, wrap, partial = false) => ({ list: rows.map((r, i) => ({ ...wrap(r), i })), post: new Map(Object.entries(post)), partial });

function index([base, expansion, banks, v2, v3]) {
  return {
    data: { meta: base.meta, craft: base.craft, v3: v3.data },
    v3Words: v3.words,
    expansion: section(expansion, (e) => ({ e }), true),
    principles: section(base.principles, (s) => ({ s })),
    doctrine: section(base.doctrine, (d) => ({ d })),
    v2: section(v2, (e) => ({ e })),
    banks: Object.fromEntries(Object.entries(banks).map(([k, v]) => [k, section(v, (r) => ({ r }))])),
  };
}

export function createBrain(fetchJson) {
  let cache = null;
  const load = async () => (cache ??= index(await Promise.all(BRAIN_PARTS.map((n) => fetchJson(n + '.json')))));
  return {
    load,
    cards: async () => (await load()).data.craft,
    stats: async () => (await load()).data.meta,
    retrieve: async (req, options = {}) => retrieve(await load(), req, options),
  };
}

const PROFILE = {
  think: { craft: [['psy', 'rel', 'emo'], 8], expansion: [['story_structure', 'relationship_dynamics', 'human_emotion'], 6], perCat: 2, principles: 3, v2: 3, scenarios: 3, banks: 0, doctrine: 2 },
  create: { craft: [['prop', 'psy', 'emo', 'rel', 'dlg', 'dir'], 18], expansion: [['dialogue_subtext', 'relationship_dynamics', 'human_emotion', 'story_structure', 'cinematography', 'environment_life', 'prop_story_mechanics', 'fx_direction', 'hud_direction'], 18], perCat: 3, principles: 5, v2: 6, scenarios: 5, banks: 2, doctrine: 3 },
  critique: { craft: [['dir', 'dlg', 'psy', 'emo'], 10], expansion: [['dialogue_subtext', 'story_structure'], 6], perCat: 3, principles: 4, v2: 3, scenarios: 0, banks: 0, doctrine: 1 },
  visual: { craft: [['cam', 'dir', 'fx'], 8], expansion: [['cinematography', 'environment_life', 'prop_story_mechanics', 'fx_direction', 'hud_direction'], 10], perCat: 2, principles: 1, v2: 2, scenarios: 0, banks: 3, doctrine: 1 },
  // สำรวจคลังแบบกว้าง: ใช้เมื่อ AI เสนอคำถามความรู้ที่ยังขาดเอง
  explore: { perCat: 3, craft: [['psy', 'rel', 'emo', 'dlg', 'dir', 'prop', 'cam', 'fx', 'hud'], 18], expansion: [['dialogue_subtext', 'relationship_dynamics', 'human_emotion', 'story_structure', 'cinematography', 'environment_life', 'prop_story_mechanics', 'fx_direction', 'hud_direction'], 18], principles: 8, v2: 8, scenarios: 6, banks: 5, doctrine: 9 },
};

function docsWith({ post, partial }, w) {
  if (!partial) return new Set(post.get(w));
  const out = new Set();
  for (const [token, ids] of post) if (token.includes(w)) for (const i of ids) out.add(i);
  return out;
}

function rank(sec, qt, filter = () => true) {
  const pool = sec.list.filter(filter);
  const scores = new Float64Array(sec.list.length);
  const inPool = new Uint8Array(sec.list.length);
  for (const x of pool) inPool[x.i] = 1;
  // คำที่พบน้อยในคลังบอกความตรงโจทย์ได้ดีกว่าคำทั่วไป (IDF)
  for (const w of qt) {
    const ids = [...docsWith(sec, w)].filter((i) => inPool[i]);
    const add = Math.log(1 + pool.length / (1 + ids.length)) * (w.length >= 4 ? 2 : 1);
    for (const i of ids) scores[i] += add;
  }
  return pool.map((x) => ({ ...x, score: scores[x.i] })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || Number(a.e?.priority ?? 99) - Number(b.e?.priority ?? 99));
}

function retrieve(ix, request, options) {
  const t0 = Date.now();
  const stage = options.stage === 'qa' || options.stage === 'revise' ? 'critique' : options.stage || 'create';
  const p = { ...PROFILE[stage], ...options };
  const text = [request.prompt, request.genre, request.setting, request.mood, ...(request.props || [])].filter(Boolean).join(' ');
  const query = expandQuery(text);
  const qt = tokenize(query);
  const used = { craft: [], expansion: [], principles: [], v2: [], scenarios: [], banks: [], doctrine: [] };

  const [cats, nCraft] = p.craft;
  const hits = matchCues(query, ix.data.craft.filter((c) => cats.includes(c.cat)));
  used.craft = hits.slice(0, nCraft).map((h) => ({ ...h.card, cue: h.cue }));
  // การ์ดกำกับพื้นฐานใช้ได้ทุกเรื่อง เติมให้ครบเมื่อโจทย์ไม่ตรง cue
  for (const c of ix.data.craft) if (used.craft.length < nCraft && c.cat === 'dir' && cats.includes('dir') && !used.craft.some((u) => u.id === c.id)) used.craft.push({ ...c, cue: '*' });

  const [xc, nX] = p.expansion;
  const perCat = new Map();
  const perCatMax = p.perCat ?? 1;
  for (const { e, score } of rank(ix.expansion, qt, (x) => xc.includes(x.e.category))) {
    if (used.expansion.length >= nX) break;
    if ((perCat.get(e.category) ?? 0) >= perCatMax) continue;
    perCat.set(e.category, (perCat.get(e.category) ?? 0) + 1);
    used.expansion.push({ ...e, score });
  }
  const pinned = stage === 'critique' ? ['S21', 'S22'] : [];
  used.principles = [
    ...ix.principles.list.filter((x) => pinned.includes(x.s.id)),
    ...rank(ix.principles, qt, (x) => !pinned.includes(x.s.id)),
  ].slice(0, p.principles).map(({ s }) => ({ id: s.id, title: s.title, text: s.text }));
  used.v2 = rank(ix.v2, qt).slice(0, p.v2).map(({ e }) => ({ id: e.id, skill: e.skill, text: [e.f.DEFINITION, e.f.AVOID].filter(Boolean).join(' ') }));
  used.doctrine = rank(ix.doctrine, qt).slice(0, p.doctrine).map(({ d }) => d);
  used.scenarios = p.scenarios ? scenarios(ix.data.v3, ix.v3Words, qt, p.scenarios) : [];
  if (p.banks) {
    const kinds = stage === 'explore' || stage === 'create' ? ['recipe', 'shot', 'prop', 'environment', 'dramatic'] : ['shot', 'dramatic'];
    for (const kind of kinds) {
      if (!ix.banks[kind]) continue;
      for (const top of rank(ix.banks[kind], qt).slice(0, p.banks)) used.banks.push({ id: `${kind.toUpperCase()}-${String(top.r.n).padStart(5, '0')}`, kind, tags: top.r.tags, text: (top.r.body || []).join(' ') });
    }
  }
  const total = Object.values(used).reduce((a, v) => a + v.length, 0);
  return { used, summary: { total, ms: Date.now() - t0, matchedPrompt: hits.length > 0 || used.expansion.length > 0 } };
}

/** เมล็ดสถานการณ์ V3: เอาเฉพาะแถวที่ตรงโจทย์จริง และต่างแกนขัดแย้งกัน ไม่ตรง = ไม่ใส่ */
function scenarios(v3, words, qt, n) {
  const col = Object.fromEntries(v3.fields.map((f, i) => [f, i]));
  const scores = {};
  for (const f of ['setting', 'trigger', 'conflict_detail', 'prop', 'emotion']) {
    scores[f] = words[f].map((tokens) => { let s = 0; for (const w of tokens) if (qt.has(w)) s++; return s; });
  }
  const cands = [];
  for (let i = 0; i < v3.rows.length; i++) {
    let sc = 0;
    for (const f in scores) sc += scores[f][v3.rows[i][col[f]]];
    if (sc >= 2) cands.push({ i, sc: sc + ((i * 7919) % 997) / 10000 });
  }
  cands.sort((a, b) => b.sc - a.sc);
  const out = [], seen = new Set();
  for (const c of cands) {
    if (out.length >= n) break;
    const r = v3.rows[c.i];
    if (seen.has(r[col.conflict])) continue;
    seen.add(r[col.conflict]);
    const rec = { id: 'NOAR-SIM-' + String(c.i + 1).padStart(5, '0') };
    for (const f of v3.fields) rec[f] = v3.vocab[f][r[col[f]]];
    out.push(rec);
  }
  return out;
}

const one = (s, max) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > max ? t.slice(0, max) + '…' : t; };

/** คืน { text, ids }: ids = รายการที่อยู่ใน text จริง */
export function formatBrainContext(result, { maxChars = 2800 } = {}) {
  const u = result.used;
  const groups = [
    ['การ์ดที่ต้องนำไปใช้ (ทำ/เลี่ยง)', u.craft.map((c) => [c.id, `${c.name}: ${c.do} / เลี่ยง: ${c.avoid}`])],
    ['เทคนิคเสริม', u.expansion.map((e) => [e.id, one(`${e.trigger}: ${e.execution.split(/\s(?:เวอร์ชัน|รูปแบบ|วิธี|ตัวอย่าง)/)[0]}`, 220)])],
    ['หลักการ', u.principles.map((p) => [p.id, one(`${p.title}: ${p.text}`, 380)])],
    ['ทักษะ', [...u.v2.map((e) => [e.id, one(`${e.skill}: ${e.text}`, 220)]), ...u.doctrine.map((d) => [d.id, one(`${d.title}: ${d.text}`, 300)])]],
    ['เมล็ดสถานการณ์ (ดัดแปลงได้ ไม่บังคับ)', u.scenarios.map((s) => [s.id, `${s.setting}; ${s.trigger}; ${s.conflict_detail}; พร็อพ ${s.prop} (${s.prop_function})`])],
    ['ตัวช่วยกำกับ', u.banks.map((b) => [b.id, one(b.text, 220)])],
  ];
  let text = '[NOAR BRAIN] ความรู้สำหรับเรื่องนี้ ห้ามคัดลอกข้อความหรือรหัสลงในผลลัพธ์ ห้ามขัดกับ schema';
  const ids = [];
  for (const [title, items] of groups) {
    let head = `\n${title}:`;
    for (const [id, body] of items) {
      const line = `${head}\n• ${body}`;
      if (text.length + line.length > maxChars) continue;
      text += line;
      head = '';
      ids.push(id);
    }
  }
  return { text, ids };
}
