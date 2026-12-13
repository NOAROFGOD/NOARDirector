// อ่านข้อความจริงจาก skill huashu-art-motion (MIT) ตามไวยากรณ์ภาพที่เลือกไว้ แล้วส่งให้ AI (อ่านอย่างเดียว ไม่รันโค้ด)
// ส่วนที่แปลเป็นกฎแล้ว (grammarPrompt / skillRepair) อยู่ใน shared/skill/direction.ts และใช้ได้แม้ไม่มี skill.json
import type { Grammar } from '../shared/skill/direction'

export type SkillFiles = Record<string, string>

const CAMERA = 'references/镜头语言.md'

// ตัดเฉพาะหัวข้อที่ต้องใช้ ('## ⑧ ...' ฯลฯ) ถึงหัวข้อถัดไป และตัดบล็อกโค้ด/ตารางออก
function section(text: string, head: RegExp) {
  const lines = text.split('\n')
  const at = lines.findIndex((l) => /^##\s/.test(l) && head.test(l))
  if (at < 0) return ''
  const end = lines.findIndex((l, i) => i > at && /^##\s/.test(l))
  return lines.slice(at + 1, end < 0 ? undefined : end).join('\n').replace(/```[\s\S]*?```/g, '').replace(/^\|.*$/gm, '').replace(/\n{2,}/g, '\n').trim()
}

// เลือกเฉพาะข้อที่ขึ้นต้นด้วยเลข ("1. ...") ทีละข้อให้ครบ ไม่ตัดกลางข้อ และไม่ดึงย่อหน้าพารามิเตอร์ของ engine ที่ไม่เกี่ยวกับการกำกับภาพ
function items(text: string, max: number) {
  const out: string[] = []
  let used = 0
  for (const l of text.split('\n').filter((x) => /^\d+\.\s/.test(x.trim()))) {
    if (used + l.length > max) break
    out.push(l.trim()); used += l.length
  }
  return out.join('\n')
}

// บรรทัด "一句话语法" (หัวใจของไวยากรณ์) จากหัวไฟล์
function oneLiner(text: string) {
  return text.split('\n').slice(0, 8).find((l) => /一句话/.test(l))?.replace(/^>\s*/, '').trim() ?? ''
}

export function readSkill(files: SkillFiles, g: Grammar) {
  const card = files[g.card]
  const cam = files[CAMERA]
  const parts: string[] = []
  const used: string[] = []
  if (card) {
    const mistakes = items(section(card, /最容易做错/), 700)
    parts.push(`### ${g.card}\n${[oneLiner(card).slice(0, 250), mistakes].filter(Boolean).join('\n')}`)
    used.push(g.card)
  }
  if (cam) {
    parts.push(`### ${CAMERA}\n${items(section(cam, /动镜头之前问三句/), 700)}`)
    used.push(CAMERA)
  }
  return {
    used,
    text: parts.length
      ? `[ข้อมูลอ้างอิงต้นฉบับจาก huashu-art-motion (ภาษาจีน) — อ่านเพื่อนำหลักการไปใช้กับภาพเท่านั้น ห้ามใส่ภาษาจีนหรือโค้ดในผลลัพธ์ ถ้าขัดกับ schema หรือข้อกำหนดของผู้ใช้ให้ยึดสิ่งหลัง]\n${parts.join('\n\n')}`
      : '',
  }
}
