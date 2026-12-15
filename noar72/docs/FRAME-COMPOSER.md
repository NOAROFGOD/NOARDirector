# NOAR v4.2 — Frame Composer (จัดองค์ประกอบเฟรม)

แก้ปัญหา "AI สนใจแค่บทกับจัดฉาก ไม่คิดถึง HUD เอฟเฟกต์ การจัดวาง"

## สาเหตุเดิม
1. schema ที่ให้ AI เห็นมีแค่การ์ด + HUD — เอนจินวาด big/stamp/label/date/versus/number/bars/timeline ได้แต่ AI สั่งไม่ได้
2. HUD/FX ถูกเลือกด้วยโควตา "หนึ่งในสาม" ในคำสั่งเดียวที่ต้องคิด bg/กล้อง/ท่า/ของถือไปพร้อมกัน
3. repairPlan ลบ HUD ที่ติดกัน/ทับการ์ด แทนที่จะย้าย
4. ไม่มีใครตรวจตำแหน่งบนจอ (HUD vs การ์ด vs คำบรรยาย vs ใบหน้า)

## สิ่งที่เพิ่ม
| ไฟล์ | ทำอะไร |
|---|---|
| shared/brain-v3/compose.ts | **ขั้นใหม่** Gemma 1 คำสั่งต่อเรื่อง เห็นทั้งเรื่อง + แผนที่จอจริง + cues จากบท (ตัวเลข/ฉากใหม่/เทียบ/ยุค/หักมุม) เลือกชั้นบนจอ ไม่มีโควตา เขียน `focus` ทุกช็อต |
| shared/brain-v3/layout.ts | ตัวตรวจ/แก้การชนด้วยโค้ด 0 Neurons ใช้พิกัดจริงของเอนจิน: ชนกัน → แปลงเป็น HUD ชั้นล่าง, view ใกล้ → mid, FX แรง → vignette, HUD ติดกัน → ย้ายช็อต |
| shared/director.ts | PlanShot เพิ่ม big/stamp/label/date/versus/number/bars/timeline/compose + `layoutFields` ตรวจที่มาของข้อความ/ตัวเลข (โหมดบทผู้ใช้: ต้องเป็นคำในบทตรงตัว) + `engineOverlays` |
| shared/brain-v3/direct.ts | repairPlan ไม่ลบ HUD ที่ซ้อนการ์ดแล้ว (เอนจินย้ายลงล่างเอง) เพดาน HUD 50% |
| public/engine/hud.js | เลือกช่อง HUD จากรายการช่องว่าง หลบแผง (ขนาดจริง) / ใบหน้า / คำบรรยาย |
| src/engine/adapter.ts | พรีวิวส่ง card + ชั้นใหม่ให้เอนจิน (เดิมพรีวิวไม่ส่ง card เลย) |
| functions/api/generate.ts | เรียกขั้น compose หลังจัดภาพ + resolveLayout ในด่านโค้ดทั้งรอบแรกและรอบแก้ |

## ดูผลใน report.decisions
- `compose:applied_N_of_M;overlays_K` / `compose_skipped:no_budget` / `compose_failed`
- `layout_check:issues_X;notes_Y`
- report.applied ที่ rule ขึ้นต้น `layout:` = รายการที่ย้าย/แปลงชนิด

## งบ
ขั้น compose เสีย Neurons เพิ่ม 1 คำสั่ง (output ≤ 140 token/ช็อต) และกันงบผู้ช่วยผู้กำกับไว้ก่อนเสมอ (ASSISTANT_RESERVE) ถ้างบไม่พอจะข้ามและใช้ด่านโค้ดเดิม

## ทดสอบ
`npx tsx scripts/test-layout.ts` (0 Neurons) และ `node scripts/split-brain.mjs && npx tsx scripts/test-skill.ts`
