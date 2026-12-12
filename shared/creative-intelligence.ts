/**
 * NOAR Creative Intelligence — LEMO-inspired directing principles adapted to
 * NOAR's existing 9:16 paper-cut renderer. This is an original adaptation,
 * not a port of LEMO's separate rendering runtime.
 */
type CreativeRequest = { topic: string; genre: string; brief?: string; styleId?: string; styleLabel?: string }

export interface CreativeProfile {
  id: string
  label: string
  bestFor: string
  visualLanguage: string
  camera: string
  lightAndColor: string
  signatureMove: string
  sound: string
}

export const CREATIVE_PROFILES: CreativeProfile[] = [
  {
    id: 'cinematic-story', label: 'Cinematic Story', bestFor: 'เรื่องเล่า ดราม่า ผจญภัย และเรื่องที่มีตัวละคร',
    visualLanguage: 'ภาพเล่าเรื่องแบบภาพยนตร์ จัด foreground/midground/background ให้เกิดระยะ ใช้ silhouette ชัดและพร็อพที่มีความหมาย',
    camera: 'เปิดด้วย wide เพื่อวางโลก สลับ medium สำหรับการกระทำ และ close/face สำหรับอารมณ์ ใช้ push ตอนความจริงเปิดเผยและ pull ตอนเห็นผลกระทบ',
    lightAndColor: 'คุม palette 3–5 สีต่อฉาก แยก subject ออกจากฉากด้วยค่าแสง ไม่ใช้สีสว่างเท่ากันทั้งเฟรม',
    signatureMove: 'match cut จากรูปทรงหรือวัตถุสำคัญในช็อตหนึ่งไปเป็นสิ่งใหม่ในช็อตถัดไป',
    sound: 'เสียงการกระทำต้องตรงกับภาพ เว้นช่องเงียบก่อนจุดเปลี่ยน แล้วให้เสียงสำคัญแรกหลังความเงียบมีน้ำหนัก',
  },
  {
    id: 'visual-investigation', label: 'Visual Investigation', bestFor: 'ประวัติศาสตร์ ข่าว สืบค้น เหตุการณ์ และ fact-check',
    visualLanguage: 'จัดหลักฐานเป็นชั้น: ภาพหลัก เอกสาร แผนที่ ป้ายกำกับ และเส้นเชื่อม แต่ละช็อตต้องตอบคำถามหนึ่งข้อ',
    camera: 'ใช้ top-down หรือ close-up กับหลักฐาน แล้ว pull back เพื่อเผยความเชื่อมโยง; เปลี่ยนมุมเมื่อเปลี่ยนหลักฐาน',
    lightAndColor: 'พื้นกระดาษ/แฟ้มโทนกลาง ใช้สีเน้นเพียงสีเดียวกับหลักฐานที่ต้องการให้คนดูสังเกต',
    signatureMove: 'ซูมจากรายละเอียดบนหลักฐานไปสู่ภาพรวมที่ทำให้ความหมายเปลี่ยน',
    sound: 'เสียงกระดาษ กล้อง กลไก หรือบรรยากาศห้องเก็บเอกสาร ใช้เสียงเป็นตัวเชื่อมระหว่างหลักฐาน',
  },
  {
    id: 'precision-explainer', label: 'Precision Explainer', bestFor: 'วิทยาศาสตร์ กลไก เทคโนโลยี และการอธิบายขั้นตอน',
    visualLanguage: 'แยกองค์ประกอบทีละชั้น ใช้ลูกศร เส้นทางการไหล และการเปรียบเทียบที่อ่านได้ในเฟรมเดียว',
    camera: 'เริ่มจากภาพรวม → เจาะชิ้นส่วน → แสดงการทำงาน → กลับมาภาพรวม ห้ามเปลี่ยนสเกลโดยไม่มีภาพเชื่อม',
    lightAndColor: 'สีแต่ละสีมีความหมายคงที่ตลอดเรื่อง; จำกัดจำนวนสีและรักษาคอนทราสต์ของป้าย/ชิ้นส่วน',
    signatureMove: 'แยกชิ้นส่วนออกจากกันตามลำดับการทำงาน แล้วประกอบกลับให้เห็นเหตุและผล',
    sound: 'ใช้ click, tick, impact และเสียงกลไกตามจังหวะการทำงาน ไม่ใส่เอฟเฟกต์ถี่จนรบกวนคำอธิบาย',
  },
  {
    id: 'picture-book', label: 'Picture Book', bestFor: 'นิทาน เด็ก ครอบครัว และเรื่องอบอุ่น',
    visualLanguage: 'รูปทรงเรียบง่าย พื้นผิวคล้ายกระดาษ/สีไม้ ตัวละครอ่านอารมณ์ได้ทันที และมีพื้นที่หายใจ',
    camera: 'เคลื่อนกล้องช้า เน้น wide ที่ให้เห็นโลกและ close-up ที่เชื่อมอารมณ์; ใช้การเปลี่ยนฉากจากวัตถุในเรื่อง',
    lightAndColor: 'palette อบอุ่น สีไม่จัดเกินไป ใช้แสงนุ่มและพื้นผิวที่ไม่แย่งจุดสนใจ',
    signatureMove: 'วัตถุหรือเส้นวาดค่อย ๆ เปลี่ยนเป็นฉาก/ตัวละครถัดไป',
    sound: 'เสียงวัสดุสัมผัสชัด เช่น กระดาษ ผ้า ไม้ และดนตรีอะคูสติกเบา ๆ มีช่วงพักให้ซึมซับ',
  },
  {
    id: 'ink-noir', label: 'Ink & Shadow', bestFor: 'ตำนาน ลึกลับ ระทึกขวัญ และเรื่องกลางคืน',
    visualLanguage: 'ใช้ silhouette, negative space, หมอก/เงา และ reveal ข้อมูลทีละส่วน; ไม่โชว์ทุกอย่างพร้อมกัน',
    camera: 'slow push เพื่อสร้างแรงกดดัน, hold ก่อน reveal, pull back เพื่อเผยขนาดหรือภัยที่ซ่อนอยู่',
    lightAndColor: 'ฐานสีมืดแต่ subject ต้องอ่านชัด จำกัด accent color หนึ่งสีและหลีกเลี่ยงรายละเอียดจมหาย',
    signatureMove: 'เงาหรือพื้นที่ว่างเผยรูปร่างจริงของสิ่งที่ผู้ชมเข้าใจผิด',
    sound: 'บรรยากาศต่ำ เสียงเฉพาะจุด และ silence ก่อน reveal; หลีกเลี่ยงเสียงดังต่อเนื่อง',
  },
  {
    id: 'watercolor', label: 'Watercolor Atmosphere', bestFor: 'ธรรมชาติ การเดินทาง ความทรงจำ และเรื่องอารมณ์',
    visualLanguage: 'ขอบภาพนุ่ม รูปทรงซ้อนชั้น และฉากมีอากาศ/ระยะ; ใช้รายละเอียดเฉพาะจุดแทนการวาดทุกอย่าง',
    camera: 'drift และ slow push เป็นหลัก ใช้ wide เพื่อสร้างบรรยากาศและ close-up เพื่อเน้นรายละเอียดธรรมชาติ',
    lightAndColor: 'สีโปร่ง เบลนด์เป็นกลุ่มโทน คุมจุด contrast สูงไว้ที่ subject',
    signatureMove: 'สี/พื้นผิวของฉากหนึ่งไหลต่อเป็นฉากถัดไปผ่านรูปทรงหรือสีร่วม',
    sound: 'เสียงธรรมชาติเป็น ambience หลัก ดนตรีไม่แย่งเสียงสถานที่ และเว้นช่วงเงียบให้ภาพทำงาน',
  },
  {
    id: 'graphic-editorial', label: 'Graphic Editorial', bestFor: 'ความรู้ สังคม ธุรกิจ และประเด็นที่ต้องสรุปชัด',
    visualLanguage: 'องค์ประกอบกราฟิกชัด ลำดับชั้นตัวอักษรและข้อมูลชัด ใช้กริดและพื้นที่ว่างเพื่อจัดลำดับการอ่าน',
    camera: 'push เข้า key fact, pan ตามลำดับเหตุการณ์, pull back เพื่อเปรียบเทียบ; ทุกการเคลื่อนต้องมีจุดหมาย',
    lightAndColor: 'palette จำกัดและมีสีเน้นสำหรับ key fact เท่านั้น; ตัวหนังสือกับพื้นหลังต้อง contrast สูง',
    signatureMove: 'กราฟ/เส้นเวลา/แผนผังเปลี่ยนรูปเป็นภาพเหตุการณ์จริงในเรื่อง',
    sound: 'เสียง transition สั้นและแม่น จังหวะดนตรีรองรับการเปิดเผยข้อมูล ไม่ใช้เสียงตกแต่งเกินจำเป็น',
  },
  {
    id: 'mechanical-3d', label: 'Mechanical Model', bestFor: 'ผลิตภัณฑ์ สถาปัตยกรรม วัตถุ และระบบเชิงพื้นที่',
    visualLanguage: 'มองวัตถุเป็นโมเดล มีด้านหน้า/ด้านข้าง/ด้านใน และแสดงความสัมพันธ์เชิงพื้นที่ให้เข้าใจ',
    camera: 'orbit หรือ parallax อย่างมีเหตุผล; เปิดภาพรวมก่อนเจาะจุด และกลับสู่ภาพรวมตอนสรุป',
    lightAndColor: 'แสงแยกพื้นผิว วัสดุ และชิ้นส่วน ใช้สีแยก function มากกว่าการตกแต่ง',
    signatureMove: 'ตัดผ่านผิววัตถุหรือแยกชั้นเพื่อเผยโครงสร้างภายใน',
    sound: 'เสียงวัสดุและกลไกสัมพันธ์กับการเคลื่อนที่; ลดเพลงช่วงที่ต้องอ่านรายละเอียด',
  },
]

