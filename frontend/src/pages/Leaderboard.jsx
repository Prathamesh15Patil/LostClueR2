import { useEffect, useState } from 'react'
import { apiRequest } from '../services/api'
import LoadingState from '../components/shared/LoadingState'
import ErrorState from '../components/shared/ErrorState'
import { useNavigate } from 'react-router'

export default function Leaderboard() {
  const navigate = useNavigate()
  const [rows, setRows] = useState(null)
  const [me, setMe] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([apiRequest('/leaderboard'), apiRequest('/leaderboard/me')])
      .then(([leaderboard, mine]) => { setRows(leaderboard); setMe(mine) })
      .catch((e) => setError(e.message))
  }, [])

  if (error) return <ErrorState message={error} />
  if (!rows) return <LoadingState message="Loading leaderboard…" />

  return (
    <main className="min-h-screen bg-[#081311] px-5 py-10 text-[#f3edda]">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-end justify-between">
          <div><span className="text-xs font-bold tracking-[.16em] text-[#d7ad52]">LIVE STANDINGS</span><h1 className="mt-2 text-3xl font-semibold">Team Leaderboard</h1></div>
          <button onClick={() => navigate('/dashboard')} className="rounded-md border border-[#d7ad52]/30 px-4 py-2 text-sm hover:bg-[#d7ad52]/10">Dashboard</button>
        </div>
        <div className="overflow-hidden rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17]">
          <table className="w-full text-left">
            <thead><tr className="border-b border-[#d7ad52]/15 text-xs uppercase tracking-wider text-[#a7afa3]"><th className="p-4">Rank</th><th className="p-4">Team</th><th className="p-4 text-right">Points</th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={`${row.rank}-${row.teamName}`} className={`border-b border-[#d7ad52]/10 ${me?.teamName === row.teamName ? 'bg-[#d7ad52]/10' : ''}`}>
                <td className="p-4 font-bold text-[#f2cf79]">{row.rank}</td>
                <td className="p-4">{row.teamName}</td>
                <td
                  aria-label={me?.teamName === row.teamName ? `Your points: ${me.points}` : 'Points hidden'}
                  className="p-4 text-right font-semibold text-[#f2cf79]"
                >
                  {me?.teamName === row.teamName ? me.points : '?'}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </main>
  )
}
