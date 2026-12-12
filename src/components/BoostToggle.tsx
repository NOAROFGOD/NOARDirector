import { useState } from 'react'
import { Zap } from 'lucide-react'
import { call } from '../api'
import { BOOST_STORY_BUDGET, STORY_BUDGET } from '../../shared/budget'
import { useSession } from './LoginGate'
import { Card, Toggle } from './ui'

/** สวิตช์ "งบไม่อั้น" เฉพาะ Admin (เซิร์ฟเวอร์ตรวจยศอีกชั้น) */
export default function BoostToggle() {
  const { me, refresh } = useSession()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (me.plan !== 'admin') return null

  const set = async (on: boolean) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await call('/api/admin', 'POST', { action: 'boost', on })
      await refresh()
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <Card className="flex items-start gap-3 p-4">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${me.boost ? 'bg-amber-100 text-amber-600' : 'bg-ink-800 text-ink-400'}`}><Zap size={18} /></span>
      <div className="min-w-0 flex-1">
        <Toggle
          label="เปิดงบไม่อั้น (Admin)"
          hint={`เพดานต่อเรื่อง ${(me.boost ? BOOST_STORY_BUDGET : STORY_BUDGET).toLocaleString()} Neurons · ปกติ ${STORY_BUDGET.toLocaleString()} · ใช้กับการสร้างของ Admin เท่านั้น`}
          checked={!!me.boost}
          onChange={set}
        />
        {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      </div>
    </Card>
  )
}
