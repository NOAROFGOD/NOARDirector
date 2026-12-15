import { SESSION_SECONDS, adminUser, assertUsable, cookie, ensureAuthSchema, sha, today, type User } from '../../server/auth'
import { HttpError, json, readJson, type Ctx } from '../../server/lib'

const MAX_FAILS = 10 // ต่อ IP ต่อ 15 นาที กันเดารหัส Admin

// POST /api/login — ช่องเดียว ใส่ License Key หรือรหัส Admin
export const onRequestPost = async ({ request, env }: Ctx) => {
  try {
    const db = env.DB
    if (!env.ADMIN_KEY || !db) throw new HttpError(503, 'not_configured', 'Backend ยังตั้งค่าไม่ครบ (ADMIN_KEY / D1 ชื่อ DB)')
    await ensureAuthSchema(db)
    const key = String(((await readJson(request, 1000)) as { key?: unknown })?.key ?? '').trim()
    if (!key || key.length > 200) throw new HttpError(400, 'bad_request', 'กรุณากรอก License Key')

    const slot = `${today()}:login:${await sha(request.headers.get('cf-connecting-ip') ?? 'local')}:${Math.floor(Date.now() / 900_000)}`
    const tries = await db.prepare('INSERT INTO quota (k,count) VALUES (?,1) ON CONFLICT(k) DO UPDATE SET count=count+1 RETURNING count').bind(slot).first<{ count: number }>()
    if (tries!.count > MAX_FAILS) throw new HttpError(429, 'too_many', 'ลองผิดหลายครั้ง รอ 15 นาที')

    let user: User
    let ref: string
    if ((await sha(key)) === (await sha(env.ADMIN_KEY))) {
      user = adminUser()
      ref = await sha(env.ADMIN_KEY)
    } else {
      const find = async (k: string) => db.prepare('SELECT * FROM keys WHERE id=?').bind(await sha(k)).first<User & { banned: number }>()
      const u = (await find(key)) ?? (await find(key.toUpperCase()))
      if (!u) throw new HttpError(401, 'unauthorized', 'License Key ไม่ถูกต้อง')
      assertUsable(u)
      await db.prepare('UPDATE keys SET activated=COALESCE(activated,?) WHERE id=?').bind(new Date().toISOString(), u.id).run()
      user = u
      ref = u.id
    }
    await db.prepare('UPDATE quota SET count=MAX(0,count-1) WHERE k=?').bind(slot).run() // สำเร็จ ไม่นับ
    // ล้างแถวโควตาเก่า (คีย์ขึ้นต้นด้วยวันที่ YYYY-MM-DD) กันตารางโตไม่หยุด
    await db.prepare('DELETE FROM quota WHERE substr(k,1,10) < ?').bind(new Date(Date.now() + 7 * 3600_000 - 3 * 864e5).toISOString().slice(0, 10)).run().catch(() => {})
    await db.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()).run()
    const sid = crypto.randomUUID()
    await db.prepare('INSERT INTO sessions (id,user,ref,expires) VALUES (?,?,?,?)').bind(await sha(sid), user.id, ref, Date.now() + SESSION_SECONDS * 1000).run()
    const res = json({ ok: true, name: user.name, plan: user.plan })
    res.headers.set('Set-Cookie', cookie(sid, SESSION_SECONDS))
    return res
  } catch (e) {
    if (e instanceof HttpError) return json({ error: { code: e.code, message: e.message } }, e.status)
    console.error(e)
    return json({ error: { code: 'server_error', message: 'เกิดข้อผิดพลาดที่เซิร์ฟเวอร์' } }, 500)
  }
}
