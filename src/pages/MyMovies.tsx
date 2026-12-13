import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Cloud, FolderOpen } from 'lucide-react'
import { Button, Container, PageHeader, Tabs } from '../components/ui'
import MyCloudClips from '../components/MyCloudClips'
import { Gallery } from '../components/Covers'

type Tab = 'projects' | 'cloud'

export default function MyMovies() {
  const nav = useNavigate()
  const [tab, setTab] = useState<Tab>('projects')
  return (
    <Container wide className="pb-20">
      <PageHeader title="หนังของฉัน" subtitle="โปรเจกต์ที่บันทึกไว้และคลิปสำรองบนคลาวด์"
        actions={<Button variant="primary" onClick={() => nav('/create')}>สร้างหนังใหม่</Button>} />
      <div className="space-y-8">
        <Tabs<Tab> center value={tab} onChange={setTab} options={[
          { value: 'projects', label: 'โปรเจกต์', icon: FolderOpen },
          { value: 'cloud', label: 'คลิปบนคลาวด์', icon: Cloud },
        ]} />
        {tab === 'projects' ? <Gallery /> : <div className="mx-auto max-w-page"><MyCloudClips /></div>}
      </div>
    </Container>
  )
}
