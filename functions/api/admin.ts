import { HttpError, guard, json, readJson } from '../../server/lib'
import { sha, today, type User } from '../../server/auth'
import { ensureUsageSchema, openKey, sealKey } from '../../server/usage'

const only = (u?: User) => { if (u?.plan !== 'admin') throw new HttpError(403, 'forbidden', 'เฉพาะผู้ดูแล') }
const bad = (m: string) => new HttpError(400, 'bad_request', m)
const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10)

function newKey() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n, i) => (i && i % 4 === 0 ? '-' : '') + abc[n % abc.length]).join('')
}

export const FREE_NEURONS_PER_DAY = 10_000 // โควตาฟรีของ Workers AI ต่อวัน (ทั้งบัญชี)

export const onRequestGet = guard(async ({ user, request }, db) => {
  only(user)
  await ensureUsageSchema(db)
  const day = today()
  const since = addDays(day, -29)
  if (new URL(request.url).searchParams.get('view') === 'usage') return json(await usage(db, day))
  // ไม่ส่งคีย์ที่เข้ารหัสไว้ออกไป บอกแค่ว่าคัดลอกได้หรือไม่
  const { results: users } = await db.prepare(
    `SELECT k.id,k.name,k.plan,k.quota,k.expires,k.banned,k.hint,k.note,k.created,k.activated, (k.enc IS NOT NULL) AS copyable,
      COALESCE(u.neurons,0) AS neurons30, COALESCE(u.stories,0) AS stories30,
      COALESCE((SELECT count FROM quota WHERE k=?2 || ':ai:u:' || k.id),0) AS aiToday,
      COALESCE((SELECT count FROM quota WHERE k=?2 || ':tts:' || k.id),0) AS ttsToday
     FROM keys k LEFT JOIN (SELECT user, SUM(neurons) AS neurons, SUM(kind='story') AS stories FROM ai_usage WHERE day>=?1 GROUP BY user) u ON u.user=k.id
     ORDER BY COALESCE(k.created,'') DESC, k.name LIMIT 500`,
  ).bind(since, day).all()
  const { results: notices } = await db.prepare('SELECT * FROM notices ORDER BY t DESC LIMIT 50').all()
  return json({ users, notices, today: day })
})

/** ข้อมูลหลังบ้าน: Neurons ต่อวัน/ต่อเรื่อง/ต่อผู้ใช้ และตัวอักษรเสียงพากย์ */
async function usage(db: Parameters<Parameters<typeof guard>[0]>[1], day: string) {
  const sum = async (from: string) =>
    (await db.prepare("SELECT COALESCE(SUM(neurons),0) AS n, SUM(kind='story') AS s, SUM(kind='story_failed') AS f, SUM(kind='questions') AS q FROM ai_usage WHERE day>=?").bind(from).first<{ n: number; s: number; f: number; q: number }>())!
  const [d1, d7, d30] = [await sum(day), await sum(addDays(day, -6)), await sum(addDays(day, -29))]
  const all = (await db.prepare('SELECT COALESCE(SUM(neurons),0) AS n, COUNT(*) AS c FROM ai_usage').first<{ n: number; c: number }>())!
  const { results: daily } = await db.prepare(
    `SELECT day, ROUND(SUM(neurons),1) AS neurons, SUM(kind='story') AS stories, SUM(kind='story_failed') AS failed, SUM(kind='questions') AS questions
     FROM ai_usage WHERE day>=? GROUP BY day ORDER BY day DESC`,
  ).bind(addDays(day, -13)).all()
  let tts: unknown[] = []
  try { tts = (await db.prepare('SELECT day, chars FROM tts_usage WHERE day>=? ORDER BY day DESC').bind(addDays(day, -13)).all()).results } catch { /* ยังไม่เคยใช้เสียง */ }
  // รายเรื่อง: จาก Production ที่บันทึก (meta.neurons) — เรื่องก่อนเวอร์ชันนี้ไม่มีตัวเลข
  const { results: stories } = await db.prepare(
    `SELECT p.id, p.title, p.shots, p.updated,
      json_extract(p.data,'$.meta.source') AS source,
      json_extract(p.data,'$.meta.neurons.spent') AS neurons,
      json_extract(p.data,'$.meta.neurons.steps') AS steps,
      json_extract(p.data,'$.meta.duration') AS duration,
      COALESCE(k.name, CASE WHEN o.user='admin' THEN 'Admin' END, '-') AS owner,
      (SELECT MIN(t) FROM ai_usage a WHERE a.project=p.id) AS created
     FROM projects p LEFT JOIN owners o ON o.project=p.id LEFT JOIN keys k ON k.id=o.user
     ORDER BY COALESCE(created, p.updated) DESC LIMIT 100`,
  ).all()
  const { results: failed } = await db.prepare(
    `SELECT a.t, a.source, a.neurons, COALESCE(k.name, CASE WHEN a.user='admin' THEN 'Admin' END, '-') AS owner
     FROM ai_usage a LEFT JOIN keys k ON k.id=a.user WHERE a.kind='story_failed' ORDER BY a.t DESC LIMIT 20`,
  ).all()
  const { results: users } = await db.prepare(
    `SELECT a.user, COALESCE(k.name, CASE WHEN a.user='admin' THEN 'Admin' END, '-') AS name, k.hint,
      ROUND(SUM(a.neurons),1) AS neurons, SUM(a.kind='story') AS stories, SUM(a.kind='questions') AS questions, SUM(a.kind='story_failed') AS failed
     FROM ai_usage a LEFT JOIN keys k ON k.id=a.user WHERE a.day>=? GROUP BY a.user ORDER BY neurons DESC LIMIT 50`,
  ).bind(addDays(day, -29)).all()
  return {
    today: day,
    freePerDay: FREE_NEURONS_PER_DAY,
    totals: { today: d1, week: d7, month: d30, all },
    daily, tts, stories, failed, users,
  }
}

