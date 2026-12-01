import { useEffect, useState } from 'react'
import { apiRequest } from '../services/api'
import LoadingState from '../components/shared/LoadingState'
import ErrorState from '../components/shared/ErrorState'
import { Link, useNavigate } from 'react-router'

export default function AdminLeaderboard() {
  const navigate = useNavigate()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => { apiRequest('/admin/').then(setRows).catch((e) => setError(e.message)) }, [])

  async function logout() {
    await apiRequest('/admin/logout', { method: 'POST' })
    navigate('/admin')
  }

  if (error) return <ErrorState message={error} />
  if (!rows) return <LoadingState message="Loading team standings…" />

  return (
    <main className="min-h-screen bg-[#081311] text-[#f3edda]">
      <aside className="fixed bottom-0 left-0 top-0 hidden w-56 border-r border-[#d7ad52]/15 bg-[#0c1a17] p-5 md:block">
        <h2 className="text-sm font-bold text-[#d7ad52]">Treasure Hunt Admin</h2>
        <nav className="mt-8 grid gap-2 text-sm"><Link to="/admin/teams" className="rounded-md px-4 py-3 text-[#a7afa3]">Teams</Link><Link to="/admin/leaderboard" className="rounded-md bg-[#d7ad52]/15 px-4 py-3">Leaderboard</Link><Link to="/admin/round-progress" className="rounded-md px-4 py-3 text-[#a7afa3]">Round progress</Link><button onClick={logout} className="mt-4 px-4 py-3 text-left text-[#a7afa3]">Logout</button></nav>
      </aside>
      <div className="md:ml-56 p-6 md:p-10">
        <nav className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm md:hidden">
          <div className="flex flex-wrap gap-4">
            <Link to="/admin/teams">Teams</Link>
            <Link to="/admin/leaderboard">Leaderboard</Link>
            <Link to="/admin/round-progress">Round progress</Link>
          </div>
          <button onClick={logout}>Logout</button>
        </nav>
        <h1 className="mb-6 text-3xl font-semibold">Leaderboard</h1>
        <div className="max-w-3xl overflow-hidden rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17]">
          <table className="w-full"><thead><tr className="border-b border-[#d7ad52]/15 text-xs text-[#a7afa3]"><th className="p-4 text-left">Rank</th><th className="p-4 text-left">Team</th><th className="p-4 text-right">Points</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.rank}-${row.teamName}`} className="border-b border-[#d7ad52]/10"><td className="p-4 text-[#f2cf79]">{row.rank}</td><td className="p-4">{row.teamName}</td><td className="p-4 text-right font-semibold">{row.points}</td></tr>)}</tbody></table>
        </div>
      </div>
    </main>
  )
}
