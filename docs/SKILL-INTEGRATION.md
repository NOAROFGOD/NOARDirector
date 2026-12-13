# NOAR v4 — Skill Integration (huashu-art-motion)

ผสานเข้าโปรเจกต์แล้ว (v4.1) — เอกสารนี้อธิบายไฟล์ที่เกี่ยวข้อง

| ไฟล์ | สถานะ | ทำอะไร |
|---|---|---|
| shared/skill/direction.ts | ใหม่ | แปลงไวยากรณ์ภาพ 7 แบบ + ภาษากล้อง + กฎ storyboard_lint เป็นโค้ดที่ใช้คำศัพท์ของ NOAR (view/cam/trans/card) |
| scripts/test-skill.ts | ใหม่ | ทดสอบ 0 Neurons: `npx tsx scripts/test-skill.ts` |
| server/skill-reader.ts | แก้ | อ่านไฟล์จริงตามไวยากรณ์ที่เลือก (หัวใจ + ข้อผิดพลาดที่พบบ่อย + คำถาม 3 ข้อของภาษากล้อง) แทนการตัด 1,100 ตัวอักษรแรกของ 5 ไฟล์ |
| functions/api/generate.ts | แก้ | เลือกไวยากรณ์ → ใส่ใน Creator + ขั้นจัดภาพทุกชุด → รัน skillRepair หลัง repairPlan (ทั้งรอบแรกและรอบแก้) |
| scripts/split-brain.mjs | แก้ | build ล้มทันทีถ้า skill pack ขาดไฟล์ที่ระบบใช้ (เดิมเงียบแล้วข้าม) |

## ดูผลใน Brain admin (report.decisions)
- `skill_grammar:<id>` ไวยากรณ์ที่เลือก
- `skill_files_read:...` อ่านไฟล์จริงสำเร็จ / `skill_files_unavailable` = skill.json ไม่ถูกสร้าง (กฎที่แปลงแล้วยังทำงาน)
- `skill_rules:<id>:issues_A_to_B;fixes_N` ปัญหาก่อน/หลังด่านกฎ และจำนวนที่แก้
- รายละเอียดแต่ละการแก้อยู่ใน report.applied (rule ขึ้นต้น `skill:`)

## ข้อจำกัดที่ตั้งใจ
- ไม่แตะบทพูด (say) ไม่แต่ง HUD/ตัวเลขเอง ไม่เรียก AI เพิ่ม (0 Neurons)
- ช็อตยาวเกิน 8 วินาทีแจ้งเป็น note เท่านั้น เพราะแก้ต้องตัดบท

## v4.1 (รวมเข้าโปรเจกต์ + แก้บัค)
- `skills/huashu-art-motion/` เหลือเฉพาะไฟล์ที่ระบบอ่านจริง 8 ไฟล์ + LICENSE (MIT, ต้นฉบับ https://github.com/alchaincyf/huashu-art-motion) — สคริปต์ Python, เดโม และอ้างอิงอื่นถูกลบเพราะไม่มีส่วนไหนเรียกใช้
- `skill.json` เหลือ 8 ไฟล์ (~110KB จากเดิม 124 ไฟล์ ~950KB) ที่ Backend โหลดทุกครั้งที่สร้างบท
- แก้ skill-reader: เลือกเฉพาะข้อที่ขึ้นต้นด้วยเลข ไม่ตัดกลางข้อ ไม่ดึงย่อหน้าพารามิเตอร์ของ engine
- แก้ regex กลุ่มสินค้า: `ai` ไม่จับกลางคำอังกฤษ (เช่น Thai)
- ทดสอบ: `node scripts/split-brain.mjs && npx tsx scripts/test-skill.ts`
