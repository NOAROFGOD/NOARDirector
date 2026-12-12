# NOAR v9.3 — Creative Director + HUD Patch

## เป้าหมาย
ยกระดับการกำกับภาพทั้ง AI CREATOR และ USER SCRIPT โดยไม่แก้บทพูดต้นฉบับ และทำให้ผู้ใช้เห็นว่า AI กำลังทำงานขั้นไหนบนหน้าจอ

## สิ่งที่เปลี่ยน
- `shared/director.ts`
  - เพิ่ม background catalog ที่ renderer รองรับอยู่แล้วเข้าไปในรายการที่ AI เลือกได้ เช่น `heaven`, เมืองกลางวัน/กลางคืน, ห้องทดลอง, ห้องเรียน, ถ้ำ, เมืองโบราณ, น้ำท่วม, ภูเขาไฟ, เมืองร้าง, ทะเล, ใต้น้ำ, ยุคน้ำแข็ง และฉากกราฟิก
  - เพิ่มแนวคิด visual arc, ความหลากหลายของสถานที่, การเลือกวัตถุให้ตรงบท, safe area แนวตั้ง และการห้ามใช้ action/intent ซ้ำแบบไร้เหตุผล
  - ให้ NOAR Creative Director เรียกผู้ช่วย GLM ทุกเรื่องเมื่อมีงบเพียงพอ แทนการรอเฉพาะบางกรณี
  - เพิ่ม quality checks สำหรับฉากหลังซ้ำ การ์ดอ่านยาก action ซ้ำ และ intent ทั่วไปเกินไป
  - อนุญาตให้ผู้ช่วยปรับ `items` และ `bg` ตาม whitelist โดยไม่แตะบทพูด/ตัวละคร
- `functions/api/generate.ts`
  - ส่งสถานะ Creator, Visual Director, Quality Gate และ Creative Director พร้อมชื่อโมเดล/รายละเอียด/การใช้ Neurons ไปยังหน้าเว็บ
- `src/api.ts`
  - เพิ่มชนิดข้อมูล progress สำหรับ HUD
- `src/pages/CreateMovie.tsx`
  - เพิ่ม NOAR AI DIRECTOR HUD แสดงขั้นตอน, โมเดลที่กำลังทำงาน, progress, เวลา และ Neurons ที่ใช้
- `src/data/mock.ts`
  - เพิ่มฉากที่มีอยู่ใน renderer แต่เดิม AI เลือกไม่ได้เข้า catalog กลาง เพื่อให้เลือกใช้ได้จริงทั้ง AI และหน้าจอแก้ไข

## ข้อคงเดิม / ข้อจำกัด
- USER SCRIPT ยังคงล็อกบทพูดเดิมและไม่เพิ่มการ์ดข้อความที่ไม่มีในบท
- การกำกับภาพยังเลือกจาก assets/backgrounds ที่มีใน renderer ไม่ได้สร้างภาพถ่ายหรือ asset ใหม่จากศูนย์
- action/lighting/atmosphere เป็น metadata สำหรับกำกับและตรวจคุณภาพ; ภาพที่ renderer แสดงจริงขึ้นกับ background, items, view, cam และ mood ที่รองรับ
- ถ้า budget ไม่เหลือพอสำหรับ GLM ระบบจะแสดง warning และใช้ภาพที่มี แทนการแสร้งว่าผู้ช่วยทำงานสำเร็จ

## การตรวจสอบ
- ตรวจ syntax transpilation ของไฟล์ TypeScript/TSX ที่แก้ทั้ง 5 ไฟล์แล้วผ่าน
- ยังไม่ได้รัน integration/build เต็มระบบ เพราะ dependencies ไม่สามารถติดตั้งได้ภายในเวลาที่มีใน environment นี้