export const onRequestPost = guard(async ({ user, request, env }, db) => {
  only(user)
  const b = (await readJson(request, 4000)) as Record<string, unknown>
  const id = String(b.id ?? '')
  const plan = b.plan === 'plus' || b.plan === 'pro' ? b.plan : 'free'
  const quota = plan !== 'free' ? Math.min(1000, Math.max(1, Math.floor(Number(b.quota)) || 20)) : 3
  const name = text(b.name, 40) || 'ผู้ใช้'
  const days = Math.min(3650, Math.max(0, Math.floor(Number(b.days)) || 0))
  const find = async () => {
    const row = await db.prepare('SELECT expires FROM keys WHERE id=?').bind(id).first<{ expires: string | null }>()
    if (!row) throw new HttpError(404, 'not_found', 'ไม่พบคีย์ (อาจถูกลบไปแล้ว)')
    return row
  }

  switch (b.action) {
    case 'create': {
      const custom = text(b.key, 65).toUpperCase()
      if (custom && !/^[A-Z0-9-]{8,64}$/.test(custom)) throw bad('คีย์ต้องยาว 8-64 ตัว (A-Z, 0-9, -)')
      const key = custom || newKey()
      const hash = await sha(key)
      if (key === env.ADMIN_KEY!.toUpperCase() || (await db.prepare('SELECT 1 AS x FROM keys WHERE id=?').bind(hash).first()))
        throw new HttpError(409, 'duplicate', 'ใช้คีย์นี้ไม่ได้ ลองคีย์อื่น')
      const expires = days ? addDays(today(), days) : null
      await db.prepare('INSERT INTO keys (id,name,plan,quota,expires,banned,hint,note,created,enc) VALUES (?,?,?,?,?,0,?,?,?,?)')
        .bind(hash, name, plan, quota, expires, `${key.slice(0, 4)}••••${key.slice(-4)}`, text(b.note, 80), new Date().toISOString(), await sealKey(env.ADMIN_KEY!, key))
        .run()
      return json({ key, expires }) // ล็อกอินตรวจด้วย hash; สำเนาเข้ารหัสไว้ให้ Admin คัดลอกภายหลัง
    }
    case 'reveal': {
      const row = await db.prepare('SELECT enc FROM keys WHERE id=?').bind(id).first<{ enc: string | null }>()
      if (!row) throw new HttpError(404, 'not_found', 'ไม่พบคีย์ (อาจถูกลบไปแล้ว)')
      if (!row.enc) throw new HttpError(410, 'not_stored', 'คีย์นี้สร้างก่อนเวอร์ชันที่เก็บสำเนา จึงคัดลอกไม่ได้ (สร้างคีย์ใหม่แทนได้)')
      const key = await openKey(env.ADMIN_KEY!, row.enc)
      if (!key) throw new HttpError(410, 'not_stored', 'ถอดคีย์ไม่ได้ (ADMIN_KEY ถูกเปลี่ยนหลังสร้างคีย์นี้) ผู้ใช้ยังล็อกอินได้ตามปกติ')
      return json({ key })
    }
    case 'update':
      await find()
      await db.prepare('UPDATE keys SET name=?,note=?,plan_until=CASE WHEN plan=? THEN plan_until ELSE NULL END,plan=?,quota=?,banned=? WHERE id=?').bind(name, text(b.note, 80), plan, plan, quota, b.banned ? 1 : 0, id).run()
      return json({ ok: true })
    case 'extend': {
      const { expires } = await find()
      if (!days) throw bad('ระบุจำนวนวัน')
      if (!expires) throw bad('คีย์นี้ใช้ได้ตลอดชีพอยู่แล้ว')
      const next = addDays(expires > today() ? expires : today(), days) // ต่อจากวันเดิมถ้ายังไม่หมด
      await db.prepare('UPDATE keys SET expires=? WHERE id=?').bind(next, id).run()
      return json({ expires: next })
    }
    case 'delete':
      await find()
      await db.prepare('DELETE FROM keys WHERE id=?').bind(id).run()
      await db.prepare('DELETE FROM sessions WHERE user=?').bind(id).run() // เตะออกทันที
      await db.prepare('DELETE FROM notices WHERE target=?').bind(id).run()
      return json({ ok: true })
    case 'notice': {
      const body = text(b.text, 500)
      if (!body) throw bad('พิมพ์ข้อความก่อน')
      const target = String(b.target ?? 'all')
      if (target !== 'all') await db.prepare('SELECT 1 AS x FROM keys WHERE id=?').bind(target).first().then((r) => { if (!r) throw bad('ไม่พบผู้ใช้ปลายทาง') })
      const level = ['info', 'warn', 'promo'].includes(String(b.level)) ? String(b.level) : 'info'
      await db.prepare('INSERT INTO notices (id,t,title,text,level,target) VALUES (?,?,?,?,?,?)')
        .bind(crypto.randomUUID(), new Date().toISOString(), text(b.title, 60) || 'ประกาศ', body, level, target)
        .run()
      return json({ ok: true })
    }
    case 'boost': {
      const on = b.on === true
      await db.prepare("INSERT OR REPLACE INTO settings (k,v) VALUES ('admin_boost',?)").bind(on ? '1' : '0').run()
      return json({ boost: on })
    }
    case 'deleteNotice':
      await db.prepare('DELETE FROM notices WHERE id=?').bind(id).run()
      return json({ ok: true })
    default:
      throw bad('คำสั่งไม่ถูกต้อง')
  }
})
