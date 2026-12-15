import type { Plan, Production, DirectorRequest } from '../shared/director'
import type { Env } from './lib'

type DB = NonNullable<Env['DB']>

const MEMORY_TABLE = `CREATE TABLE IF NOT EXISTS noar_autonomy_memory (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, topic_key TEXT NOT NULL,
  summary TEXT NOT NULL, created_at TEXT NOT NULL
)`
const LEARNING_TABLE = `CREATE TABLE IF NOT EXISTS noar_learning_events (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, topic_key TEXT NOT NULL, score REAL,
  issue_count INTEGER NOT NULL, lessons TEXT NOT NULL, created_at TEXT NOT NULL
)`
const topicKey = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 100) || 'general'

/** Read only recent, user-scoped lessons and continuity notes. */
export async function loadAutonomyContext(db: DB, userId: string, req: DirectorRequest) {
  await db.prepare(MEMORY_TABLE).run()
  await db.prepare(LEARNING_TABLE).run()
  const key = topicKey(req.topic)
  const [memory, lessons] = await Promise.all([
    db.prepare('SELECT kind,summary,created_at FROM noar_autonomy_memory WHERE user_id=? ORDER BY created_at DESC LIMIT 8').bind(userId).all<{kind:string;topic_key:string;summary:string;created_at:string}>(),
    db.prepare('SELECT score,issue_count,lessons FROM noar_learning_events WHERE user_id=? ORDER BY created_at DESC LIMIT 8').bind(userId).all<{score:number|null;issue_count:number;lessons:string}>(),
  ])
  const words = key.split(/\s+/).filter(w => w.length > 2)
  const relevant = memory.results.filter(x => x.kind === 'continuity' && (x.topic_key === key || words.some(w => x.topic_key.includes(w))))
  const memoryText = relevant.map(x => `- [${x.kind}] ${x.summary}`).join('\n').slice(0, 2600)
  const lessonText = lessons.results.map(x => `- คะแนน ${x.score ?? 'ไม่ระบุ'} / ปัญหา ${x.issue_count}: ${x.lessons}`).join('\n').slice(0, 2200)
  return [memoryText ? `ความจำผลงานก่อนหน้า (ใช้เป็นบริบท ไม่ใช่ข้อเท็จจริงใหม่):\n${memoryText}` : '', lessonText ? `บทเรียนจาก QA ก่อนหน้า:\n${lessonText}` : ''].filter(Boolean).join('\n\n')
}

/** Compact story bible used between script, visual direction and renderer checks. */
export function buildContinuityContext(plan: Plan) {
  const characters = plan.characters || []
  const shots = plan.shots || []
  const cast = characters.map(c => `${c.model}: ${c.name}${c.role ? ` (${c.role})` : ''}`).join('; ')
  const scenes = [...new Set(shots.map(s => s.scene).filter(Boolean))]
  const props = new Map<string, number>()
  for (const shot of shots) for (const item of shot.items || []) if (!characters.some(c => c.model === item)) props.set(item, (props.get(item) || 0) + 1)
  const recurring = [...props.entries()].filter(([, n]) => n > 1).map(([id, n]) => `${id} (${n} ช็อต)`)
  return [
    `CAST LOCK: ${cast || 'ไม่มีตัวละครระบุ'}`,
    `SCENE ORDER: ${scenes.join(' → ')}`,
    `RECURRING PROPS: ${recurring.join(', ') || 'ไม่มีพร็อพหลักที่ต้องติดตาม'}`,
    'CONTINUITY RULE: ห้ามเปลี่ยนตัวละคร/ชื่อ/บทบาท/สถานที่/พร็อพหลักโดยไม่มีเหตุการณ์รองรับ; ของที่ถือหรือวางต้องคงสถานะจนมีการส่งต่อ/วาง/ทำหายให้เห็น; เวลาและทิศทางการเดินทางต้องต่อเนื่อง.',
  ].join('\n')
}

/** Persist only compact derived notes and QA lessons, never full scripts or private dialogue. */
export async function persistAutonomyOutcome(db: DB, userId: string, production: Production, quality: {score?:number; issues:string[]; notes?:string[]}) {
  await db.prepare(MEMORY_TABLE).run()
  await db.prepare(LEARNING_TABLE).run()
  const at = new Date().toISOString()
  const key = topicKey(production.meta.topic)
  const cast = production.characters.map(c => `${c.name}(${c.model})`).join(', ').slice(0, 500)
  const scenes = production.scenes.map(s => `${s.title}:${s.bg}`).join(' → ').slice(0, 900)
  const recurringProps = [...new Set(production.timeline.flatMap(s => s.items || []).filter(x => !production.characters.some(c => c.model === x)))].slice(0, 30).join(', ')
  const continuity = `เรื่อง ${production.plan.title}; ตัวละคร ${cast}; ลำดับฉาก ${scenes}; พร็อพที่ใช้ ${recurringProps}`.slice(0, 1800)
  const lessons = [...quality.issues, ...(quality.notes || [])].slice(0, 12).join(' | ') || 'ผ่านการตรวจโดยไม่พบปัญหาค้าง'
  await db.prepare('INSERT INTO noar_autonomy_memory (id,user_id,kind,topic_key,summary,created_at) VALUES (?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), userId, 'continuity', key, continuity, at).run()
  await db.prepare('INSERT INTO noar_learning_events (id,user_id,topic_key,score,issue_count,lessons,created_at) VALUES (?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), userId, key, quality.score ?? null, quality.issues.length, lessons.slice(0, 1600), at).run()
  await db.prepare("DELETE FROM noar_autonomy_memory WHERE user_id=? AND id NOT IN (SELECT id FROM noar_autonomy_memory WHERE user_id=? ORDER BY created_at DESC LIMIT 40)").bind(userId, userId).run()
  await db.prepare("DELETE FROM noar_learning_events WHERE user_id=? AND id NOT IN (SELECT id FROM noar_learning_events WHERE user_id=? ORDER BY created_at DESC LIMIT 40)").bind(userId, userId).run()
}