/**
 * Directing canon — distilled from the Lemo-Opuscar library's DIRECTOR.md and TECHNIQUE.md
 * (story spine, pacing, camera, performance, sound, failure list), rewritten for NOAR's
 * 9:16 paper-cut renderer. Knowledge only: nothing here adds renderer features or assets.
 */
export const DIRECTING_CANON = {
  story: [
    'One subject, one goal, one turn: something wants something, something changes, and the ending differs from the opening.',
    'Before writing, weigh three structures silently (single journey / before-and-after / countdown / a list that turns) and pick the one the topic needs; the first idea is usually the cliché.',
    'Cut extras: one beat the viewer reads at thumbnail size beats three they cannot; if a beat needs explaining, remove it.',
    'Echo the ending with the opening image, a scale reveal, or the same action done right the second time.',
  ],
  pacing: [
    'Vary the pace: alternate fast and slow, include one clear acceleration or deceleration, and give one breath (a held shot or pause). One even speed fails.',
    'Do not cut on every beat; leave time to see. Make it fast with fewer words per screen, never by cutting before people finish reading.',
    'Narration and cards stay long enough to read: no card under 3 seconds, and the key word is visible before the line ends.',
  ],
  camera: [
    'Use at least four different cam moves and real changes of view across the film; every move needs a reason.',
    'At key moments the subject fills at least a third of the frame height with a readable silhouette, clear of the caption area.',
    'One signature shot at the emotional peak (a reveal of scale, a transition made from the medium itself, e.g. a paper fold or tear).',
    'Transitions follow one consistent grammar inside the paper-cut medium; avoid default fades and blank frames.',
  ],
  performance: [
    'Anticipation, action, follow-through on every meaningful move; characters change emotion across beats instead of sliding in one pose.',
    'Check expressions at final size: worried and angry are one flip apart, so pick mood by the line, not by habit.',
  ],
  sound: [
    'Three layers: ambience, foley tied to visible actions, music; duck music under narration and key foley.',
    'At least two real near-silences, one right before the turn; the first sound after a silence is one of the film\'s most important sounds.',
    'Use sound as a transition at least twice: bring the next scene\'s sound in early, or let the last scene\'s sound run over the cut.',
  ],
  failures: [
    'subject too small, far away, or against the frame edge',
    'colour on the same colour, or too dark to read',
    'text or card covering the subject',
    'a gag or failure too fast to understand',
    'blank frames in transitions',
    'a follow effect that stops tracking the subject after the camera moves',
  ],
  redLines: [
    'References teach grammar only: never copy characters, designs, shots, logos, melodies or type from existing works; no real brands or events unless the user supplied them.',
    'On map or globe shots, draw coast and terrain without national borders unless the topic is about borders, and keep disputed areas out of frame.',
  ],
} as const

