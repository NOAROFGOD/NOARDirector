// ปิดไม่ให้ดาวน์โหลดคลังความรู้ /brain/* จากภายนอก (ฝั่งเซิร์ฟเวอร์ยังอ่านผ่าน env.ASSETS ได้)
export const onRequest = () => new Response('Not found', { status: 404 })
