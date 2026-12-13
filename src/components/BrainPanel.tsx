import { useEffect, useRef } from 'react'
import { mountBrainAdminPanel } from '../../shared/brain-v3/admin-panel.js'

export default function BrainPanel() {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => { if (el.current) mountBrainAdminPanel(el.current) }, [])
  return <div ref={el} />
}