/** Per-profile craft notes (structure that suits the profile, its native moves, where silence goes, what usually breaks). */
export const PROFILE_CRAFT: Record<string, { structures: string; nativeMoves: string; silence: string; watchFor: string }> = {
  'cinematic-story': {
    structures: 'single journey or before/after built on one want',
    nativeMoves: 'a cut-paper layer slides away to reveal the next scene; silhouette shared across a match cut',
    silence: 'just before the character\'s decision or the reveal',
    watchFor: 'characters sliding between poses without anticipation; subject lost in a wide shot',
  },
  'visual-investigation': {
    structures: 'countdown or list that turns, each shot answers one question',
    nativeMoves: 'a document or label is lifted off the page to expose the next clue; zoom from a detail to the whole picture',
    silence: 'when the key piece of evidence is revealed',
    watchFor: 'inventing dates, names or sources; text cards covering the evidence',
  },
  'precision-explainer': {
    structures: 'countdown or list that turns, one mechanism step per shot',
    nativeMoves: 'parts separate in working order then reassemble to show cause and effect',
    silence: 'just before the result of the mechanism appears',
    watchFor: 'scale changes without a bridging image; colours that change meaning between shots',
  },
  'picture-book': {
    structures: 'single journey with a gentle repeat and a kind echo ending',
    nativeMoves: 'an object or drawn line turns into the next scene or character',
    silence: 'a soft held beat after the emotional moment',
    watchFor: 'saturated colours, busy props that steal focus from the character',
  },
  'ink-noir': {
    structures: 'before/after where the viewer\'s first reading is wrong',
    nativeMoves: 'a shadow or empty space reveals the true shape of what was misread',
    silence: 'the pause that holds before every reveal',
    watchFor: 'subjects sinking into darkness; loud continuous sound that removes tension',
  },
  watercolor: {
    structures: 'single journey that drifts, ending on the opening place at a different time',
    nativeMoves: 'colour or texture of one scene flows into the next through a shared shape or hue',
    silence: 'ambience alone while the picture does the work',
    watchFor: 'everything equally detailed; contrast not reserved for the subject',
  },
  'graphic-editorial': {
    structures: 'list that turns or comparison that ends on one decisive fact',
    nativeMoves: 'a chart or timeline changes into the real event it describes',
    silence: 'before the single fact the whole film was built to land',
    watchFor: 'accent colour used on more than the key fact; cards too long to read',
  },
  'mechanical-3d': {
    structures: 'overview, then into the parts, then back to the whole',
    nativeMoves: 'cut through the surface or separate layers to expose the structure inside',
    silence: 'while the viewer reads the exposed detail',
    watchFor: 'parts that mean different things in different shots; music covering readable detail',
  },
}

