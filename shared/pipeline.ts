import { proceduralBg } from './vector-fallback'
import { normalizePreset } from './style-presets'
// OUTPUT G: backward-compatible production contract from GLM Director to DeepSeek Vector Producer.
// v2 adds explicit G1-G6 sections while retaining v1 aliases consumed by the existing renderer.
export interface GCharacter {
  id: string; name: string; role: string; look: string;
  species?: string; age?: string; genderPresentation?: string; bodyShape?: string; height?: string;
  face?: string; hair?: string; outfit?: string; accessories?: string[];
  mainColors?: string[]; secondaryColors?: string[]; personality?: string[];
  expressions?: string[]; movementStyle?: string; silhouette?: string; continuityRules?: string[];
}
/** สถานที่ 1 แห่ง = พื้นหลัง 1 ภาพ (bg id ตายตัว DeepSeek ต้องวาดให้ครบ และทุกช็อตของสถานที่นี้ใช้ภาพนี้) */
export interface GLocation { bg: string; id?: string; name: string; mustShow?: string; light?: string; people?: string }
export const MAX_BG = 5 // DeepSeek วาดพื้นหลังได้คุ้มสุดไม่เกินนี้ต่อเรื่อง (เกินแล้วฉากที่เหลือใช้ภาพของฉากก่อนหน้า)
export interface GShot {
  id: string; scene: string; narration: string; characterIds: string[];
  sceneId?: string; bg?: string; narrationRef?: string; background?: string; props?: string[];
  action?: string; pose?: string; emotion?: string; camera?: string; cameraMovement?: string;
  composition?: string; lighting?: string; atmosphere?: string; visualEffects?: string[];
  hud?: string; cards?: string[]; assets?: string[]; transition?: string; importantVisualEvents?: string[];
  atText?: string[]; appearAtText?: string[]; holdAfter?: number;
}
export interface OutputG {
  version: 1 | 2;
  assets?: { id: string; draw: string }[]
  g1: {
    title: string; genre: string; aspectRatio: '9:16'; resolution: '1080x1920'; estimatedSec: number; timing: 'estimate';
    projectId?: string; mode?: 'STORY' | 'EXPLAINER' | 'MIX'; targetAudience?: string;
    emotionalDirection?: string; visualStyle?: string; stylePreset?: string;
    colorPalette?: string[]; lightingDirection?: string; cameraLanguage?: string;
    narrativeStructure?: string[]; pacingStrategy?: string; endingType?: string;
    artDirection?: string; globalConstraints?: string[];
    locations?: GLocation[];
  };
  g2: GCharacter[];
  g3g4: GShot[];
  g5: null | { mood?: string; bpm?: number; key?: string; mode?: string; structure?: string[]; ambient?: string[]; sfx?: string[]; audioCues?: string[]; duckingIntent?: string };
  g6: string[];
  // Explicit section aliases make the package self-describing for newer producers.
  g3?: { narration: Array<{ shotId: string; text: string; speaker: string; emotion: string; durationEstimate: number }> };
  g4?: { scenes: Array<{ sceneId: string; shots: GShot[] }> };
}
export interface SourceShot { scene?: string; say: string; who?: string; action?: string; pose?: string; emotion?: string; camera?: string; composition?: string; lighting?: string; atText?: string[]; appearAtText?: string[]; holdAfter?: number }

