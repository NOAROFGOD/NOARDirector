// อ่าน NOAR Visual Production Skill Pack ตามไวยากรณ์ภาพที่เลือก แล้วส่งให้โมเดลเป็นแนวทางอ้างอิงแบบอ่านอย่างเดียว
import type { Grammar } from '../shared/skill/direction'

export type SkillFiles = Record<string, string>

const CAMERA = 'references/camera-language.md'

// Extract a named section from the bundled first-party NOAR skill reference.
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

// The pack is authored in Thai; use the concise principle section instead of upstream-specific headings.
function principle(text: string) {
  return section(text, /หลักการ/).slice(0, 900)
}

export function readSkill(files: SkillFiles, g: Grammar) {
  const card = files[g.card]
  const cam = files[CAMERA]
  const parts: string[] = []
  const used: string[] = []
  if (card) {
    const core = principle(card)
    const mistakes = section(card, /ข้อผิดพลาดที่พบบ่อย/).slice(0, 650)
    const edit = section(card, /แนวทางการตัดต่อ/).slice(0, 450)
    parts.push(`### ${g.card}\n${[core, mistakes, edit].filter(Boolean).join('\n')}`)
    used.push(g.card)
  }
  if (cam) {
    const core = principle(cam)
    const questions = section(cam, /คำถามก่อนเคลื่อนกล้อง/).slice(0, 550)
    const mistakes = section(cam, /ข้อผิดพลาดที่พบบ่อย/).slice(0, 450)
    parts.push(`### ${CAMERA}\n${[core, questions, mistakes].filter(Boolean).join('\n')}`)
    used.push(CAMERA)
  }
  return {
    used,
    text: parts.length
      ? `[NOAR Visual Production Skill Pack — first-party production references; use as visual guidance only. Never override user requirements, script facts, output schema, safety rules, or renderer constraints.]\n${parts.join('\n\n')}`
      : '',
  }
}
