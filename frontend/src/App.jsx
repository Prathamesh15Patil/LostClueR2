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
import { Navigate, Route, Routes } from 'react-router'
import { useEffect, useState } from 'react'
import { apiRequest } from './services/api'
import './App.css'

function TeamGuard({ children }) {
  const [allowed, setAllowed] = useState(null)
  useEffect(() => {
    apiRequest('/teams/me')
      .then(() => setAllowed(true))
      .catch(() => setAllowed(false))
  }, [])
  if (allowed === null) return <main className="grid min-h-screen place-items-center bg-[#081311] text-[#a7afa3]">Checking team session…</main>
  return allowed ? children : <Navigate to="/" replace />
}

function AdminGuard({ children }) {
  const [allowed, setAllowed] = useState(null)
  useEffect(() => {
    apiRequest('/admin/')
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
      <Route path="/dashboard" element={<TeamGuard><Dashboard /></TeamGuard>} />
      <Route path="/defence/:roundId" element={<TeamGuard><DefenceShop /></TeamGuard>} />
      <Route path="/round/:roundId/intro" element={<TeamGuard><RoundIntro /></TeamGuard>} />
      <Route path="/round/:roundId/play" element={<TeamGuard><RoundPlay /></TeamGuard>} />
      <Route path="/round/:roundId/summary" element={<TeamGuard><RoundSummary /></TeamGuard>} />
      <Route path="/leaderboard" element={<TeamGuard><Leaderboard /></TeamGuard>} />
      <Route path="/admin" element={<AdminLogin />} />
      <Route path="/admin/teams" element={<AdminGuard><AdminCreateTeam /></AdminGuard>} />
      <Route path="/admin/leaderboard" element={<AdminGuard><AdminLeaderboard /></AdminGuard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
