import { useEffect, useState } from 'react'
import { apiRequest } from '../services/api'
import LoadingState from '../components/shared/LoadingState'
import ErrorState from '../components/shared/ErrorState'
import ConfirmationDialog from '../components/shared/ConfirmationDialog'
import { useNavigate, useParams } from 'react-router'

export default function DefenceShop() {
  const { roundId } = useParams()
  const navigate = useNavigate()
  const [shop, setShop] = useState(null)
  const [round, setRound] = useState(null)
  const [seconds, setSeconds] = useState(180)
  const [error, setError] = useState('')
  const [buying, setBuying] = useState('')
  const [pendingDefence, setPendingDefence] = useState(null)

  useEffect(() => {
    Promise.all([
      apiRequest(`/rounds/${roundId}/defences`),
      apiRequest(`/rounds/${roundId}`),
    ]).then(([defenceData, roundData]) => {
      setShop(defenceData)
      setRound(roundData.round)
    }).catch((e) => setError(e.message))
  }, [roundId])

  useEffect(() => {
    if (!shop) return
    const timer = window.setInterval(() => setSeconds((value) => {
      if (value <= 1) {
        window.clearInterval(timer)
        navigate(`/round/${roundId}/intro`)
        return 0
      }
      return value - 1
    }), 1000)
    return () => window.clearInterval(timer)
  }, [shop, roundId, navigate])

  async function buy() {
    if (!pendingDefence) return
    setBuying(pendingDefence.level)
    setError('')
    try {
      const data = await apiRequest(`/rounds/${roundId}/defence`, {
        method: 'POST',
        body: { level: pendingDefence.level },
      })
      setShop((current) => ({
        ...current,
        teamPoints: data.teamPoints,
        selectedDefence: data.defence,
      }))
      setSeconds((remaining) => remaining > 60 ? 60 : remaining)
      setPendingDefence(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setBuying('')
    }
  }

  if (error && !shop) return <ErrorState message={error} />
  if (!shop || !round) return <LoadingState message="Preparing the defence shop…" />

  const cheapest = shop.defences[0]?.cost ?? 0
  const mandatory = shop.teamPoints >= cheapest

  return (
    <main className="min-h-screen bg-[#081311] px-5 py-8 text-[#f3edda]">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-[.16em] text-[#d7ad52]">NEXT CHALLENGE</span>
            <h1 className="mt-2 text-3xl font-semibold">Prepare for Round {round.roundNumber}</h1>
          </div>
          <div className="rounded-lg border border-[#d7ad52]/25 bg-[#10211d] px-5 py-3 text-right">
            <div className="text-xs text-[#a7afa3]">Breathing period</div>
            <strong className="text-2xl text-[#f2cf79]">{String(Math.floor(seconds / 60)).padStart(2,'0')}:{String(seconds % 60).padStart(2,'0')}</strong>
          </div>
        </div>
        <p className="mb-5 text-sm text-[#a7afa3]">
          Purchasing a defence reduces the remaining breathing period to 1 minute if more than 1 minute remains.
        </p>
        <section className="mb-5 grid gap-4 rounded-xl border border-red-400/20 bg-red-950/20 p-5 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <span className="text-xs font-bold text-red-300">INCOMING ATTACK: {round.attack?.attackName}</span>
            <p className="mt-2 text-sm text-[#c4ccbF]">{round.attack?.description}</p>
          </div>
          <div className="text-right"><span className="text-xs text-[#a7afa3]">Your points</span><div className="text-2xl font-bold text-[#f2cf79]">{shop.teamPoints}</div></div>
        </section>
        {mandatory && (
          <p className="mb-4 rounded-md border border-[#d7ad52]/25 bg-[#d7ad52]/10 px-4 py-3 text-sm text-[#f2cf79]">
            A defence is mandatory because you can afford the cheapest option.
          </p>
        )}
        {error && !pendingDefence && <p role="alert" className="mb-4 text-sm text-[#f0a29b]">{error}</p>}
        <div className="grid gap-4 md:grid-cols-3">
          {shop.defences.map((defence) => {
            const bought = shop.selectedDefence?.level === defence.level
            const disabled = Boolean(shop.selectedDefence) || shop.teamPoints < defence.cost
            return (
              <article key={defence._id} className={`rounded-xl border p-5 ${bought ? 'border-[#8cae81]/70 bg-[#8cae81]/10' : 'border-[#d7ad52]/25 bg-[#0c1a17]'}`}>
                <span className="text-xs font-bold uppercase tracking-[.12em] text-[#d7ad52]">{defence.level}</span>
                <h2 className="mt-2 text-xl font-semibold">{defence.defenceName}</h2>
                <p className="mt-3 min-h-12 text-sm leading-6 text-[#a7afa3]">{defence.description}</p>
                <div className="mt-5 flex items-center justify-between">
                  <strong className="text-[#f2cf79]">Cost: {defence.cost} pts</strong>
                  <button disabled={disabled || Boolean(buying)} onClick={() => setPendingDefence(defence)} className="rounded-md bg-[#d7ad52] px-4 py-2 text-sm font-bold text-[#081311] disabled:cursor-not-allowed disabled:opacity-50">
                    {bought ? 'Purchased' : shop.teamPoints < defence.cost ? 'Insufficient' : 'Buy'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </div>
      <ConfirmationDialog
        cancelLabel="Cancel"
        confirmLabel={buying ? 'Purchasing…' : 'Confirm purchase'}
        description={pendingDefence
          ? `Purchase ${pendingDefence.defenceName} for ${pendingDefence.cost} points? If more than 1 minute remains, your breathing period will be reduced to 1 minute.`
          : ''}
        error={error}
        onCancel={() => {
          setPendingDefence(null)
          setError('')
        }}
        onConfirm={buy}
        open={Boolean(pendingDefence)}
        pending={Boolean(buying)}
        title="Confirm defence purchase"
      />
    </main>
  )
}