const includesAny = (s: string, words: string[]) => words.some((w) => s.includes(w))

/** Deterministic style routing; always maps the selected visual language back to NOAR's paper-cut renderer. */
export function selectCreativeProfile(req: CreativeRequest): CreativeProfile {
  const s = `${req.topic} ${req.brief ?? ''}`.toLowerCase()
  if (req.genre === 'history' || includesAny(s, ['ประวัติ', 'เหตุการณ์', 'คดี', 'หลักฐาน', 'ข่าว', 'สงคราม'])) return CREATIVE_PROFILES[1]
  if (req.genre === 'experiment' || includesAny(s, ['วิทยาศาสตร์', 'กลไก', 'เครื่องยนต์', 'เทคโนโลยี', 'ทดลอง', 'ระบบ'])) return CREATIVE_PROFILES[2]
  if (req.genre === 'legend' || includesAny(s, ['ผี', 'ลึกลับ', 'ตำนาน', 'สยอง', 'ปีศาจ', 'ปริศนา'])) return CREATIVE_PROFILES[4]
  if (includesAny(s, ['นิทาน', 'เด็ก', 'ครอบครัว', 'กล่อม', 'อบอุ่น'])) return CREATIVE_PROFILES[3]
  if (includesAny(s, ['ธรรมชาติ', 'ทะเล', 'ป่า', 'ภูเขา', 'เดินทาง', 'ความทรงจำ'])) return CREATIVE_PROFILES[5]
  if (includesAny(s, ['ธุรกิจ', 'เศรษฐกิจ', 'สังคม', 'ข้อมูล', 'เปรียบเทียบ', 'สถิติ'])) return CREATIVE_PROFILES[6]
  if (includesAny(s, ['รถ', 'สินค้า', 'ผลิตภัณฑ์', 'สถาปัตยกรรม', 'อาคาร', 'อุปกรณ์'])) return CREATIVE_PROFILES[7]
  return CREATIVE_PROFILES[0]
}

