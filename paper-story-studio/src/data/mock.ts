import { PACK_PLACES } from '../../shared/engine-catalog'
import type { Character, Draft, Genre, Scene } from '../types'

export const genres: { id: Genre; name: string; desc: string; emoji: string; from: string; to: string }[] = [
  { id: 'history', name: 'ประวัติศาสตร์', desc: 'เล่าเหตุการณ์และผู้คนในอดีตเป็นลำดับ', emoji: '🏛️', from: '#c68a22', to: '#5a3a14' },
  { id: 'whatif', name: 'What-if', desc: 'ถ้าเกิดเรื่องสมมติ โลกจะเปลี่ยนอย่างไร', emoji: '🌙', from: '#6153d6', to: '#1b1740' },
  { id: 'experiment', name: 'การทดลอง', desc: 'ทดลองง่ายๆ แล้วดูผลทีละขั้น', emoji: '🧪', from: '#1f9d8a', to: '#0c3b44' },
  { id: 'legend', name: 'ตำนาน/ความเชื่อ', desc: 'เรื่องเล่าพื้นบ้าน วัด และความเชื่อ', emoji: '🐉', from: '#b5483a', to: '#3a1410' },
  { id: 'other', name: 'เรื่องเล่าอื่นๆ', desc: 'โครงอิสระ จัดช็อตเองได้ทั้งหมด', emoji: '✨', from: '#5b5b75', to: '#1d1d2a' },
]

export const characters: Character[] = [
  { id: 'monk', name: 'พระภิกษุ', category: 'คน', emoji: '🧘', note: 'สำรวม ใช้เฉพาะท่าสุภาพ' },
  { id: 'monk_elder', name: 'หลวงตา', category: 'คน', emoji: '👴', note: 'สำรวม ใช้เฉพาะท่าสุภาพ' },
  { id: 'man', name: 'ชายชาวบ้าน', category: 'คน', emoji: '👨' },
  { id: 'woman', name: 'หญิงชาวบ้าน', category: 'คน', emoji: '👩' },
  { id: 'farmer', name: 'ชาวนา ใส่งอบ', category: 'คน', emoji: '👨‍🌾' },
  { id: 'fisher', name: 'ชาวประมง', category: 'คน', emoji: '🎣' },
  { id: 'grandpa', name: 'ตา', category: 'คน', emoji: '🧓' },
  { id: 'boy', name: 'เด็กชาย ผมจุก', category: 'คน', emoji: '👦' },
  { id: 'girl', name: 'เด็กหญิง', category: 'คน', emoji: '👧' },
  { id: 'merchant', name: 'พ่อค้า', category: 'คน', emoji: '🧑‍💼' },
  { id: 'soldier', name: 'ทหารโบราณ', category: 'คน', emoji: '💂' },
  { id: 'teacher', name: 'ครู/นักปราชญ์', category: 'คน', emoji: '🧑‍🏫' },
  { id: 'modern_man', name: 'ผู้ชายยุคปัจจุบัน', category: 'คน', emoji: '🧔' },
  { id: 'student', name: 'นักเรียนชาย', category: 'คน', emoji: '🎒' },
  { id: 'deva', name: 'เทวดา', category: 'ตำนาน', emoji: '😇' },
  { id: 'ghost', name: 'วิญญาณ', category: 'ตำนาน', emoji: '👻' },
  { id: 'yaksha', name: 'ยักษ์ ถือกระบอง', category: 'ตำนาน', emoji: '👹' },
  { id: 'naga', name: 'พญานาค', category: 'ตำนาน', emoji: '🐍' },
  { id: 'naga_gold', name: 'พญานาคทอง', category: 'ตำนาน', emoji: '🐲' },
  { id: 'orb', name: 'ลูกแก้วเรืองแสง', category: 'ตำนาน', emoji: '🔮' },
  { id: 'moon', name: 'ดวงจันทร์', category: 'วิทยาศาสตร์', emoji: '🌕' },
  { id: 'earth', name: 'โลก', category: 'วิทยาศาสตร์', emoji: '🌍' },
  { id: 'rocket', name: 'จรวด', category: 'วิทยาศาสตร์', emoji: '🚀' },
  { id: 'flask', name: 'ขวดทดลอง', category: 'วิทยาศาสตร์', emoji: '⚗️' },
  { id: 'factory', name: 'โรงงานมีปล่องควัน', category: 'สถานที่/อุตสาหกรรม', emoji: '🏭' },
  { id: 'gear', name: 'ฟันเฟืองเครื่องจักร', category: 'วิทยาศาสตร์', emoji: '⚙️' },
  { id: 'apple', name: 'แอปเปิล/อาหาร', category: 'ของ', emoji: '🍎' },
  { id: 'brain', name: 'สมอง', category: 'วิทยาศาสตร์', emoji: '🧠' },
  { id: 'battery', name: 'แบตเตอรี่', category: 'วิทยาศาสตร์', emoji: '🔋' },
  { id: 'pyramid', name: 'พีระมิด', category: 'สถานที่', emoji: '🔺' },
  { id: 'chedi', name: 'เจดีย์', category: 'สถานที่', emoji: '🛕' },
  { id: 'boat', name: 'เรือ', category: 'ของ', emoji: '⛵' },
  { id: 'lantern', name: 'โคมไฟ', category: 'ของ', emoji: '🏮' },
]

export const characterCategories = ['ทั้งหมด', 'คน', 'ตำนาน', 'วิทยาศาสตร์', 'สถานที่', 'ของ']
export const emotions = ['ปกติ', 'ยิ้ม', 'ตกใจ', 'สงสัย', 'เศร้า', 'โกรธ', 'ทึ่ง', 'serene']
export const poses = ['ยืน', 'ชี้', 'ไหว้', 'วิ่ง', 'นั่ง', 'ยกมือ']

export const scenes: Scene[] = PACK_PLACES.flatMap(([k, name]): Scene[] => [
  { id: `${k}_day`, name: `${name} (สว่าง)`, category: 'ฉาก', time: 'day', from: '#8fd3f4', to: '#e8d8a8' },
  { id: `${k}_night`, name: `${name} (มืด)`, category: 'ฉาก', time: 'night', from: '#243b6b', to: '#0b1024' },
])

export const sceneTimes: { id: string; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'day', label: 'กลางวัน' },
  { id: 'night', label: 'กลางคืน' },
]




export const initialDraft: Draft = {
  title: '', genre: 'other', topic: '', hook: '', tone: '', duration: 120, voice: 'male', music: 'auto', brand: '', caption: '', hashtags: [], shots: [],
}

export const sceneName = (id: string) => scenes.find((s) => s.id === id)
export const characterById = (id: string) => characters.find((c) => c.id === id)

export const statusLabel: Record<string, string> = {
  draft: 'ร่าง',
  rendering: 'กำลังเรนเดอร์',
  done: 'เสร็จแล้ว',
  failed: 'ล้มเหลว',
  queued: 'รอคิว',
}
