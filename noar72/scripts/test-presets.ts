// ทดสอบพรีเซ็ตสไตล์ (0 Neurons): npx tsx scripts/test-presets.ts
import { PRESET_IDS, normalizePreset, presetArtGuide, presetRuleForScript } from '../shared/style-presets'
import { parseScript, scriptMessages } from '../shared/directors'
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
ok(normalizePreset('ref_cinema') === 'REF-CINEMA', 'normalize ตัวเล็ก/ขีดล่าง')
ok(normalizePreset('clay 3d') === 'CLAY-3D', 'normalize ช่องว่าง')
ok(normalizePreset('อะไรก็ไม่รู้') === 'CUSTOM' && normalizePreset(undefined) === 'CUSTOM', 'ไม่รู้จัก = CUSTOM')
ok(presetArtGuide('REF-SHRINE').includes('altar') && presetArtGuide('CUSTOM') === '', 'art guide มีเฉพาะพรีเซ็ตที่รู้จัก')
ok(PRESET_IDS.every((id) => id === 'CUSTOM' || presetRuleForScript().includes(`- ${id}:`)), 'กฎของ Master Director ครบทุกพรีเซ็ต')
const msgs = scriptMessages({ topic: 'ทดสอบ', genre: 'comedy' } as any)
ok(msgs[0].content.includes('กฎ 8 สไตล์ภาพ') && msgs[0].content.includes('REF-STREET'), 'prompt Master Director มีกฎพรีเซ็ต')
const d = parseScript('T|เรื่อง\nD|STORY|ทั่วไป|ตลก|flat|ref_street|#fff,#000|แสงบน|กว้าง|a,b|เร็ว|หักมุม\nS|L1|สวัสดี')
ok(d.direction?.stylePreset === 'REF-STREET', 'parseScript แปลงชื่อพรีเซ็ตให้ตรง id')
console.log(fail ? `ล้มเหลว ${fail}` : 'ผ่านทั้งหมด'); process.exit(fail ? 1 : 0)
