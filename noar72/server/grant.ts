import type { Env } from './lib'
import { today } from './auth'
import { PLAN_DAYS } from '../shared/plans'
export async function grant(db: NonNullable<Env['DB']>, user: string, plan: string) {
  // ต่ออายุแพ็กเกจเดิมที่ยังไม่หมด: นับต่อจากวันหมดอายุเดิม (เดิมนับจากวันนี้ ทำให้วันที่เหลือหายไป)
  const cur = await db.prepare('SELECT plan,plan_until FROM keys WHERE id=?').bind(user).first<{ plan: string; plan_until: string | null }>()
  const base = cur && cur.plan === plan && cur.plan_until && cur.plan_until > today() ? cur.plan_until : today()
  const until = new Date(Date.parse(base) + PLAN_DAYS * 86400_000).toISOString().slice(0, 10)
  await db.prepare('UPDATE keys SET plan=?, plan_until=? WHERE id=?').bind(plan, until, user).run()
}
