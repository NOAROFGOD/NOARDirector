// พรีเซ็ตสไตล์ภาพสำหรับ GPT-OSS Master Director และ DeepSeek Vector Artist:
//   directors.ts      → GPT-OSS เลือก id ในช่อง Style Preset ของบรรทัด D|
//   vector-scenes.ts  → DeepSeek ได้ข้อกำหนดภาพของพรีเซ็ตนั้นตอนวาด SVG
// หมายเหตุ: ตัวเล่นของโปรเจกต์นี้เป็น SVG นิ่ง จึงใช้ได้เฉพาะ "หน้าตาภาพ" (สี สัดส่วน แสง ฉาก)
//   ไม่รวมสต็อปโมชัน 12fps หรือ Cinematic Grade แบบ post-process ซึ่งเป็นของตัวสร้าง HTML ในพรอมต์ต้นฉบับ

export interface StylePreset { id: string; th: string; art: string }

export const STYLE_PRESETS: StylePreset[] = [
  { id: 'REF-NIGHT', th: 'ห้อง/เมืองกลางคืนอบอุ่น โทนม่วง-น้ำเงิน เล่าเรื่องคนสลับข้อมูล',
    art: 'warm night rooms or city: deep violet-navy gradients, warm lamp radial glow, pools of light on a wood floor or rug, polaroid grid on the wall, curtained window with night sky. Semi-real flat characters, head 22-26% of height, slim torso, thin or no outline, soft one-sided shading.' },
  { id: 'REF-RURAL', th: 'ชนบทไทยกลางคืน ทุ่งนา พระจันทร์ ลึกลับ',
    art: 'Thai countryside at night: starry sky, big moon, palm-tree silhouettes, rice fields graded green to yellow, far buffalo silhouettes, a wooden sala or porch as foreground frame, flashlight as a translucent cone. Plain semi-real characters, still poses, simple clothes.' },
  { id: 'REF-BRIGHT', th: 'สว่างสด สีจัด Flat Vector ตลกเชิงวิทยาศาสตร์',
    art: 'bright saturated flat vector: plain vivid backgrounds or a shop scene, big readable items (phone mockup, lined notebook on a wooden desk, drink stall), strong cast shadows, thick rounded edges. Characters flat vector with thin dark outline, slightly realistic proportions.' },
  { id: 'REF-CINEMA', th: 'สืบสวน/ดราม่าจริงจัง ฟ้าส้มชมพูเปลี่ยนเป็นน้ำเงินเทา',
    art: 'serious city story: sky gradient from orange-pink dusk to navy-grey night, wide shots with three depth layers (building, harbour, bridge rail or platform silhouettes), horizontal reflection streaks on water, yellow window lights as dots. Flat characters with oval heads, tiny dot or line eyes, plain brows, mitten hands, plaid or striped shirts, no outline, shadow under the feet; close-ups fill 55-70% of height.' },
  { id: 'REF-SHRINE', th: 'ศาลเจ้า/ห้องพิธีกลางคืน ส้มทองบนพื้นมืด สยองขวัญเชิงความเชื่อ',
    art: 'shrine or ritual room at night on near-black brown: an altar as the centre focus, candle and lantern radial glows in orange-gold, one red curtain, tricolour cloth flags across the top, framed photos, a ring light on a stand, scattered plastic chairs, strong vignette. Characters small (35-45% of height), flat, smooth hair, glasses allowed, single light from the altar side.' },
  { id: 'REF-STREET', th: 'ร้านค้า/ตลาดไทยตอนกลางวัน สว่าง ป้ายร้านไทยอ่านชัด',
    art: 'bright Thai shophouse street, flat vector: blurred row-house background with blue windows and round trees, a left shop and a right shop with striped awnings, rounded shop signs, counters, a noodle pot with steam; both shops fully inside the frame. Main character at least 38% of height, extras 18-24% with different hair, shirt colour and height. Thin dark outline, jointed limbs.' },
  { id: 'CLAY-3D', th: 'ลุคดินน้ำมัน 2.5D สีพาสเทลอิ่ม ฉากโมเดลจิ๋ว (จำลองด้วยภาพ)',
    art: 'clay-like look approximated in flat SVG: plump rounded shapes with slightly uneven edges, no outline, round mitten hands and feet, head 30-38% of height, pastel but saturated colours, soft contact shadow under every object, miniature-set backgrounds (felt, cardboard, balsa wood). Stop-motion motion is not available.' },
  { id: 'CINEMA-REAL', th: 'ภาพสมจริงระดับภาพยนตร์ 2.5D เปลี่ยนแค่คุณภาพภาพ ไม่เปลี่ยนเรื่อง แสงตามเวลา/สถานที่จริงของแต่ละฉาก',
    art: 'semi-real cinematic 2.5D that changes only drawing quality, never the story: keep the same characters, count, outfits, places, props, poses and shot order. Faces: eyes with pupil and catchlight, brows, nose, mouth, skin shading, hair as a few gradient shapes, identical identity in every pose. Surfaces: brick, plaster, wood, metal, glass, road wear, leaves, soil and animal fur as layered gradients with a few texture strokes, same layout and positions. Light follows the real time and place of each shot (day stays day; never force night or oversaturate): natural colours, one key light with cast shadows, bounce light, depth of field from a softer far layer. No outlines, contact shadow under everything, head 22-26% of height. Not photographic.' },
  { id: 'CUTE-TOON', th: 'การ์ตูนสีสดน่ารัก หัวโต ตาโต',
    art: 'cute cartoon: head 35-40% of height, big round eyes with white highlights, thick even outline (about 5-6px at 1080 wide) in a dark tint of the palette, bright saturated fills with soft gradients.' },
  { id: 'DARK-CINE', th: 'Dark Cinematic โทนมืด คอนทราสต์สูง แสงเฉพาะจุด',
    art: 'dark cinematic: low-key palette, high contrast, spot lighting with deep falloff, heavy vignette, subtle grain look made from tiny low-opacity circles.' },
  { id: 'INFOGRAPHIC', th: 'Infographic มินิมอล ไอคอนและการ์ดเป็นพระเอก',
    art: 'minimal infographic: plain flat backgrounds, big simple icons and objects as the heroes, very few characters, generous empty space for cards.' },
  { id: 'STICKMAN-REAL', th: 'สติ๊กแมนผอมเส้นหนากลม ฉากแสงเงาลึก',
    art: 'thin round-line stickman characters (thick round strokes, circle head, no clothes) in deep, realistic lit environments with strong gradients of light and shadow. Not true 3D.' },
  { id: 'CUSTOM', th: 'สไตล์เฉพาะ (อธิบายใน visualStyle)', art: '' },
]

