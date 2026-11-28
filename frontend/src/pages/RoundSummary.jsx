import { useEffect, useState } from 'react'
import { apiRequest } from '../services/api'
import LoadingState from '../components/shared/LoadingState'
import ErrorState from '../components/shared/ErrorState'
import { useNavigate, useParams } from 'react-router'

export default function RoundSummary() {
  const { roundId } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([apiRequest('/teams/me'), apiRequest('/leaderboard/me')])
      .then(([teamData, rankData]) => setData({ team: teamData.team, rank: rankData.rank }))
      .catch((e) => setError(e.message))
  }, [roundId])

  if (error) return <ErrorState message={error} />
  if (!data) return <LoadingState message="Calculating round results…" />

  const storedSummary = JSON.parse(
    sessionStorage.getItem(`round-summary:${roundId}`) ||
    sessionStorage.getItem(`round:${roundId}`) ||
    '{}'
  )
  const progress = storedSummary.progress || storedSummary
  const earned = progress?.pointsEarned ?? 0

  return (
    <main className="grid min-h-screen place-items-center bg-[#081311] px-5 text-[#f3edda]">
      <section className="w-full max-w-lg rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17] p-8 text-center">
        <div className="text-5xl">🏁</div>
        <span className="mt-4 block text-xs font-bold tracking-[.16em] text-[#d7ad52]">ROUND COMPLETE</span>
        <h1 className="mt-2 text-3xl font-semibold">Round Summary</h1>
        <div className="mt-7 grid grid-cols-3 gap-3">
          <div className="rounded-lg bg-[#10211d] p-4"><span className="text-xs text-[#a7afa3]">Points Earned</span><strong className="mt-2 block text-xl text-[#f2cf79]">{earned}</strong></div>
          <div className="rounded-lg bg-[#10211d] p-4"><span className="text-xs text-[#a7afa3]">Total Points</span><strong className="mt-2 block text-xl text-[#f2cf79]">{data.team.points}</strong></div>
          <div className="rounded-lg bg-[#10211d] p-4"><span className="text-xs text-[#a7afa3]">Rank</span><strong className="mt-2 block text-xl text-[#f2cf79]">#{data.rank ?? '—'}</strong></div>
        </div>
        <button onClick={() => navigate('/leaderboard')} className="mt-7 w-full rounded-md bg-[#d7ad52] px-5 py-3 font-bold text-[#081311]">Continue to leaderboard</button>
      </section>
    </main>
  )
}
