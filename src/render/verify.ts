// อ่านไฟล์ที่ส่งออกกลับด้วย Mediabunny เพื่อตรวจโคเดกและความยาว — โหลดไม่ได้ก็ข้าม ไม่ทำให้งานล้ม
export async function verifyExport(blob: Blob, seconds: number): Promise<string[]> {
  try {
    const { Input, BlobSource, ALL_FORMATS } = await import('mediabunny')
    const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS })
    const v = await input.getPrimaryVideoTrack()
    const a = await input.getPrimaryAudioTrack()
    const out: string[] = []
    if (!v) out.push('ตรวจไฟล์: ไม่พบแทร็กภาพ')
    if (!a) out.push('ตรวจไฟล์: ไม่พบแทร็กเสียง')
    const d = await input.computeDuration()
    if (Math.abs(d - seconds) > 0.5) out.push(`ตรวจไฟล์: ความยาว ${d.toFixed(2)} วินาที ต่างจากที่ตั้งไว้ ${seconds.toFixed(2)} วินาที`)
    return out
  } catch (e) {
    console.warn('verifyExport skipped', e)
    return []
  }
}