export function creativeDirectionBlock(req: CreativeRequest): string {
  const p = selectCreativeProfile(req)
  const chosenStyle = req.styleId && req.styleId !== 'auto' ? `\n- User-selected LEMO visual style: ${req.styleLabel || req.styleId} (catalogue id: ${req.styleId}). Prioritize this visual language over automatic profile selection; translate its material, palette, shapes, typography, composition and motion into supported NOAR assets.` : '\n- User-selected LEMO visual style: Automatic — choose the best-fitting visual language from the story and genre.'
  return `\nCREATIVE INTELLIGENCE (LEMO-INSPIRED, ADAPTED TO NOAR):\n- Creative profile: ${p.label} — ${p.bestFor}${chosenStyle}\n- Visual language: ${p.visualLanguage}\n- Camera grammar: ${p.camera}\n- Light & color: ${p.lightAndColor}\n- Signature move: ${p.signatureMove}\n- Sound direction: ${p.sound}\n- Adaptation rule: preserve NOAR's existing paper-cut characters, scene IDs, 9:16 composition and renderer capabilities. Translate the reference style into composition, palette, lighting, staging, shot scale and motion; do not invent unsupported assets, renderer features, scene IDs or effects.${craftLines(p)}\n- Quality gate: reject repeated poses, decorative props, unexplained location jumps, unreadable contrast, tiny subjects, text covering the subject and transitions that produce empty frames.`
}

const list = (a: readonly string[]) => a.join(' ')

function craftLines(p: CreativeProfile): string {
  const c = PROFILE_CRAFT[p.id]
  const C = DIRECTING_CANON
  return [
    `- Story spine: ${list(C.story)}`,
    c ? `- Fit for this profile: structure = ${c.structures}; native move = ${c.nativeMoves}; place the quiet beat ${c.silence}; typical mistake = ${c.watchFor}.` : '',
    `- Pacing: ${list(C.pacing)}`,
    `- Camera & staging: ${list(C.camera)}`,
    `- Performance: ${list(C.performance)}`,
    `- Sound discipline: ${list(C.sound)} Map sound to what is visible, and only to supported renderer sounds.`,
    `- Common failures to avoid: ${C.failures.join('; ')}.`,
    `- Red lines: ${list(C.redLines)}`,
  ].filter(Boolean).map((l) => `\n${l}`).join('')
}