export function buildOutputG(
  meta: { title: string; genre: string; mode?: 'STORY' | 'EXPLAINER' | 'MIX'; targetAudience?: string; visualStyle?: string; stylePreset?: string; brief?: string; emotionalDirection?: string; colorPalette?: string[]; lightingDirection?: string; cameraLanguage?: string; narrativeStructure?: string[]; pacingStrategy?: string; endingType?: string; soundDesign?: OutputG['g5']; locations?: { id: string; name: string; props?: string; light?: string; crowd?: string }[] },
  characters: { name: string; role: string; look?: string; species?: string; age?: string; genderPresentation?: string; bodyShape?: string; height?: string; face?: string; hair?: string; outfit?: string; accessories?: string[]; mainColors?: string[]; personality?: string[]; expressions?: string[]; movementStyle?: string; silhouette?: string }[], script: SourceShot[],
): OutputG {
  const g2: GCharacter[] = characters.map((c, i) => ({
    id: `C${i + 1}`, name: c.name, role: c.role, look: c.look ?? '',
    ...(c.species ? { species: c.species } : {}), ...(c.age ? { age: c.age } : {}), ...(c.genderPresentation ? { genderPresentation: c.genderPresentation } : {}),
    ...(c.bodyShape ? { bodyShape: c.bodyShape } : {}), ...(c.height ? { height: c.height } : {}), ...(c.face ? { face: c.face } : {}),
    ...(c.hair ? { hair: c.hair } : {}), ...(c.outfit ? { outfit: c.outfit } : {}), ...(c.accessories ? { accessories: c.accessories } : {}),
    ...(c.mainColors ? { mainColors: c.mainColors } : {}), ...(c.personality ? { personality: c.personality } : {}),
    ...(c.expressions ? { expressions: c.expressions } : {}), ...(c.movementStyle ? { movementStyle: c.movementStyle } : {}), ...(c.silhouette ? { silhouette: c.silhouette } : {}),
    continuityRules: ['คงใบหน้า ทรงผม ชุด สัดส่วน และสีหลักตลอดเรื่อง', 'เปลี่ยนท่าทางและสีหน้าได้โดยไม่เปลี่ยนอัตลักษณ์'],
  }))
  const sceneIds = new Map<string, string>()
  // สถานที่ → bg id: ลำดับที่โผล่ครั้งแรก (bg1..bg5) ฉากที่ 6 เป็นต้นไปใช้ภาพของฉากที่ผ่านมาล่าสุด (ดีกว่าสุ่มวนไปที่เดิม)
  const bgOf = new Map<string, string>()
  let lastBg = 'bg1'
  const g3g4: GShot[] = script.map((s, i) => {
    const id = `S${String(i + 1).padStart(2, '0')}`
    const sceneName = s.scene ?? ''
    if (!sceneIds.has(sceneName)) sceneIds.set(sceneName, `SC${String(sceneIds.size + 1).padStart(2, '0')}`)
    if (!bgOf.has(sceneName)) bgOf.set(sceneName, bgOf.size < MAX_BG ? `bg${bgOf.size + 1}` : lastBg)
    lastBg = bgOf.get(sceneName)!
    const bg = lastBg
    const byAsset = ((s as { assets?: string[] }).assets ?? []).map((a) => /^a(\d)/.exec(a)?.[1]).filter((x): x is string => !!x).map((n) => `C${n}`).filter((cid) => g2.some((c) => c.id === cid))
    const characterIds = [...new Set([...g2.filter((c) => c.name && (s.who === c.name || s.say.includes(c.name))).map((c) => c.id), ...byAsset])]
    return {
      id, scene: s.scene ?? '', narration: s.say, characterIds,
      sceneId: sceneIds.get(sceneName)!, bg, narrationRef: id,
      background: s.scene || 'เลือกฉากให้ตรงกับสถานที่ในบท',
      props: [], action: s.action ?? 'ตีความการกระทำจากบทพากย์โดยตรง', pose: s.pose ?? 'เลือกท่าทางที่สื่อการกระทำ',
      emotion: s.emotion ?? 'ตีความจากน้ำเสียงและบริบท', camera: s.camera ?? 'เลือกตามจุดสนใจ',
      cameraMovement: 'ใช้การเคลื่อนกล้องเมื่อช่วยเล่าเรื่องเท่านั้น',
      composition: s.composition ?? 'จัด foreground, midground, background และ focal point ให้ชัด',
      lighting: s.lighting ?? 'ใช้ทิศทางแสงที่สอดคล้องกับสถานที่และคงที่ภายในฉาก',
      atmosphere: 'สอดคล้องกับอารมณ์ของบท', visualEffects: [], cards: (s as { card?: { type: string; title: string } }).card ? [`${(s as any).card.type}: ${(s as any).card.title}`] : [],
      assets: (s as { assets?: string[] }).assets ?? [],
      transition: 'เลือกตามจังหวะเรื่อง', importantVisualEvents: [], atText: s.atText ?? [], appearAtText: s.appearAtText ?? [], holdAfter: s.holdAfter ?? 0,
    }
  })
  const g1: OutputG['g1'] = {
    title: meta.title, genre: meta.genre, aspectRatio: '9:16', resolution: '1080x1920',
    estimatedSec: Math.max(1, Math.round(script.reduce((a, s) => a + s.say.length, 0) / 11)), timing: 'estimate',
    mode: meta.mode ?? 'MIX', targetAudience: meta.targetAudience ?? 'ผู้ชมทั่วไป',
    emotionalDirection: meta.emotionalDirection ?? 'กำหนดตามพัฒนาการของเรื่อง', visualStyle: meta.visualStyle ?? 'Cinematic 2D/2.5D Vector',
    stylePreset: normalizePreset(meta.stylePreset), colorPalette: meta.colorPalette ?? [], lightingDirection: meta.lightingDirection ?? 'กำหนดตามสถานที่',
    cameraLanguage: meta.cameraLanguage ?? 'เน้นภาพกว้างเพื่อวางบริบท สลับภาพใกล้เพื่อเน้นรายละเอียด',
    narrativeStructure: meta.narrativeStructure ?? ['Hook', 'Context', 'Development', 'Climax', 'Ending'],
    pacingStrategy: meta.pacingStrategy ?? 'หนึ่งช็อตต่อหนึ่งประเด็น ปรับจังหวะตามน้ำหนักของบท',
    locations: [...bgOf.entries()].filter(([, bg], i, a) => a.findIndex(([, b]) => b === bg) === i).map(([name, bg]) => {
      const l = meta.locations?.find((x) => x.name === name)
      return { bg, ...(l ? { id: l.id } : {}), name, ...(l?.props ? { mustShow: l.props } : {}), ...(l?.light ? { light: l.light } : {}), ...(l?.crowd ? { people: l.crowd } : {}) }
    }),
    endingType: meta.endingType ?? 'สรุปตามสาระของบท', artDirection: (meta.brief ?? 'ไม่มีข้อกำหนดภาพเพิ่มเติม').slice(0, 600),
    globalConstraints: ['ห้ามเปลี่ยนบทพากย์', 'ห้ามเพิ่มข้อเท็จจริง ตัวเลข หรือแหล่งอ้างอิง', 'รักษา Character ID และ Visual Identity'],
  }
  return {
    version: 2, g1, g2, g3g4, g5: meta.soundDesign ?? null,
    g6: ['same character = same face, hair, outfit, colors', 'same scene = consistent environment and lighting', 'no invented numbers, sources or characters'],
    g3: { narration: g3g4.map((s) => ({ shotId: s.id, text: s.narration, speaker: 'ผู้บรรยาย', emotion: 'ตามบริบท', durationEstimate: Math.max(1, s.narration.length / 11) })) },
    g4: { scenes: [...new Set(g3g4.map((s) => s.sceneId!))].map((sceneId) => ({ sceneId, shots: g3g4.filter((s) => s.sceneId === sceneId) })) },
  }
}

