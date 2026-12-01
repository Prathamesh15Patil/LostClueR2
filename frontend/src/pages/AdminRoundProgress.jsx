import { useEffect, useState } from 'react'
import { apiRequest } from '../services/api'
import LoadingState from '../components/shared/LoadingState'
import ErrorState from '../components/shared/ErrorState'
import { Link, useNavigate } from 'react-router'

function formatDuration(startedAt, completedAt) {
  if (!startedAt || !completedAt) return '—'
  const seconds = Math.max(0, Math.round((new Date(completedAt) - new Date(startedAt)) / 1000))
  return Math.floor(seconds / 60) + 'm ' + String(seconds % 60).padStart(2, '0') + 's'
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—'
}

export default function AdminRoundProgress() {
  const navigate = useNavigate()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [completedOnly, setCompletedOnly] = useState(false)

  useEffect(() => {
    apiRequest('/admin/round-progress')
      .then((data) => setRows(data.progress))
      .catch((requestError) => setError(requestError.message))
  }, [])

  async function logout() {
    await apiRequest('/admin/logout', { method: 'POST' })
    navigate('/admin')
  }

  if (error) return <ErrorState message={error} />
  const visibleRows = rows ? rows.filter((row) => !completedOnly || row.status === 'completed') : null
  if (!rows) return <LoadingState message="Loading round progress…" />

  return (
    <main className="min-h-screen bg-[#081311] text-[#f3edda]">
      <aside className="fixed bottom-0 left-0 top-0 hidden w-56 border-r border-[#d7ad52]/15 bg-[#0c1a17] p-5 md:block">
        <h2 className="text-sm font-bold text-[#d7ad52]">Treasure Hunt Admin</h2>
        <nav className="mt-8 grid gap-2 text-sm">
          <Link to="/admin/teams" className="rounded-md px-4 py-3 text-[#a7afa3]">Teams</Link>
          <Link to="/admin/leaderboard" className="rounded-md px-4 py-3 text-[#a7afa3]">Leaderboard</Link>
          <Link to="/admin/round-progress" className="rounded-md bg-[#d7ad52]/15 px-4 py-3">Round progress</Link>
          <button onClick={logout} className="mt-4 px-4 py-3 text-left text-[#a7afa3]">Logout</button>
        </nav>
      </aside>
      <div className="md:ml-56">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d7ad52]/15 px-6 py-4 md:hidden">
          <nav className="flex flex-wrap gap-4 text-sm">
            <Link to="/admin/teams">Teams</Link>
            <Link to="/admin/leaderboard">Leaderboard</Link>
            <Link to="/admin/round-progress">Round progress</Link>
          </nav>
          <button onClick={logout} className="text-sm">Logout</button>
        </header>
        <div className="p-6 md:p-10">
          <span className="text-xs font-bold tracking-[.16em] text-[#d7ad52]">TEAM ACTIVITY</span>
          <h1 className="mt-2 text-3xl font-semibold">Round Progress</h1>
          <label className="mb-6 mt-4 flex items-center gap-2 text-sm text-[#a7afa3]">
            <input type="checkbox" checked={completedOnly} onChange={(e) => setCompletedOnly(e.target.checked)} />
            Show completed only
          </label>
          <div className="overflow-x-auto rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17]">
            <table className="w-full min-w-225 text-left">
              <thead>
                <tr className="border-b border-[#d7ad52]/15 text-xs uppercase tracking-wider text-[#a7afa3]">
                  <th className="p-4">Team</th>
                  <th className="p-4">Round</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Points</th>
                  <th className="p-4">Started</th>
                  <th className="p-4">Completed</th>
                  <th className="p-4">Time taken</th>
                  <th className="p-4">Last updated</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.key} className="border-b border-[#d7ad52]/10">
                    <td className="p-4 font-medium">{row.teamName}</td>
                    <td className="p-4">
                      {row.roundNumber ? `Round ${row.roundNumber}: ` : ''}{row.roundName}
                    </td>
                    <td className="p-4 capitalize">{row.status.replace('_', ' ')}</td>
                    <td className="p-4 text-right font-semibold">{row.pointsEarned ?? 0}</td>
                    <td className="p-4 text-sm text-[#a7afa3]">{formatDate(row.startedAt)}</td>
                    <td className="p-4 text-sm text-[#a7afa3]">{formatDate(row.completedAt)}</td>
                    <td className="p-4 text-sm">{formatDuration(row.startedAt, row.completedAt)}</td>
                    <td className="p-4 text-sm text-[#a7afa3]">{formatDate(row.updatedAt)}</td>
                  </tr>
                ))}
                {visibleRows.length === 0 && (
                  <tr>
                    <td className="p-6 text-center text-[#a7afa3]" colSpan={8}>
                      No round progress records yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  )
}
