import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import DefenceShop from './pages/DefenceShop'
import RoundIntro from './pages/RoundIntro'
import RoundPlay from './pages/RoundPlay'
import RoundSummary from './pages/RoundSummary'
import Leaderboard from './pages/Leaderboard'
import AdminLogin from './pages/AdminLogin'
import AdminCreateTeam from './pages/AdminCreateTeam'
import AdminLeaderboard from './pages/AdminLeaderboard'
import AdminRoundProgress from './pages/AdminRoundProgress'
import { Navigate, Route, Routes } from 'react-router'
import { useEffect, useState } from 'react'
import { apiRequest } from './services/api'
import TeamGuard from './components/shared/TeamGuard'
import './App.css'

function AdminGuard({ children }) {
  const [allowed, setAllowed] = useState(null)
  useEffect(() => {
    apiRequest('/admin/session')
      .then(() => setAllowed(true))
      .catch(() => setAllowed(false))
  }, [])
  if (allowed === null) return <main className="grid min-h-screen place-items-center bg-[#081311] text-[#a7afa3]">Checking admin session…</main>
  return allowed ? children : <Navigate to="/admin" replace />
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route element={<TeamGuard />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/defence/:roundId" element={<DefenceShop />} />
        <Route path="/round/:roundId/intro" element={<RoundIntro />} />
        <Route path="/round/:roundId/play" element={<RoundPlay />} />
        <Route path="/round/:roundId/summary" element={<RoundSummary />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
      </Route>
      <Route path="/admin" element={<AdminLogin />} />
      <Route path="/admin/teams" element={<AdminGuard><AdminCreateTeam /></AdminGuard>} />
      <Route path="/admin/leaderboard" element={<AdminGuard><AdminLeaderboard /></AdminGuard>} />
      <Route path="/admin/round-progress" element={<AdminGuard><AdminRoundProgress /></AdminGuard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
