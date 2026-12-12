import type { Env } from './lib'
import { today } from './auth'
import { PLAN_DAYS } from '../shared/plans'
export async function grant(db: NonNullable<Env['DB']>, user: string, plan: string) {
  const until = new Date(Date.parse(today()) + PLAN_DAYS * 86400_000).toISOString().slice(0, 10)
  await db.prepare('UPDATE keys SET plan=?, plan_until=? WHERE id=?').bind(plan, until, user).run()
}
