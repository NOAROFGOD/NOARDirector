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
  return `\nCREATIVE INTELLIGENCE (LEMO-INSPIRED, ADAPTED TO NOAR):\n- Creative profile: ${p.label} — ${p.bestFor}${chosenStyle}\n- Visual language: ${p.visualLanguage}\n- Camera grammar: ${p.camera}\n- Light & color: ${p.lightAndColor}\n- Signature move: ${p.signatureMove}\n- Sound direction: ${p.sound}\n- Adaptation rule: preserve NOAR's existing paper-cut characters, scene IDs, 9:16 composition and renderer capabilities. Translate the reference style into composition, palette, lighting, staging, shot scale and motion; do not invent unsupported assets, renderer features, scene IDs or effects.\n- Directing discipline: one clear subject and visual idea per shot; hook immediately; vary pace and shot scale; every action has anticipation/action/follow-through; use motivated transitions; hold key information long enough to read; reserve a memorable signature image for the emotional peak; finish with a visual echo of the opening.\n- Sound discipline: align music hits and foley with visible actions; use ambience + action foley + music as separate layers where supported; create at least one deliberate quiet beat before the major turn.\n- Quality gate: reject repeated poses, decorative props, unexplained location jumps, unreadable contrast, tiny subjects, text covering the subject and transitions that produce empty frames.`
}