export function validateOutputG(g: OutputG, script: SourceShot[]) {
  const errors: string[] = [], warnings: string[] = []
  if (!g.g3g4.length || g.g3g4.length !== script.length) errors.push('จำนวนช็อตไม่ตรงกับบท')
  if (g.g3g4.some((s, i) => !s.narration.trim() || s.narration !== script[i]?.say)) errors.push('บทพูดว่างหรือถูกเปลี่ยน')
  if (new Set(g.g3g4.map((s) => s.id)).size !== g.g3g4.length) errors.push('Shot ID ซ้ำ')
  if (new Set(g.g2.map((c) => c.id)).size !== g.g2.length) errors.push('Character ID ซ้ำ')
  if (g.g3g4.some((s) => s.characterIds.some((id) => !g.g2.some((c) => c.id === id)))) errors.push('มีการอ้าง Character ID ที่ไม่มีใน G2')
  const places = new Set(g.g3g4.map((s) => s.scene || ''))
  if (g.g3g4.length >= 10 && places.size < 3) warnings.push(`บทใช้สถานที่แค่ ${places.size} แห่ง ภาพจะดูซ้ำ (ควรมี 4-5 แห่ง)`)
  if (places.size > MAX_BG) warnings.push(`บทมีสถานที่ ${places.size} แห่ง วาดพื้นหลังได้ ${MAX_BG} แห่ง ฉากที่เกินใช้ภาพของฉากก่อนหน้า`)
  const loneChars = g.g2.filter((c) => g.g3g4.filter((s) => s.characterIds.includes(c.id)).length < 2)
  if (loneChars.length) warnings.push(`ตัวละคร ${loneChars.map((c) => c.name).join(', ')} โผล่ไม่ถึง 2 ช็อต ควรตัดหรือเพิ่มบทบาท`)
  if (g.g2.some((c) => !c.look)) warnings.push('บางตัวละครไม่มีคำอธิบายรูปลักษณ์ ภาพอาจไม่คงที่')
  if (g.g3g4.some((s) => /[0-9๐-๙]/.test(s.narration))) warnings.push('บทมีตัวเลข ระบบยืนยันที่มาไม่ได้ กรุณาตรวจเอง')
  if (g.g5 === null) warnings.push('ยังไม่มีข้อมูลเพลงและเสียงใน G5; ผู้ผลิตภาพห้ามแต่งข้อมูลเสียง')
  return { status: errors.length ? 'BLOCKED' : warnings.length ? 'WARNING' : 'PASS', errors, warnings }
}

