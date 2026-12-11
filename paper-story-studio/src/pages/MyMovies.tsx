import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Button, PageHeader } from '../components/ui'
import { SavedProjects } from '../components/ProjectTools'

export default function MyMovies() {
  const nav = useNavigate()
  return (
    <>
      <PageHeader title="My Movies" subtitle="โปรเจกต์ที่บันทึกไว้" actions={<Button variant="primary" icon={Plus} onClick={() => nav('/create')}>สร้างหนังใหม่</Button>} />
      <SavedProjects />
    </>
  )
}
