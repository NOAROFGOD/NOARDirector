# NOAR v9.7 — HUD · ทรานซิชัน · เอฟเฟกต์ขอบจอ · 2.5D

## HUD บนจอ (public/engine/hud.js) — AI เรียกใช้ได้ ช็อตละ 1 อย่าง
quest, stat, warning, target, profile, place, countdown, notify, scan, rec
- ช็อตที่มีการ์ดข้อความจะไม่ใส่ HUD
- ตัวเลขบน HUD ต้องมีในบทหรือข้อมูลผู้ใช้ · โหมดบทผู้ใช้แสดงได้เฉพาะข้อความที่อยู่ในบทของช็อตนั้น

## ทรานซิชัน
fade, black (จอดำมืด), white, iris, wipe, slide, zoom, glitch, blinds

## เอฟเฟกต์ใหม่ (fx.js)
impact, heartbeat, electric, fireedge, goldedge, frost, shockwave, suspense, blackout, cinema

## ของถือ (people.js)
ย่อให้พอดีมือ มีจุดจับต่อชิ้น (ตาราง GRIP) และนิ้วโอบทับ

## 2.5D (depth25.js)
ความหนาของตัวตัด แสงด้านข้าง เงาทอดบนพื้น พารัลแลกซ์หลายชั้น ฉากหลังนุ่มตอนภาพใกล้
- ปิดได้ด้วย `flat: true` ใน story
- เรนเดอร์ช้าลงเมื่อไม่มี GPU (ในเครื่องทดสอบเพิ่มราว 40-70 ms ต่อเฟรม)
- แคชโต๊ะเบลอของฉาก th_classroom (เดิมเบลอใหม่ทุกเฟรม)

## ทดสอบ
test:vocab, test:hud, test:audio, test:render, test:admin และ test-modes ผ่าน
test-director ล้มที่บรรทัด 102 (intent ของช็อต 4) ตั้งแต่ก่อนแก้ ข้อตรวจอื่นในไฟล์ผ่านเมื่อข้ามบรรทัดนั้น
ยังไม่ได้รัน `npm run build` (ไม่มี node_modules) และยังไม่ได้ทดสอบกับ Workers AI จริง
