import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Cloud, FolderOpen, Plus } from 'lucide-react'
import { Button, PageHeader, Tabs } from '../components/ui'
import MyCloudClips from '../components/MyCloudClips'
import { SavedProjects } from '../components/ProjectTools'

type Tab = 'projects' | 'cloud'

export default function MyMovies() {
  const nav = useNavigate()
  const [tab, setTab] = useState<Tab>('projects')
  return (
    <>
      <PageHeader eyebrow="ผลงาน" icon={FolderOpen} title="หนังของฉัน" subtitle="โปรเจกต์ที่บันทึกไว้และคลิปสำรองบนคลาวด์"
        actions={<Button variant="primary" icon={Plus} onClick={() => nav('/create')}>สร้างหนังใหม่</Button>} />
      <div className="mx-auto max-w-3xl space-y-5">
        <Tabs<Tab> value={tab} onChange={setTab} options={[
          { value: 'projects', label: 'โปรเจกต์', icon: FolderOpen },
          { value: 'cloud', label: 'คลิปบนคลาวด์', icon: Cloud },
        ]} />
        {tab === 'projects' ? <SavedProjects /> : <MyCloudClips />}
      </div>
    </>
  )
}
