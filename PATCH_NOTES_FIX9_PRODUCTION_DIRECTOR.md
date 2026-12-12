# NOAR FIX9 — Production Director Upgrade

## เป้าหมาย
ยกระดับขั้น Visual Director / Cinematic Polish ให้เลือกภาษาภาพตามเหตุการณ์ และตรวจว่าค่าที่ส่งไปถึง renderer ถูกใช้งานจริง โดยไม่แก้บทพูดหรือเพิ่มข้อเท็จจริงใหม่

## สิ่งที่แก้

### 1) Camera grammar
- เพิ่ม `up`, `down`, `shake` ใน whitelist ของ Director ให้ตรงกับ `camera()` ใน `public/engine/player.js`
- ปรับ Cinematic Polish: `still` ถูกสงวนไว้ให้การ์ด/จังหวะหยุดคิด; ช็อตที่ไม่มีการ์ด/HUD จะเลือก push/pull/pan/up/down/shake ตามคำกริยา อารมณ์ และหน้าที่ของช็อต
- ใช้การเปลี่ยน BG ร่วมกับ Scene เป็นจุดเริ่มฉากใหม่
- เพิ่มตัวเลือกกล้องใหม่ใน MovieStudio UI

### 2) FX discipline
- เปลี่ยน `capFx` จากการตัดเฉพาะ soft FX แบบไม่รับประกันเพดาน เป็น hard cap ไม่เกิน 45% ของจำนวนช็อต
- ให้คะแนนความสำคัญของ FX จากอารมณ์ จุดพีค และความเกี่ยวข้องกับเหตุการณ์ ก่อนตัดเอฟเฟกต์ตกแต่งที่สำคัญน้อยกว่า
- ปกติใช้หนึ่ง FX ต่อช็อต; อนุญาตสอง FX เฉพาะจุดพีคที่ไม่มีการ์ด/HUD
- ปรับ Quality Gate ให้ตรวจเพดานเดียวกัน

### 3) HUD
- ลดเป้าหมาย HUD อัตโนมัติเป็นประมาณ 28% ของช็อต และจำกัดไม่เกิน 8 ช็อต
- ไม่สร้างป้ายชื่อฉาก/ชื่อตัวละครที่ไม่มีอยู่ในบทพูด เพื่อป้องกัน HUD ถูก verify ตัดทิ้ง
- เลือก HUD ตามเหตุการณ์จริง เช่น rec, target, warning, countdown, notify, scan และไม่วางติดกันหรือทับการ์ด

### 4) Transitions
- ใช้ Scene หรือ BG เปลี่ยนจริงเป็นเงื่อนไขของการเปลี่ยนฉาก
- เลือก transition จากชุดที่ renderer มีจริง: fade, black, white, iris, wipe, slide, zoom, glitch, blinds
- Quality Gate จะไม่มอง transition ที่เปลี่ยน BG แต่ชื่อ Scene เดิมว่าเป็น transition ผิดโดยอัตโนมัติ

### 5) Lighting ที่ renderer ใช้ได้จริง
- เพิ่ม `light` intensity ช่วง 0–1 ใน visual schema และ production types
- ส่งค่า `light` ผ่าน `buildProduction` และ `src/engine/adapter.ts` ไปยัง `player.js` ซึ่งเรียก `lightShafts()` จริง
- ถ้า Director ระบุ lighting note ว่ามีแสงย้อน/ลำแสง/ฝุ่นในลำแสง/แสงศักดิ์สิทธิ์ ระบบสามารถแปลงเป็น intensity ที่เหมาะสมได้

### 6) Quality Gate ที่เข้มขึ้น
- ลดเกณฑ์ตรวจ BG เดิมกินสัดส่วนจาก 65% เป็น 45%
- ลดเกณฑ์ FX สูงสุดเป็น 45%
- เพิ่มการตรวจกล้องนิ่งมากเกินไปในช็อตที่ไม่มีการ์ด
- ตรวจ camera repetition เข้มขึ้น และนับค่า light ที่ส่งถึง renderer เป็นข้อมูลแสงจริง

## หมายเหตุเกี่ยวกับ NOAR-presets-100k
ไฟล์ `pack_presets.js` เป็นตัวสร้าง preset จำนวนมากแบบ procedural สำหรับ FX/HUD/transition ไม่ใช่รายการที่ Director ปัจจุบันส่งเข้า renderer ได้โดยตรง การโหลดทุก variation เข้า runtime พร้อมกันอาจเพิ่มภาระตอนเริ่มเอนจินและทำให้ตัวเลือก AI กว้างเกินควบคุม FIX9 จึงใช้รหัสพื้นฐานที่ renderer ลงทะเบียนและตรวจสอบได้จริงก่อน ไม่เปิดใช้งาน generator ทั้งชุดโดยอัตโนมัติ

## ไฟล์หลักที่แก้
- `shared/director.ts`
- `shared/brain-v3/direct.ts`
- `src/types.ts`
- `src/engine/adapter.ts`
- `src/pages/MovieStudio.tsx`
- `scripts/test-vocab.ts`
- `scripts/test-hud.ts`

## การตรวจสอบ
- ตรวจ TypeScript diagnostics เฉพาะไฟล์ที่แก้แล้ว: ไม่พบ error ในไฟล์หลักที่แก้
- ยังไม่ได้รันชุดทดสอบเต็ม/production build เพราะ dependencies ของโปรเจกต์ไม่ได้ติดตั้งครบใน runtime นี้
