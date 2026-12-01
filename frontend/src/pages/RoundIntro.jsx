import { useEffect, useState } from 'react'
import { apiRequest } from '../services/api'
import LoadingState from '../components/shared/LoadingState'
import ErrorState from '../components/shared/ErrorState'
import { useNavigate, useParams } from 'react-router'

// A worked example for the round, from gameConfig.demoQuestion. It is shown
// with its answer and is not scored.
function DemoCard({ demo }) {
  return (
    <div className="mx-auto mt-7 max-w-xl rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17] p-6 text-left">
      <h2 className="text-center text-lg font-semibold">Demo</h2>
      {demo.expression && <p className="mt-4 text-center text-2xl font-bold">{demo.expression}</p>}
      {demo.pattern && (
        <>
          <p className="mt-4 text-center text-2xl font-bold tracking-[.3em]">{demo.pattern}</p>
          <p className="mt-2 text-center text-sm text-[#f2cf79]">Hint: {demo.hint}</p>
        </>
      )}
      {demo.prompt && <p className="mt-4 text-sm leading-6">{demo.prompt}</p>}
      {demo.options && (
        <div className="mt-3 grid gap-2">
          {Object.entries(demo.options).map(([letter, text]) => (
            <div key={letter} className={`rounded-md border px-3 py-2 text-sm ${letter === demo.answer ? 'border-green-400/60 bg-green-900/20' : 'border-[#d7ad52]/20'}`}>
              <b className="mr-2">{letter}</b>{text}
            </div>
          ))}
        </div>
      )}
      {demo.grid && (
        <div className="mx-auto mt-4 grid w-48 grid-cols-4 overflow-hidden rounded-lg border border-[#d7ad52]/40">
          {demo.grid.flat().map((value, i) => (
            <div key={i} className={`grid h-12 place-items-center border border-[#d7ad52]/20 font-bold ${value ? '' : 'bg-[#d7ad52]/20 text-[#f2cf79]'}`}>
              {value || '?'}
            </div>
          ))}
        </div>
      )}
      {demo.answer && !demo.options && (
        <p className="mt-4 text-center text-sm">Answer: <b className="text-[#f2cf79]">{demo.answer}</b></p>
      )}
      <p className="mt-4 text-sm leading-6 text-[#a7afa3]">{demo.explanation}</p>
    </div>
  )
}

// One balloon at a time. Each click pumps it and it bursts on its colour's
// burst click. The click count is never shown, so players count for themselves.
function BalloonDemo({ config }) {
  const [color, setColor] = useState('red')
  const [clicks, setClicks] = useState({})
  const burstClicks = config.balloonTypes?.[color]?.burstClicks
  const count = clicks[color] ?? 0
  const burst = Number.isFinite(burstClicks) && count >= burstClicks

  function setCount(value) {
    setClicks((all) => ({ ...all, [color]: value }))
  }

  return (
    <div className="mx-auto mt-7 max-w-xl rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17] p-6">
      <h2 className="text-lg font-semibold">Balloon Demo</h2>
      <p className="mt-2 text-sm text-[#a7afa3]">{config.demoQuestion?.explanation}</p>
      <div className="mt-4 flex justify-center gap-2">
        {['red', 'blue', 'green'].map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setColor(option)}
            className={`rounded-md border px-4 py-1 text-sm capitalize ${option === color ? 'border-[#d7ad52] bg-[#d7ad52]/15 text-[#f2cf79]' : 'border-[#d7ad52]/25 text-[#a7afa3]'}`}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="mt-5 grid min-h-80 place-items-center overflow-hidden">
        <button type="button" disabled={burst} onClick={() => setCount(count + 1)}>
          <img
            src={`/balloon/${color}_balloon_${burst ? 'burst' : 'plane'}.png`}
            alt={`${color} balloon`}
            draggable={false}
            className="h-44 w-auto select-none transition-transform duration-100"
            style={burst ? undefined : { transform: `scale(${Math.min(1 + count * 0.03, 1.4)})` }}
          />
        </button>
      </div>
      {burst && (
        <button
          type="button"
          onClick={() => setCount(0)}
          className="mt-3 rounded-md border border-[#d7ad52]/40 px-5 py-2 text-sm hover:bg-[#d7ad52]/10"
        >
          Try again
        </button>
      )}
    </div>
  )
}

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
      await apiRequest(`/rounds/${roundId}/start`, { method: 'POST', body: {} })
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
  const isTurtleFamily = gameType === 'turtle_family'

  return (
    <main className="grid min-h-screen place-items-center bg-[#081311] px-5 py-10 text-[#f3edda]">
      <section className="w-full max-w-4xl text-center">
        <span className="text-xs font-bold tracking-[.18em] text-[#d7ad52]">ROUND {round.roundNumber}</span>
        <h1 className="mt-3 text-4xl font-semibold md:text-5xl">{round.roundName}</h1>
        <p className="mx-auto mt-5 max-w-2xl leading-7 text-[#b8c2b5]">{round.roundDescription || round.gameConfig?.description}</p>
        {isTurtleFamily && (
          <aside aria-label="Turtle round rules" className="mx-auto mt-6 max-w-2xl rounded-xl border border-[#d7ad52]/25 bg-[#0c1a17] p-5 text-left">
            <h2 className="font-semibold text-[#f2cf79]">Scoring and rules</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#b8c2b5]">
              <li>Answer the 10 questions in order.</li>
              <li>Each correct answer earns 5 points.</li>
              <li>A wrong answer loses up to 2 points; your total cannot drop below zero.</li>
              <li>After a wrong answer, you must wait 5 seconds before answering again.</li>
              <li>The round timer starts when you press Play.</li>
            </ul>
          </aside>
        )}
        {isBalloon && <BalloonDemo config={round.gameConfig} />}
        {!isBalloon && round.gameConfig?.demoQuestion && (
          <DemoCard demo={round.gameConfig.demoQuestion} />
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
