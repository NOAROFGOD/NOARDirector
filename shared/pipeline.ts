// OUTPUT G: เอกสารกลาง ผู้กำกับ (GLM) → ผู้ผลิตภาพ (DeepSeek) / DeepSeek คืนได้แค่ VectorPlan
export interface GCharacter { id: string; name: string; role: string; look: string }
export interface GShot { id: string; scene: string; narration: string; characterIds: string[] }
export interface OutputG {
  version: 1
  g1: { title: string; genre: string; aspectRatio: '9:16'; resolution: '1080x1920'; estimatedSec: number; timing: 'estimate' }
  g2: GCharacter[]
  g3g4: GShot[]
  g5: null // ยังไม่มีข้อมูลเพลง/เสียง ห้ามเติมเอง
  g6: string[]
}
export interface SourceShot { scene?: string; say: string; who?: string }

export function buildOutputG(meta: { title: string; genre: string }, characters: { name: string; role: string; look?: string }[], script: SourceShot[]): OutputG {
  const g2 = characters.map((c, i) => ({ id: `C${i + 1}`, name: c.name, role: c.role, look: c.look ?? '' }))
  return {
    version: 1,
    g1: { ...meta, aspectRatio: '9:16', resolution: '1080x1920', estimatedSec: Math.round(script.reduce((a, s) => a + s.say.length, 0) / 11), timing: 'estimate' },
    g2,
    g3g4: script.map((s, i) => ({
      id: `S${String(i + 1).padStart(2, '0')}`, scene: s.scene ?? '', narration: s.say,
      characterIds: g2.filter((c) => c.name && (s.who === c.name || s.say.includes(c.name))).map((c) => c.id),
    })),
    g5: null,
    g6: ['same character = same face, hair, outfit, colors', 'same scene name = same background', 'no invented numbers, sources or characters'],
  }
}

export function validateOutputG(g: OutputG, script: SourceShot[]) {
  const errors: string[] = [], warnings: string[] = []
  if (!g.g3g4.length || g.g3g4.length !== script.length) errors.push('จำนวนช็อตไม่ตรงกับบท')
  if (g.g3g4.some((s, i) => !s.narration.trim() || s.narration !== script[i]?.say)) errors.push('บทพูดว่างหรือถูกเปลี่ยน')
  if (new Set(g.g3g4.map((s) => s.id)).size !== g.g3g4.length) errors.push('Shot ID ซ้ำ')
  if (g.g2.some((c) => !c.look)) warnings.push('บางตัวละครไม่มีคำอธิบายรูปลักษณ์ ภาพอาจไม่คงที่')
  if (g.g3g4.some((s) => /[0-9๐-๙]/.test(s.narration))) warnings.push('บทมีตัวเลข ระบบยืนยันที่มาไม่ได้ กรุณาตรวจเอง')
  return { status: errors.length ? 'BLOCKED' : warnings.length ? 'WARNING' : 'PASS', errors, warnings }
}

/** ส่งเป็นข้อความบรรทัดสั้นเพื่อประหยัด token */
export function outputGText(g: OutputG): string {
  const one = (s: string) => s.replace(/\s+/g, ' ').trim()
  return [
    `G1 title: ${one(g.g1.title)} | genre/style: ${g.g1.genre} | 9:16`,
    ...(g.g2.length ? ['G2 characters:', ...g.g2.map((c) => [c.id, c.name, c.role, c.look].map(one).filter(Boolean).join(' | '))] : []),
    `G6: ${g.g6.join('; ')}`,
    'SHOTS (id | scene | characters | narration):',
    ...g.g3g4.map((s) => `${s.id} | ${one(s.scene) || '-'} | ${s.characterIds.join(',') || '-'} | ${one(s.narration)}`),
  ].join('\n')
}

// ── PART 14: ภาพสำรองเมื่อผู้ผลิตภาพล้ม บทจะไม่หาย ──
const FALLBACK_BG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 192"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a4a"/><stop offset="1" stop-color="#0b1020"/></linearGradient></defs><rect width="108" height="192" fill="url(#g)"/></svg>'
export const fallbackVector = (count: number) => ({
  art: { bg1: FALLBACK_BG } as Record<string, string>,
  shots: Array.from({ length: count }, () => ({ bg: 'bg1', actors: [] as string[], cam: 'in' })),
})

// ── PART 12: ตรวจผลภาพด้วยโค้ด ──
const digits = (s: string) => s.replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50)).replace(/,/g, '').match(/\d+(\.\d+)?/g) ?? []

export function checkVector<S extends { actors: string[]; label?: string }, V extends { shots: S[] }>(vector: V, lines: string[]) {
  const warnings: string[] = []
  let removed = 0
  const shots = vector.shots.map((s, i) => {
    if (!s.label) return s
    const said = new Set(digits(lines[i] ?? ''))
    if (digits(s.label).every((n) => said.has(n))) return s
    removed++
    return { ...s, label: undefined }
  })
  if (removed) warnings.push(`ตัดข้อความบนจอ ${removed} จุด เพราะมีตัวเลขที่ไม่อยู่ในบท`)
  const empty = shots.filter((s) => !s.actors.length).length
  if (empty > shots.length / 2) warnings.push(`${empty}/${shots.length} ช็อตไม่มีตัวละครหรือวัตถุ ภาพอาจเรียบ`)
  return { vector: { ...vector, shots } as V, warnings }
}
