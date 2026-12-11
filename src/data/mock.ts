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

export const scenes: Scene[] = [
  { id: 'field_dawn', name: 'ทุ่งโล่ง', category: 'ธรรมชาติ', time: 'dawn', from: '#f6c177', to: '#5b4b8a' },
  { id: 'field_day', name: 'ทุ่งโล่ง', category: 'ธรรมชาติ', time: 'day', from: '#8fd3f4', to: '#84fab0' },
  { id: 'village_evening', name: 'หมู่บ้านโบราณ', category: 'ธรรมชาติ', time: 'evening', from: '#ff9966', to: '#7b3f61' },
  { id: 'village_night', name: 'หมู่บ้านโบราณ', category: 'ธรรมชาติ', time: 'night', from: '#243b6b', to: '#0b1024' },
  { id: 'river_dawn', name: 'ริมแม่น้ำ', category: 'ธรรมชาติ', time: 'dawn', from: '#ffd1a1', to: '#4a6fa5' },
  { id: 'river_night', name: 'ริมแม่น้ำ', category: 'ธรรมชาติ', time: 'night', from: '#1c2e55', to: '#070b18' },
  { id: 'forest_day', name: 'ป่าลึก', category: 'ธรรมชาติ', time: 'day', from: '#4fa36b', to: '#17402c' },
  { id: 'forest_night', name: 'ป่าลึก', category: 'ธรรมชาติ', time: 'night', from: '#16352b', to: '#050f0b' },
  { id: 'temple_yard_day', name: 'ลานวัด', category: 'วัด', time: 'day', from: '#ffd66b', to: '#c8793a' },
  { id: 'temple_yard_evening', name: 'ลานวัด', category: 'วัด', time: 'evening', from: '#f58b54', to: '#6a2c5a' },
  { id: 'space_dark', name: 'อวกาศ', category: 'วิทยาศาสตร์', time: 'night', from: '#1a1446', to: '#03030a' },
  { id: 'lab_day', name: 'ห้องทดลอง', category: 'วิทยาศาสตร์', time: 'day', from: '#a8e6e0', to: '#3b7f8c' },
  // ฉากเสริมที่มี renderer รองรับอยู่แล้ว แต่เดิม AI เลือกไม่ได้เพราะไม่อยู่ใน catalog
  { id: 'heaven', name: 'สวรรค์ฟ้าทอง', category: 'ตำนาน/แฟนตาซี', time: 'day', from: '#ffe8a8', to: '#a978d8' },
  { id: 'city_day', name: 'เมืองสมัยใหม่กลางวัน', category: 'เมือง', time: 'day', from: '#8ac8ed', to: '#536b91' },
  { id: 'city_night', name: 'เมืองสมัยใหม่กลางคืน', category: 'เมือง', time: 'night', from: '#171b45', to: '#080b20' },
  { id: 'lab', name: 'ห้องทดลองวิทยาศาสตร์', category: 'วิทยาศาสตร์', time: 'day', from: '#75b9bd', to: '#203c50' },
  { id: 'classroom', name: 'ห้องเรียน', category: 'เมือง/ในร่ม', time: 'day', from: '#e8c98e', to: '#795334' },
  { id: 'room_day', name: 'ห้องนั่งเล่นกลางวัน', category: 'เมือง/ในร่ม', time: 'day', from: '#f2d5a7', to: '#8a5a36' },
  { id: 'room_night', name: 'ห้องนอนกลางคืน', category: 'เมือง/ในร่ม', time: 'night', from: '#29264d', to: '#090b20' },
  { id: 'cave', name: 'ถ้ำลึกลับ', category: 'ธรรมชาติ', time: 'night', from: '#57404a', to: '#171018' },
  { id: 'ancient_city', name: 'นครโบราณ', category: 'ประวัติศาสตร์', time: 'day', from: '#d6b37b', to: '#6b4935' },
  { id: 'battlefield', name: 'สนามรบโบราณ', category: 'ประวัติศาสตร์', time: 'day', from: '#b66a48', to: '#3a2024' },
  { id: 'flood', name: 'เมืองน้ำท่วม', category: 'ภัยพิบัติ', time: 'day', from: '#8299a8', to: '#273c55' },
  { id: 'volcano_land', name: 'ดินแดนภูเขาไฟ', category: 'ภัยพิบัติ', time: 'night', from: '#c8541c', to: '#150a12' },
  { id: 'ruined_city', name: 'เมืองร้าง', category: 'โลกอนาคต', time: 'day', from: '#b6b58a', to: '#3e5224' },
  { id: 'sea_day', name: 'ทะเลกลางวัน', category: 'ทะเล', time: 'day', from: '#8bd5e8', to: '#24618a' },
  { id: 'sea_night', name: 'ทะเลยามค่ำ', category: 'ทะเล', time: 'night', from: '#263868', to: '#040a1e' },
  { id: 'sea_storm', name: 'ทะเลพายุ', category: 'ทะเล', time: 'night', from: '#45536b', to: '#10182d' },
  { id: 'deck_day', name: 'ดาดฟ้าเรือ', category: 'ทะเล', time: 'day', from: '#a8d6e8', to: '#536b75' },
  { id: 'deck_storm', name: 'ดาดฟ้าเรือกลางพายุ', category: 'ทะเล', time: 'night', from: '#49536a', to: '#111725' },
  { id: 'underwater', name: 'โลกใต้น้ำ', category: 'ทะเล', time: 'day', from: '#3a9db1', to: '#092f4b' },
  { id: 'ice_age', name: 'ยุคน้ำแข็ง', category: 'ธรรมชาติ', time: 'day', from: '#d9f0f5', to: '#527b9a' },
  { id: 'mountains', name: 'เทือกเขาสูง', category: 'ธรรมชาติ', time: 'day', from: '#b4c9d5', to: '#526a7d' },
  { id: 'prehistoric', name: 'โลกดึกดำบรรพ์', category: 'ธรรมชาติ', time: 'day', from: '#8da86a', to: '#293f28' },
  { id: 'paper', name: 'ฉากกระดาษ/แผนภาพ', category: 'กราฟิก', time: 'day', from: '#eee2c8', to: '#9b795b' },
  { id: 'map', name: 'แผนที่เล่าเรื่อง', category: 'กราฟิก', time: 'day', from: '#d7c69b', to: '#796345' },
  { id: 'hall_red', name: 'โถงแดงซุ้มทอง', category: 'ตำนาน/แฟนตาซี', time: 'night', from: '#8b302d', to: '#26101c' },
  { id: 'temple_hall', name: 'ภายในวิหาร', category: 'วัด', time: 'day', from: '#e5c58c', to: '#68462f' },
  { id: 'sacred_forest', name: 'ป่าศักดิ์สิทธิ์', category: 'ตำนาน/แฟนตาซี', time: 'night', from: '#416b54', to: '#101d24' },
  { id: 'snow', name: 'ดินแดนหิมะ', category: 'ธรรมชาติ', time: 'day', from: '#e9f5f8', to: '#718fa8' },
]

export const sceneTimes: { id: string; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'dawn', label: 'เช้าตรู่' },
  { id: 'day', label: 'กลางวัน' },
  { id: 'evening', label: 'เย็น' },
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
