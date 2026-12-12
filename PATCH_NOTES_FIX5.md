# NOAR fix5 = fix4 (บทวนลูป/Brain/คะแนน) + Cinematic Polish (HUD/เอฟเฟกต์/กล้อง/แสง-สี/เบลอ)

ฐาน: NOAR.zip + NOAR-fix3.zip (ไฟล์ชุดนี้ซ้อนทับ fix3)

## ส่วนที่ 1: fix4 (คงไว้ครบ)
- server/brain-v3.ts: ขั้นสำรวจความรู้ปิด thinking + retry, คะแนนต้องครบ 18 เกณฑ์, รับการแก้เฉพาะที่ดีขึ้นจริง, ตัดช็อตซ้ำท้ายเรื่อง, label below_gate
- shared/brain-v3/quality.ts: dropDuplicateTail()
- shared/director.ts: MIN_AI_SHOTS 14, จำนวนช็อตยืดหยุ่น 16-30, กฎหัวข้อลิสต์ "N วิธี"
- functions/api/generate.ts: ผู้ช่วยผู้กำกับ timeout 90 วินาที + retry

## ส่วนที่ 2: Cinematic Polish (ใหม่)
ข้อค้นพบ: lighting/atmosphere ที่ AI เขียนไม่เคยถูกเรนเดอร์ (เป็นแค่บันทึก), HUD ถูกจำกัดราว 1 ใน 5, ค่ากล้อง drift ถูกใช้เป็นค่ากลางเกือบทุกช็อต, tilt เบลอขอบบน/ล่างทับการ์ด/HUD
- shared/brain-v3/direct.ts
  - polishPlan() ใหม่ (ทำงานระหว่าง applyCraft และ repairPlan):
    - กล้อง: แทน drift ด้วย push (ฮุก/อารมณ์ตึง), pull (ต้นฉากใหม่/ปิดเรื่อง), left/right ไล่สายตา; ต้นฉากใหม่ใช้ wide; ฮุก/พีคอารมณ์ใช้ close; view ซ้ำ 3 ช็อตสลับ
    - แสง-สี: แปลง lighting/atmosphere + อารมณ์ + โทนเรื่อง เป็นโทนสีจริง (warm/cold/dark/memory) คงที่ต่อฉาก จำกัดไม่เกินครึ่งเรื่อง ไม่ย้อมสีเดียวทั้งเรื่อง
    - HUD: ราวหนึ่งในสามของช็อต ไม่ติดกัน ไม่ทับการ์ด: rec (ฮุก), profile (ชื่อตัวละครจากแผน), place (ชื่อฉากจากแผน), notify (ไลน์/โทร), warning, target, scan, countdown — ไม่แต่งตัวเลขหรือข้อเท็จจริง
    - เอฟเฟกต์ย้ำอารมณ์เฉพาะจุด (impact/heartbeat/sparkle) จำกัดจำนวน ไม่ติดกัน กันเอฟเฟกต์ท่วมจอ (<62% ของช็อต)
    - ทรานซิชันต้นฉากใหม่ตามความหมายบท (black=เวลาผ่าน, white=ความทรงจำ, glitch=มือถือ, zoom=ช็อก) สลับไม่ซ้ำ
  - repairPlan(): HUD ได้ถึง 40% (ไม่ติดกัน), ห้าม tilt ทับการ์ด/HUD และจำกัดจำนวน/ไม่ติดกัน, ห้ามโทนมืดซ้อน (night+dark, night+ฉากกลางคืน), ห้ามโทนอุ่นชนเย็น, เอฟเฟกต์แรงจำกัดจำนวนและไม่ทับการ์ด, โทนสีประจำฉากต่อเนื่องได้
- shared/director.ts: พรอมต์ภาพเน้นภาษากล้อง/โทนสี/HUD ราวหนึ่งในสาม, เพิ่ม FX ใหม่ vignette, bloom, ผ่อน cap HUD ของ reviewPlan เป็น 40%, พรอมต์ผู้ช่วยแจ้งว่า lighting ถูกแปลงเป็นโทนสีจริง
- public/engine/fx.js: tilt นุ่มขึ้น (6 แถบ blur สูงสุด 5px แทน 8px, copy เฉพาะแถบ, ข้ามเมื่อเบราว์เซอร์ไม่รองรับ canvas filter), FX ใหม่ vignette (ขอบมืดนุ่ม ไม่เบลอ) และ bloom (แสงฟุ้งอบอุ่น)
- functions/api/generate.ts: เรียก polishPlan ทั้งรอบแรกและรอบแก้ภาพ

## ทดสอบแล้ว
- TypeScript strict ผ่านสำหรับ direct.ts/quality.ts, syntax ผ่านทุกไฟล์ที่แก้ (fx.js ผ่าน node --check)
- จำลองแผน 12 ช็อต: กล้อง/HUD/โทนสี/ทรานซิชันกระจายตามที่ออกแบบ
## ยังไม่ได้ทดสอบ
- การเรนเดอร์จริงของ vignette/bloom/tilt ในเบราว์เซอร์ และการเรียก Workers AI จริง ควรดูผลหลัง deploy
