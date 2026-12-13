import { Navigate, useSearchParams } from 'react-router-dom'
import { Bell, Brain, KeyRound, ReceiptText, Activity } from 'lucide-react'
import { useSession } from '../components/LoginGate'
import AdminPanel from '../components/AdminPanel'
import UsagePanel from '../components/UsagePanel'
import BrainPanel from '../components/BrainPanel'
import SlipReview from '../components/SlipReview'
import { Container, PageHeader, Tabs } from '../components/ui'

const TABS = ['users', 'notices', 'usage', 'brain', 'slips'] as const
type Tab = (typeof TABS)[number]

/** Admin console: รวมทุกเครื่องมือของผู้ดูแลไว้ในหน้าเดียว เข้าได้จากปุ่มเดียวบนแถบนำทาง */
export default function Admin() {
  const { me } = useSession()
  const [params, setParams] = useSearchParams()
  if (me.plan !== 'admin') return <Navigate to="/" replace />

  const q = params.get('tab') as Tab | null
  const tab: Tab = q && TABS.includes(q) ? q : 'users'
  const setTab = (t: Tab) => setParams(t === 'users' ? {} : { tab: t }, { replace: true })

  return (
    <Container wide className="pb-24">
      <PageHeader size="md" title="Admin console" subtitle="จัดการผู้ใช้ ตรวจการใช้งาน และดูแลระบบในที่เดียว" />
      <div className="mb-8">
        <Tabs<Tab> center value={tab} onChange={setTab} options={[
          { value: 'users', label: 'ผู้ใช้และคีย์', icon: KeyRound },
          { value: 'notices', label: 'แจ้งเตือน', icon: Bell },
          { value: 'usage', label: 'การใช้งาน AI', icon: Activity },
          { value: 'brain', label: 'NOAR Brain', icon: Brain },
          { value: 'slips', label: 'ตรวจสลิป', icon: ReceiptText },
        ]} />
      </div>
      <div className="mx-auto max-w-[900px]">
        {tab === 'users' || tab === 'notices'
          ? <AdminPanel section={tab} onSection={setTab} />
          : tab === 'usage'
            ? <UsagePanel />
            : tab === 'brain'
              ? <div className="rounded-tile bg-ink-800 p-5 sm:p-8"><BrainPanel /></div>
              : <SlipReview />}
      </div>
    </Container>
  )
}