export const PRESET_IDS = STYLE_PRESETS.map((p) => p.id)

/** รับข้อความที่โมเดลเขียนมา (ตัวพิมพ์เล็ก/ใหญ่ ขีด ขีดล่าง ช่องว่าง) แล้วคืน id ที่รู้จัก ไม่รู้จัก = CUSTOM */
export function normalizePreset(raw?: string | null): string {
  const key = (raw ?? '').toUpperCase().replace(/[\s_]+/g, '-').trim()
  return PRESET_IDS.find((id) => id === key) ?? 'CUSTOM'
}

/** ข้อความสำหรับ prompt Master Director: รายการพรีเซ็ตและความหมายสั้น ๆ */
export function presetRuleForScript(): string {
  return `กฎ 8 สไตล์ภาพ: ช่อง Style Preset ใน D ต้องเป็นหนึ่งใน ${PRESET_IDS.join(' ')} (ถ้าผู้ใช้ระบุสไตล์ในข้อกำหนด ให้เลือกตัวที่ใกล้ที่สุด) เลือกตามเรื่อง:\n${STYLE_PRESETS.filter((p) => p.id !== 'CUSTOM').map((p) => `- ${p.id}: ${p.th}`).join('\n')}\nช่องสีหลักใน D ให้เข้ากับพรีเซ็ตที่เลือก ห้ามใช้ชุดสีเดิมทุกเรื่อง\n`
}

/** ข้อความสำหรับ prompt DeepSeek: ข้อกำหนดภาพของพรีเซ็ตใน G1 (ว่างถ้า CUSTOM หรือไม่รู้จัก) */
export function presetArtGuide(raw?: string | null): string {
  const p = STYLE_PRESETS.find((x) => x.id === normalizePreset(raw))
  return p && p.art ? `STYLE PRESET ${p.id} (binding; colours still come from G1.colorPalette): ${p.art}\n` : ''
}
