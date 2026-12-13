import { Navigate, Route, Routes } from 'react-router-dom'
import { useDraft } from './store'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import CreateMovie from './pages/CreateMovie'
import StorySetup from './pages/StorySetup'
import MovieStudio from './pages/MovieStudio'
import RenderCenter from './pages/RenderCenter'
import MyMovies from './pages/MyMovies'
import Settings from './pages/Settings'
import Account from './pages/Account'
import SlipPay from './pages/SlipPay'
import Admin from './pages/Admin'

export default function App() {
  const empty = !useDraft().draft.shots.length // ยังไม่มีบท ให้ไปสร้างก่อน
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="create" element={<CreateMovie />} />
        <Route path="story" element={empty ? <Navigate to="/create" replace /> : <StorySetup />} />
        <Route path="studio" element={empty ? <Navigate to="/create" replace /> : <MovieStudio />} />
        <Route path="render" element={<RenderCenter />} />
        <Route path="movies" element={<MyMovies />} />
        <Route path="settings" element={<Settings />} />
        <Route path="account" element={<Account />} />
        <Route path="pay" element={<SlipPay />} />
        <Route path="admin" element={<Admin />} />
        <Route path="admin-slips" element={<Navigate to="/admin?tab=slips" replace />} />
        <Route path="*" element={<Dashboard />} />
      </Route>
    </Routes>
  )
}
