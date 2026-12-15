// ทดสอบการแก้ไขฝั่งเซิร์ฟเวอร์ v10.1: memoAsync (DDL ครั้งเดียว) และ grant (ต่ออายุแพ็กเกจนับต่อจากวันหมดอายุเดิม)
import { memoAsync } from '../server/once'
import { grant } from '../server/grant'
import { today } from '../server/auth'
import { PLAN_DAYS } from '../shared/plans'

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const plus = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)

// memoAsync: เรียกซ้ำไม่รันซ้ำ, ล้มแล้วลองใหม่ได้
let runs = 0
const once = memoAsync(async () => { runs++ })
await once(); await once(); await Promise.all([once(), once()])
ok(runs === 1, 'memoAsync รันครั้งเดียวแม้เรียกพร้อมกัน')
let n = 0
const flaky = memoAsync(async () => { if (++n === 1) throw new Error('boom') })
await flaky().catch(() => {})
await flaky()
ok(n === 2, 'memoAsync ลองใหม่หลังล้ม')

// grant ด้วย DB จำลอง
function fakeDb(row: { plan: string; plan_until: string | null }) {
  const saved: { plan?: string; until?: string } = {}
  const db: any = {
    prepare: (sql: string) => ({
      bind: (...v: unknown[]) => ({
        first: async () => row,
        run: async () => { if (/^UPDATE keys/.test(sql)) { saved.plan = v[0] as string; saved.until = v[1] as string } },
      }),
    }),
  }
  return { db, saved }
}
let t = fakeDb({ plan: 'plus', plan_until: plus(today(), 10) })
await grant(t.db, 'u', 'plus')
ok(t.saved.until === plus(today(), 10 + PLAN_DAYS), 'ต่ออายุ plus ที่ยังไม่หมด: นับต่อจากวันหมดเดิม')
t = fakeDb({ plan: 'plus', plan_until: plus(today(), -3) })
await grant(t.db, 'u', 'plus')
ok(t.saved.until === plus(today(), PLAN_DAYS), 'แพ็กเกจหมดแล้ว: นับจากวันนี้')
t = fakeDb({ plan: 'plus', plan_until: plus(today(), 10) })
await grant(t.db, 'u', 'pro')
ok(t.saved.plan === 'pro' && t.saved.until === plus(today(), PLAN_DAYS), 'อัปเกรดเป็น pro: นับจากวันนี้ ไม่เอาวันของ plus มาปน')
t = fakeDb({ plan: 'free', plan_until: null })
await grant(t.db, 'u', 'plus')
ok(t.saved.until === plus(today(), PLAN_DAYS), 'ผู้ใช้ฟรีซื้อครั้งแรก')

if (fails) { console.error(`${fails} failed`); process.exit(1) }
console.log('Server fix tests passed')
