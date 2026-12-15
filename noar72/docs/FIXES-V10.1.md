# NOAR v10.1 — Code review & bug fixes

## Backend
1. **DDL ทุกคำขอ** — `guard`, `ensureAuthSchema`, `ensureAudioSchema` (WeakSet ผูกกับ binding ที่สร้างใหม่ทุกคำขอ จึงไม่เคยได้ผล), `ensureSlipSchema`, `ensureUsageSchema` รัน CREATE/ALTER ทุกคำขอ (10+ รอบ D1) → memo ครั้งเดียวต่อ isolate (`server/once.ts`)
2. **ลบโปรเจกต์ไม่ล้างข้อมูลที่ผูกอยู่** — `owners`, `project_versions` (สูงสุด 30 snapshot/โปรเจกต์ เต็ม JSON), `audio_projects` ค้างตลอดไป → ลบพร้อมกัน
3. **อัปโหลด MP4** — ถ้าไม่มี `Content-Length` ผ่านด่านจำกัด 90 MB ทันที → ตรวจขนาดจริงหลังอ่านด้วย + ปฏิเสธไฟล์ว่าง
4. **visual-review** — เรียก DeepSeek ซ่อม SVG ผ่าน `env.AI` ตรงๆ (ไม่มีเพดาน Neurons, ไม่บันทึกใน Admin) → ผ่าน `capAi` + `logAi`; ถ้าซ่อมล้ม ไม่ทิ้งผลตรวจของ Muse ที่หักโควตาไปแล้ว; แก้ `repairRejected` ถูกเขียนทับ
5. **generate** — ถ้า `refund()`/`logAi()` ล้มในขั้น error ผู้ใช้จะไม่ได้ข้อความ error (stream ปิดเงียบ) → ดัก error; `waitUntil(work())` ไม่มี `.catch`
6. **questions** — คอมเมนต์บอกว่ามีเพดานรายวันแต่ไม่มีจริง (เรียกซ้ำเผา Neurons ได้ไม่จำกัด) → เพิ่มเพดาน 40 ครั้ง/วัน/ผู้ใช้ (`QUESTIONS_PER_DAY`) ครบแล้วข้ามไปเขียนบทเลย
7. **ต่ออายุแพ็กเกจ** (`grant`) — เดิมนับ 30 วันจากวันนี้เสมอ ต่ออายุก่อนหมดแล้ววันที่เหลือหาย → นับต่อจากวันหมดเดิมเมื่อเป็นแพ็กเกจเดียวกัน
8. **โควตา TTS** — นับล่วงหน้าและไม่คืนเมื่อเสียงมาจาก cache → นับเฉพาะที่เรียก Provider จริง; `day()` ใน audio ใช้ UTC ขณะที่ระบบอื่นใช้เวลาไทย → ปรับเป็นเวลาไทย
9. คืนโควตา `count-1` อาจติดลบ → `MAX(0, …)`; ล้างแถว `quota` เก่ากว่า 3 วันตอน login

## Frontend
1. **กดเรนเดอร์ซ้ำ** — `start()`/`resumeJob()` เช็ก `ctrl` ก่อนหลาย `await` จึงเริ่มได้ 2 งานและหักโควตา 2 ครั้ง → เพิ่ม guard `starting`
2. **AudioContext รั่ว** — context ที่สร้างตอนกดปุ่มไม่เคยถูกปิดเมื่อเรนเดอร์เสร็จ (iOS จำกัดจำนวน) → ปิดใน `finally`
3. **generate()** — บรรทัดว่างใน NDJSON ทำให้ `JSON.parse` ล้มทั้งงาน → ข้ามบรรทัดว่าง

## Tests
เพิ่ม `scripts/test-server-fixes.ts` (memoAsync, grant) และต่อเข้า `npm test`

## ไม่ได้ทำ / ควรรู้
- ไม่มี network ในที่ตรวจ จึงรัน `npm install`, `vite build`, และทดสอบกับ D1/Workers AI จริงไม่ได้ — รันเทสต์ `tsx` ทั้ง 13 ชุดผ่าน และ typecheck เทียบก่อน/หลังไม่มี error ใหม่ (ฝั่ง React ตรวจเต็มไม่ได้เพราะไม่มี `@types/react`) กรุณารัน `npm run build` ในเครื่องก่อน deploy
- `slip.ts`: ถ้า `grant()` ล้มหลังบันทึกสลิป `passed` ผู้ใช้จะจ่ายแล้วไม่ได้แพ็กเกจและส่งสลิปซ้ำไม่ได้ (ref ถูกใช้แล้ว) — เป็นกรณีหายาก ควรให้แอดมินแก้มือหรือทำเป็น batch เดียวใน D1
- `generate.ts`: `directed` ถูกสร้างว่างเสมอ ทำให้ `plan.characters` ของโหมด AI ว่าง (โค้ดเดิมก่อนระบบ vector) — ยังไม่แตะเพราะกระทบ schema/Renderer

## v10.2 — GPT-OSS เขียนได้ 0 ช็อต
- **สาเหตุ**: `capAi` บังคับ `reasoning_effort: 'high'` ให้ GPT-OSS ทุกครั้ง และ `SCRIPT_MAX_TOKENS = 9000` รวม reasoning + บททั้งเรื่อง (T/D/C/L/S/V/A/M/E ภาษาไทย 14–30 ช็อต) → reasoning กินโทเคนหมดก่อนถึงบรรทัด `S|` แรก = 0 ช็อต. งบ Neurons ไม่ใช่สาเหตุ (9,000 โทเคน ≈ 245 หน่วย จากเพดาน GPT 1,700)
- `shared/budget.ts`: `capAi` เคารพ `reasoning_effort` ที่ผู้เรียกส่งมา
- `functions/api/generate.ts`: บทใช้ `low`, เพดาน 20,000 โทเคน (~545 หน่วย), ลองใหม่ 1 รอบถ้าได้ < 8 ช็อต, `readStream` แยก reasoning จากเนื้อบท + เก็บ `finish_reason`, ข้อความ error บอกสาเหตุจริง (โทเคนหมด/ไม่พบ `S|`)
