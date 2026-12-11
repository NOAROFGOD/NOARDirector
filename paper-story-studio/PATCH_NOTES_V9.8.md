# NOAR v9.8 — คลังฉาก สว่าง/มืด 106 ฉาก

- ไฟล์ใหม่ `public/engine/scenes_pack.js`: 53 สถานที่ × `_day` (สว่าง) / `_night` (มืด)
- `shared/engine-catalog.ts`: เพิ่ม PACK_PLACES และรวมเข้า ENGINE_BGS (รวม 173 ฉาก)
- `shared/director.ts`: ส่งรายชื่อฉากคู่ให้ AI เป็นชื่อฐานครั้งเดียว (ประหยัด token)
- `index.html`, `scripts/test-vocab.ts`: โหลดไฟล์ใหม่

ยังไม่ได้รัน `npm run build` และยังไม่ได้ทดสอบกับ Workers AI จริง (enum ของ bg ยาวขึ้น)
test-director ยังล้มที่จุดเดิม (intent ช็อต 4)