/** bg ของทุกช็อต (ตามสถานที่ที่ GLM เขียน) ใช้บังคับตอนประกอบผลของ DeepSeek */
export function shotScenes(g: OutputG): { bg: string; name: string }[] {
  return g.g3g4.map((s) => ({ bg: s.bg ?? 'bg1', name: s.scene || s.background || '' }))
}

/** ส่ง production brief + character bible + narration + shot direction ให้ Vector Producer */
export function outputGText(g: OutputG): string {
  const g4 = g.g4 ?? { scenes: [...new Set(g.g3g4.map((s) => s.sceneId ?? s.scene))].map((sceneId) => ({ sceneId, shots: g.g3g4.filter((s) => (s.sceneId ?? s.scene) === sceneId) })) }
  return JSON.stringify({
    G1: g.g1,
    G2: g.g2,
    G3: g.g3 ?? { narration: g.g3g4.map((s) => ({ shotId: s.id, text: s.narration })) },
    // Narration is referenced, not repeated in G4, to save context and prevent producer-side rewrites.
    G4: { assets: g.assets ?? [], scenes: g4.scenes.map((scene) => ({ sceneId: scene.sceneId, shots: scene.shots.map(({ narration: _immutableText, ...shot }) => shot) })) },
    G5: g.g5 ?? { status: 'NOT_PROVIDED', instruction: 'Do not invent music or audio facts.' },
    G6: g.g6,
  }, null, 2)
}

// ── PART 14: ภาพสำรองเมื่อผู้ผลิตภาพล้ม บทจะไม่หาย ──
const FALLBACK_BG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 192"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a4a"/><stop offset="1" stop-color="#0b1020"/></linearGradient></defs><rect width="108" height="192" fill="url(#g)"/></svg>'
export const fallbackVector = (count: number, scenes: { bg: string; name: string }[] = []) => {
  const art: Record<string, string> = { bg1: FALLBACK_BG }
  const order: string[] = []
  // ภาพสำรองยังแยกสถานที่ได้ (สี/แสงต่างกันตามชื่อ) แทนที่จะเป็นพื้นหลังเดียวทั้งเรื่อง
  scenes.forEach((sc) => { if (!order.includes(sc.bg)) { order.push(sc.bg); art[sc.bg] = proceduralBg(sc.name, order.length - 1) } })
  return { art, shots: Array.from({ length: count }, (_, i) => ({ bg: scenes[i]?.bg ?? 'bg1', actors: [] as string[], cam: 'in' })) }
}

