// ส่งไฟล์ให้ผู้ใช้: ดาวน์โหลดตรง หรือเมนูแชร์ของระบบ (iPhone: บันทึกลงรูปภาพ/ไฟล์ได้จากเมนูแชร์)
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 120_000)
}

export function canShareFile(blob: Blob, name: string): boolean {
  try {
    const f = new File([blob], name, { type: blob.type })
    return !!(navigator.canShare && navigator.canShare({ files: [f] }))
  } catch { return false }
}

export async function shareBlob(blob: Blob, name: string): Promise<boolean> {
  try {
    await navigator.share({ files: [new File([blob], name, { type: blob.type })], title: name })
    return true
  } catch (e) {
    return (e as Error)?.name === 'AbortError' // ผู้ใช้ปิดเมนูเอง ไม่ใช่ข้อผิดพลาด
  }
}
