import { useEffect, useState } from 'react'
import { apiRequest } from '../services/api'
import LoadingState from '../components/shared/LoadingState'
import ErrorState from '../components/shared/ErrorState'
import { useNavigate, useParams } from 'react-router'

export default function RoundIntro() {
  const { roundId } = useParams()
  const navigate = useNavigate()
  const [round, setRound] = useState(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    apiRequest(`/rounds/${roundId}`).then((data) => setRound(data.round)).catch((e) => setError(e.message))
  }, [roundId])

  async function start() {
    setStarting(true)
    setError('')
    try {
      const startData = await apiRequest(`/rounds/${roundId}/start`, { method: 'POST', body: {} })
      sessionStorage.setItem(`round:${roundId}`, JSON.stringify(startData))
      navigate(`/round/${roundId}/play`)
    } catch (e) {
      setError(e.message)
      setStarting(false)
    }
  }

  if (error && !round) return <ErrorState message={error} />
  if (!round) return <LoadingState message="Loading round introduction…" />

  const gameType = round.gameConfig?.gameType
  const isBalloon = gameType === 'balloon_burst'

  return (
    <main className="grid min-h-screen place-items-center bg-[#081311] px-5 py-10 text-[#f3edda]">
      <section className="w-full max-w-4xl text-center">
        <span className="text-xs font-bold tracking-[.18em] text-[#d7ad52]">ROUND {round.roundNumber}</span>
        <h1 className="mt-3 text-4xl font-semibold md:text-5xl">{round.roundName}</h1>
        <p className="mx-auto mt-5 max-w-2xl leading-7 text-[#b8c2b5]">{round.roundDescription || round.gameConfig?.description}</p>
        {isBalloon && (
          <div className="mx-auto mt-7 max-w-xl rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17] p-6">
            <h2 className="text-lg font-semibold">Balloon Demo</h2>
            <p className="mt-2 text-sm text-[#a7afa3]">Click a balloon repeatedly to pump it, then press Next to bank your clicks. Watch for the red, blue and green burst speeds.</p>
            <div className="mt-5 flex items-end justify-center gap-7">
              {['red','blue','green'].map((color) => (
                <div key={color} className="grid gap-2 text-xs text-[#a7afa3]">
                  <div className={`mx-auto h-16 w-14 rounded-full ${color === 'red' ? 'bg-red-500' : color === 'blue' ? 'bg-blue-500' : 'bg-green-500'}`} />
                  {color}
                </div>
              ))}
            </div>
          </div>
        )}
        {error && <p role="alert" className="mt-5 text-sm text-[#f0a29b]">{error}</p>}
        <button disabled={starting} onClick={start} className="mt-8 rounded-md bg-[#d7ad52] px-8 py-3 font-bold text-[#081311] disabled:opacity-60">
          {starting ? 'Starting…' : 'Play'}
        </button>
        <p className="mt-3 text-xs text-[#78867b]">The timer starts only after you press Play.</p>
      </section>
    </main>
  )
}