// ── PART 12: ตรวจผลภาพด้วยโค้ด ──
const digits = (s: string) => s.replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50)).replace(/,/g, '').match(/\d+(\.\d+)?/g) ?? []

export function checkVector<S extends { actors: string[]; label?: string }, V extends { shots: S[] }>(vector: V, lines: string[]) {
  const warnings: string[] = []
  let removed = 0
  const shots = vector.shots.map((s, i) => {
    if (!s.label) return s
    const said = new Set(digits(lines[i] ?? ''))
    if (digits(s.label).every((n) => said.has(n))) return s
    removed++
    return { ...s, label: undefined }
  })
  if (shots.some((s) => (s as { bg?: string }).bg === 'bg0')) warnings.push('พื้นหลังที่ DeepSeek วาดไม่ผ่านการตรวจ ใช้พื้นหลังสำรอง (ตัวละครยังอยู่)')
  let cards = 0
  const safe = shots.map((s, i) => {
    const card = (s as { card?: { title: string; items?: string[] } }).card
    if (!card) return s
    const said = new Set(digits(lines.join(' ')))
    if (digits([card.title, ...(card.items ?? [])].join(' ')).every((n) => said.has(n))) return s
    cards++
    return { ...shots[i], card: undefined }
  })
  if (cards) warnings.push(`ตัดการ์ด ${cards} ใบ เพราะมีตัวเลขที่ไม่อยู่ในบท`)
  if (removed) warnings.push(`ตัดข้อความบนจอ ${removed} จุด เพราะมีตัวเลขที่ไม่อยู่ในบท`)
  const empty = shots.filter((s) => !s.actors.length).length // นับช็อตที่ไม่มีทั้งตัวละครและของ
  if (empty > shots.length / 2) warnings.push(`${empty}/${shots.length} ช็อตไม่มีตัวละครหรือวัตถุ ภาพอาจเรียบ`)
  return { vector: { ...vector, shots: safe } as V, warnings }
}

// ── บทต้องพูดถึงหัวข้อที่ผู้ใช้สั่งจริง (GLM มักเล่าอ้อมจนไม่เอ่ยชื่อเรื่องเลย) ตรวจด้วยโค้ด 0 Neurons ──
const TOPIC_STOP = new Set(['ถ้า', 'ที่', 'ของ', 'และ', 'ใน', 'เป็น', 'คือ', 'จะ', 'ได้', 'ไม่', 'มี', 'กับ', 'ให้', 'แล้ว', 'หรือ', 'อะไร', 'ทำไม', 'ครั้ง', 'ครั้งที่', 'เรื่อง', 'อย่างไร', 'ยังไง', 'วิธี'])
export function topicTerms(topic: string): string[] {
  const seg = typeof Intl !== 'undefined' && (Intl as any).Segmenter ? new (Intl as any).Segmenter('th', { granularity: 'word' }) : null
  const words: string[] = seg ? Array.from(seg.segment(topic), (x: any) => (x.isWordLike ? String(x.segment) : '')) : topic.split(/\s+/)
  return [...new Set(words.map((w) => w.trim()).filter((w) => w.length >= 4 && !TOPIC_STOP.has(w) && !/[\d๐-๙]/.test(w)))]
}
/** คำสำคัญของหัวข้อ (ยาว ≥ 4 ตัวอักษร มักเป็นชื่อประเทศ/เหตุการณ์/สิ่งของ) ที่ไม่ปรากฏในบทเลยสักช็อต */
export function topicCoverage(topic: string, lines: string[]): string[] {
  const text = lines.join(' ')
  const head = (t: string) => t.slice(0, Math.max(4, Math.ceil(t.length * 0.6))) // คำประสมอย่าง สงครามโลก ถือว่าครอบคลุมถ้าบทพูดว่า สงคราม
  const missing = topicTerms(topic).filter((t) => !text.includes(t) && !text.includes(head(t)))
  return missing.length ? [`บทไม่เอ่ยถึง “${missing.slice(0, 3).join('”, “')}” ซึ่งอยู่ในหัวข้อ เรื่องอาจออกนอกหัวข้อ`] : []
}
