import { useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../services/api'
import RoundShell from '../components/shared/RoundShell'
import LoadingState from '../components/shared/LoadingState'
import ErrorState from '../components/shared/ErrorState'
import { formatTime, remainingSeconds } from '../components/shared/Timer'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'react-toastify'

// The same message shown again replaces the toast instead of stacking.
const notifyError = (message) => toast.error(message, { toastId: message })

export default function RoundPlay() {
  const { roundId } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [startData, setStartData] = useState(null)
  const [playData, setPlayData] = useState(null)
  const [question, setQuestion] = useState(null)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState('')
  const [remaining, setRemaining] = useState(0)
  const [penalty, setPenalty] = useState(0)
  const [cards, setCards] = useState(null)
  const [roundPoints, setRoundPoints] = useState(0)
  const [turn, setTurn] = useState(null)
  const [teamPoints, setTeamPoints] = useState(0)
  const [history, setHistory] = useState([])
  const [grid, setGrid] = useState([])
  const [givenGrid, setGivenGrid] = useState([])
  const [selectedCell, setSelectedCell] = useState(null)
  const [failedBlackoutImages, setFailedBlackoutImages] = useState(() => new Set())
  const [turtleCooldownUntil, setTurtleCooldownUntil] = useState(null)
  const [turtleCooldownRemaining, setTurtleCooldownRemaining] = useState(0)
  const [balloon, setBalloon] = useState(null)
  const [clicks, setClicks] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [completeStarted, setCompleteStarted] = useState(false)
  const [confirmStop, setConfirmStop] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    let current = true
    async function initialize() {
      try {
        // Start is safe to repeat, so every load gets this team's own current state.
        const start = await apiRequest(`/rounds/${roundId}/start`, { method: 'POST', body: {} })
        if (!current) return
        setStartData(start)
        const play = await apiRequest(`/rounds/${roundId}/play`, { method: 'POST', body: {} })
        if (!current) return
        setPlayData(play)
        setPenalty(play.progress?.penaltySeconds || 0)
        setRoundPoints(play.progress?.pointsEarned || 0)
        setQuestion(play.currentQuestion || null)
        setTurn(play.cardTurn ?? null)
        const initialGrid = play.currentQuestion?.questionData?.grid || []
        setGrid(initialGrid.map((row) => [...row]))
        setGivenGrid(initialGrid.map((row) => [...row]))
        const cooldownTimestamp = Date.parse(
          play.progress?.turtleAnswerCooldownUntil ?? '',
        )
        if (Number.isFinite(cooldownTimestamp) && cooldownTimestamp > Date.now()) {
          setTurtleCooldownUntil(cooldownTimestamp)
        }
        setBalloon(play.balloon || null)
        try {
          const team = await apiRequest('/teams/me')
          if (current) setTeamPoints(team.team.points)
        } catch {
          // Team points remain available from later API responses.
        }
        setLoading(false)
        if (play.balloon === null && start.round.gameConfig?.gameType === 'balloon_burst') {
          const dealt = await apiRequest(`/rounds/${roundId}/balloon`, { method: 'POST', body: {} })
          if (current) setBalloon(dealt.balloon)
        }
      } catch (e) {
        if (current) { setError(e.message); setLoading(false) }
      }
    }
    initialize()
    return () => { current = false }
  }, [roundId])

  useEffect(() => {
    if (!turtleCooldownUntil) return

    const updateCooldown = () => {
      const secondsRemaining = Math.max(
        0,
        Math.ceil((turtleCooldownUntil - Date.now()) / 1000),
      )
      setTurtleCooldownRemaining(secondsRemaining)
      if (secondsRemaining === 0) setTurtleCooldownUntil(null)
    }

    updateCooldown()
    const timer = window.setInterval(updateCooldown, 250)
    return () => window.clearInterval(timer)
  }, [turtleCooldownUntil])

  useEffect(() => {
    if (!playData) return
    const tick = () => {
      const value = remainingSeconds(playData.startedAt, playData.duration, penalty)
      setRemaining(value)
      setElapsed(Math.max(0, playData.duration - penalty - value))
    }
    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [playData, penalty])

  useEffect(() => {
    if (
      remaining <= 0 &&
      playData?.startedAt &&
      Date.now() >=
        new Date(playData.startedAt).getTime() +
          (playData.duration - penalty) * 1000 &&
      !completeStarted
    ) {
      finishRound()
    }
  }, [remaining, playData, completeStarted]) // eslint-disable-line react-hooks/exhaustive-deps

  async function finishRound() {
    if (completeStarted) return
    setCompleteStarted(true)
    try {
      const result = await apiRequest(`/rounds/${roundId}/complete`, { method: 'POST', body: {} })
      sessionStorage.setItem(`round-summary:${roundId}`, JSON.stringify(result.progress))
      navigate(`/round/${roundId}/summary`)
    } catch (e) {
      notifyError(e.message)
      // Allows another attempt (the automatic one at the end of the round retries).
      window.setTimeout(() => setCompleteStarted(false), 2000)
    }
  }

  async function submitAnswer(submittedAnswer) {
    if (!question || submitting) return
    if (question.questionType === 'turtle_family' && turtleCooldownRemaining > 0) return
    setSubmitting(true)
    setFeedback('')
    try {
      const result = await apiRequest(`/rounds/${roundId}/answer`, {
        method: 'POST',
        body: { questionCode: question.questionCode, answer: submittedAnswer },
      })
      if (result.cooldownActive) {
        setTurtleCooldownUntil(Date.parse(result.cooldownUntil))
        setFeedback(`Please wait ${result.cooldownSecondsRemaining} seconds before trying again.`)
        return
      }
      setPenalty((value) => result.totalPenaltySeconds ?? value)
      if (result.correct) {
        setFeedback(`Correct — +${result.pointsAwarded} points`)
        setRoundPoints((value) => value + result.pointsAwarded)
        setTeamPoints(result.teamPoints)
        if (question.questionType === 'turtle_family') {
          setHistory((items) => [...items, { title: question.questionData.title, answer: submittedAnswer }])
        }
        if (result.roundCompleted) {
          finishRound()
        } else {
          setQuestion(result.nextQuestion)
          setAnswer('')
          if (result.nextQuestion?.questionType === 'sudoku') {
            const nextGrid = result.nextQuestion.questionData.grid
            setGrid(nextGrid.map((row) => [...row]))
            setGivenGrid(nextGrid.map((row) => [...row]))
            setSelectedCell(null)
          }
          setTimeout(() => setFeedback(''), 1200)
        }
      } else {
        if (question.questionType === 'turtle_family' && result.cooldownUntil) {
          setTurtleCooldownUntil(Date.parse(result.cooldownUntil))
        }
        if (result.pointsDeducted !== undefined) {
          setTeamPoints(result.teamPoints)
          setRoundPoints((value) => Math.max(0, value - result.pointsDeducted))
        }
        setFeedback(question.questionType === 'turtle_family'
          ? `Wrong — ${result.pointsDeducted} points deducted. Wait ${result.cooldownSecondsRemaining} seconds before trying again.`
          : result.penaltyApplied
            ? `Wrong — ${result.penaltyApplied}s time penalty`
            : result.pointsDeducted
              ? `Wrong — ${result.pointsDeducted} points deducted`
              : 'Wrong answer — try again')
      }
    } catch (e) {
      notifyError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function pickCard(cardIndex) {
    if (cards || submitting) return
    setSubmitting(true)
    try {
      const result = await apiRequest(`/rounds/${roundId}/card`, {
        method: 'POST',
        body: { cardIndex, turn },
      })
      setCards(result.cards)
      setRoundPoints(result.roundPointsEarned)
      setTeamPoints(result.teamPoints)
      setTurn(result.nextTurn)
      setFeedback(`You picked ${result.picked} · points change ${result.pointsChange >= 0 ? '+' : ''}${result.pointsChange}`)
    } catch (e) {
      notifyError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  function nextCardTurn() {
    setCards(null)
    setFeedback('')
  }

  async function nextBalloon() {
    if (submitting) return
    setSubmitting(true)
    try {
      const result = await apiRequest(`/rounds/${roundId}/balloon`, {
        method: 'POST',
        body: { turn: balloon.turn, clicks },
      })
      setRoundPoints(result.roundPointsEarned)
      setTeamPoints(result.teamPoints)
      setBalloon(result.balloon)
      setClicks(0)
      setFeedback(result.burst ? 'Balloon burst — no points banked' : `Banked ${result.pointsBanked} points`)
    } catch (e) {
      notifyError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  // Question data holds the chapter as text, e.g. "Chapter 2 - The Hidden Map".
  const chapterText = question?.questionData?.chapter ?? ''
  const chapterNumber = Number(chapterText.match(/\d+/)?.[0]) || 1
  // The balloon bursts on its colour's burst click, never by itself.
  const burstClicks = startData?.round?.gameConfig?.balloonTypes?.[balloon?.color]?.burstClicks
  const bursting = Number.isFinite(burstClicks) && clicks >= burstClicks
  const roundName = startData?.round?.roundName || playData?.roundName || 'Round'
  const roundNumber = startData?.round?.roundNumber || 1
  const gameType = startData?.round?.gameConfig?.gameType
  const attackType = startData?.attack?.attackType
  const timedDuration = startData?.attack?.configuration?.duration || 0
  const activeAttackIndex = ['blur', 'blackout', 'screen_shake'].includes(attackType)
    ? (startData?.attackSchedule || []).findIndex(
      (start) => elapsed >= start && elapsed < start + timedDuration,
    )
    : -1
  const effectOn = activeAttackIndex !== -1
  const attackEffect = attackType === 'blur'
    ? `attack-blur${effectOn ? ' attack-blur--active' : ''}`
    : attackType === 'screen_shake' && effectOn ? 'animate-pulse' : ''
  const blackoutImage = attackType === 'blackout' && effectOn
    ? `/blackout/blackout-${String((activeAttackIndex % 5) + 1).padStart(2, '0')}.svg`
    : null

  const multipleSubmit = attackType === 'multiple_submit'
  const buttonCount = startData?.attack?.configuration?.buttonCount ?? (multipleSubmit ? 10 : 1)
  const decoyDelay = startData?.attack?.configuration?.decoyDelaySeconds || 0
  const highlightCorrectButton = startData?.attack?.configuration?.highlightCorrectButton === true
  const [decoysVisibleQuestionCode, setDecoysVisibleQuestionCode] = useState(null)
  useEffect(() => {
    if (!decoyDelay || !question?.questionCode) return
    const timer = window.setTimeout(
      () => setDecoysVisibleQuestionCode(question.questionCode),
      decoyDelay * 1000,
    )
    return () => window.clearTimeout(timer)
  }, [decoyDelay, question?.questionCode])
  // Every new BODMAS question picks a random working button among all the
  // buttons on screen, so the real one is never always in the same place.
  const activeSubmitButton = useMemo(
    () => Math.floor(Math.random() * buttonCount),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [question?.questionCode, buttonCount],
  )
  const showDecoys = !decoyDelay || decoysVisibleQuestionCode === question?.questionCode
  const submitButtons = useMemo(() => Array.from({ length: buttonCount }, (_, i) => i), [buttonCount])

  if (loading) return <LoadingState message="Preparing the round…" />
  if (error) return <ErrorState message={error} />

  return (
    <RoundShell roundName={roundName} roundNumber={roundNumber} timer={formatTime(remaining)} points={teamPoints} attackEffect={attackEffect}>
      {attackType === 'time_penalty' && question?.isPenaltyQuestion && (
        <div className="mb-4 rounded-lg border border-red-400/30 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          Time Penalty: a wrong answer on this question will remove seconds from the round.
        </div>
      )}

      {gameType === 'card_gamble' && (
        <section className="mx-auto max-w-3xl text-center">
          {!cards ? (
            <>
              <h2 className="mb-7 text-2xl font-semibold">Pick a card</h2>
              <div className="grid grid-cols-3 gap-3 md:gap-6">
                {[0,1,2].map((index) => (
                  <button key={index} disabled={submitting} onClick={() => pickCard(index)} className="aspect-[4/5] rounded-xl border-2 border-[#d7ad52]/50 bg-[#10211d] text-4xl text-[#d7ad52] shadow-lg transition hover:-translate-y-1 hover:border-[#f2cf79]">✣</button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 flex justify-center gap-3 md:gap-6">
                {cards.map((card, index) => (
                  <div key={index} className={`w-32 rounded-xl border p-4 text-center md:w-40 ${card === 'cat' ? 'border-green-300 bg-[#e9f3dd] text-[#17251b]' : card === 'lion' ? 'border-red-300 bg-[#f3ded7] text-[#2c1a16]' : 'border-slate-300 bg-[#d9dde0] text-[#1f2421]'}`}>
                    <div className="text-4xl">{card === 'cat' ? '🐱' : card === 'lion' ? '🦁' : '🪨'}</div>
                    <b className="mt-2 block capitalize">{card}</b><b>{card === 'cat' ? '+5' : card === 'lion' ? '-5' : '0'}</b>
                  </div>
                ))}
              </div>
              <p className="mb-5 text-sm">{feedback}</p>
            </>
          )}
          <div className="mt-7 flex flex-wrap items-center justify-end gap-3">
            <span className="mr-auto text-sm text-[#a7afa3]">Turn: {turn ?? 0} · Round gain: {roundPoints}</span>
            {cards && <button onClick={nextCardTurn} className="rounded-md bg-[#d7ad52] px-5 py-2 font-bold text-[#081311]">Next Turn →</button>}
            <button onClick={() => setConfirmStop(true)} className="rounded-md border border-[#d7ad52]/40 px-5 py-2 text-sm hover:bg-[#d7ad52]/10">Stop / Keep My Points</button>
          </div>
        </section>
      )}

      {(gameType === 'bodmas' || gameType === 'missing_letters' || gameType === 'turtle_family' || gameType === 'sudoku') && question && (
        <section className="mx-auto max-w-5xl">
          {gameType === 'bodmas' && (
            <div className="mx-auto max-w-xl text-center">
              <h2 className="mb-5 text-xl font-semibold">Solve the Expression</h2>
              <div className="rounded-lg border border-[#d7ad52]/25 bg-[#10211d] px-5 py-6 text-3xl font-bold">{question.questionData.expression}</div>
              <input value={answer} onChange={(e) => setAnswer(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submitAnswer(Number(answer))} placeholder="Enter your answer" type="number" className="mt-5 w-full rounded-lg border border-[#d7ad52]/25 bg-[#10211d] px-4 py-4 text-center outline-none focus:border-[#d7ad52]" />
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {submitButtons
                  .filter((i) => showDecoys || !multipleSubmit || i === activeSubmitButton)
                  .map((i) => (
                  <button
                    key={`${question.questionCode}-${i}`}
                    disabled={submitting}
                    onClick={() => (!multipleSubmit || i === activeSubmitButton) && submitAnswer(Number(answer))}
                    className={`rounded-md bg-[#d7ad52] px-6 py-3 font-bold text-[#081311] disabled:opacity-50 ${highlightCorrectButton && i === activeSubmitButton ? 'animate-pulse [animation-duration:400ms] [animation-iteration-count:3]' : ''}`}
                  >
                    Submit
                  </button>
                ))}
              </div>
            </div>
          )}

          {gameType === 'missing_letters' && (
            <div className="mx-auto max-w-xl text-center">
              <h2 className="mb-5 text-xl font-semibold">Complete the Word</h2>
              <div className="flex justify-center gap-2 text-3xl font-bold">{question.questionData.pattern.split('').map((letter, i) => <span key={i} className={`grid h-14 w-12 place-items-center rounded-md border ${i === question.questionData.missingIndex ? 'border-[#d7ad52] bg-[#d7ad52]/15 text-[#f2cf79]' : 'border-[#d7ad52]/20 bg-[#10211d]'}`}>{letter === '_' ? ' ' : letter}</span>)}</div>
              <p className="mt-5 text-sm text-[#f2cf79]">Hint: {question.questionData.hint}</p>
              <input value={answer} onChange={(e) => setAnswer(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && submitAnswer(answer)} placeholder="Enter the complete word" className="mt-5 w-full rounded-lg border border-[#d7ad52]/25 bg-[#10211d] px-4 py-4 text-center uppercase outline-none focus:border-[#d7ad52]" />
              <button disabled={submitting} onClick={() => submitAnswer(answer)} className="mt-5 rounded-md bg-[#d7ad52] px-8 py-3 font-bold text-[#081311]">Submit</button>
            </div>
          )}

          {gameType === 'turtle_family' && (
            <div className="grid gap-5 md:grid-cols-[220px_1fr_220px]">
              <aside className="rounded-lg border border-[#d7ad52]/20 bg-[#10211d] p-4">
                <span className="text-xs text-[#d7ad52]">STORY PROGRESS</span>
                {[1,2,3,4].map((n) => <div key={n} className={`mt-3 rounded-md px-3 py-2 text-sm ${n === chapterNumber ?'bg-[#d7ad52]/15 text-[#f2cf79]' : 'text-[#a7afa3]'}`}>Ch. {n}<br/><small>{['The Family Diary','The Hidden Map','The Forest Crossing','The Final Vault'][n-1]}</small></div>)}
              </aside>
              <div className="rounded-xl border border-[#d7ad52]/25 bg-[#f3edda] p-5 text-[#202820]">
                <span className="text-xs font-bold text-[#8a6731]">{chapterText}</span>
                <h2 className="mt-2 text-2xl font-semibold">Q. {question.questionData.title}</h2>
                <p className="mt-3 text-sm leading-6">{question.questionData.prompt}</p>
                <p className="mt-2 text-xs font-semibold text-[#8a6731]">Correct: +5 points. Wrong: lose up to 2 points and wait 5 seconds before trying again.</p>
                <div className="mt-5 grid gap-2">
                  {Object.entries(question.questionData.options).map(([letter, text]) => (
                    <button key={letter} disabled={submitting || turtleCooldownRemaining > 0} onClick={() => submitAnswer(letter)} className="rounded-md border border-[#d7ad52]/50 px-4 py-3 text-left font-semibold hover:bg-[#d7ad52]/20 disabled:cursor-not-allowed disabled:opacity-50"><b className="mr-3">{letter}</b>{text}</button>
                  ))}
                </div>
                {turtleCooldownRemaining > 0 && (
                  <p className="mt-3 text-sm font-semibold text-[#8a6731]" role="status">
                    You can answer again in {turtleCooldownRemaining} second{turtleCooldownRemaining === 1 ? '' : 's'}.
                  </p>
                )}
              </div>
              <aside className="max-h-80 overflow-auto rounded-lg border border-[#d7ad52]/20 bg-[#10211d] p-4">
                <span className="text-xs text-[#d7ad52]">PREVIOUS ANSWERS</span>
                {history.length ? history.map((item, i) => <div key={i} className="mt-3 border-b border-[#d7ad52]/10 pb-2 text-xs"><b>{item.title}</b><div className="text-[#a7afa3]">Answer: {item.answer}</div></div>) : <p className="mt-3 text-xs text-[#78867b]">Answers appear here.</p>}
              </aside>
            </div>
          )}

          {gameType === 'sudoku' && (
            <div className="mx-auto flex max-w-xl flex-col items-center">
              <h2 className="mb-4 text-xl font-semibold">Fill the 4×4 grid</h2>
              <div className="grid grid-cols-4 overflow-hidden rounded-lg border-2 border-[#d7ad52]/40">
                {grid.map((row, r) => row.map((value, c) => (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={Boolean(givenGrid[r]?.[c])}
                    aria-label={`Row ${r + 1}, column ${c + 1}${givenGrid[r]?.[c] ? ', fixed clue' : value ? `, your entry ${value}` : ', blank'}`}
                    aria-pressed={selectedCell?.[0] === r && selectedCell?.[1] === c}
                    onClick={() => setSelectedCell([r, c])}
                    className={`h-16 w-16 border border-[#d7ad52]/20 text-xl font-bold transition-colors md:h-20 md:w-20 ${givenGrid[r]?.[c] ? 'cursor-not-allowed bg-[#d7ad52]/15 text-[#f3edda]' : selectedCell?.[0] === r && selectedCell?.[1] === c ? 'bg-[#d7ad52]/30 text-[#f2cf79] ring-2 ring-inset ring-[#f2cf79]' : value ? 'bg-[#123b34] text-[#8de0bd]' : 'bg-[#18302a] text-[#a7afa3]'} ${(c === 1) ? 'border-r-2 border-r-[#d7ad52]/50' : ''} ${(r === 1) ? 'border-b-2 border-b-[#d7ad52]/50' : ''}`}
                  >
                    {value || ''}
                  </button>
                )))}
              </div>
              <div aria-label="Sudoku cell legend" className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-[#a7afa3]">
                <span><span aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-sm bg-[#d7ad52]/30 align-middle" />Selected</span>
                <span><span aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-sm bg-[#123b34] align-middle" />Your entry</span>
                <span><span aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-sm bg-[#d7ad52]/15 align-middle" />Fixed clue</span>
              </div>
              <div className="mt-5 grid grid-cols-4 gap-2">
                {[1,2,3,4].map((number) => (
                  <button key={number} disabled={!selectedCell} onClick={() => setGrid((current) => current.map((row,r) => row.map((value,c) => selectedCell[0] === r && selectedCell[1] === c ? number : value)))} className="h-12 w-12 rounded-md border border-[#d7ad52]/30 bg-[#10211d] font-bold disabled:opacity-40">{number}</button>
                ))}
              </div>
              <button
                type="button"
                disabled={!selectedCell}
                onClick={() => setGrid((current) => current.map((row, r) => row.map((value, c) => selectedCell[0] === r && selectedCell[1] === c ? 0 : value)))}
                className="mt-3 rounded-md border border-[#d7ad52]/30 px-4 py-2 text-sm text-[#a7afa3] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Clear selected cell
              </button>
              <button disabled={submitting} onClick={() => submitAnswer(grid)} className="mt-5 rounded-md bg-[#d7ad52] px-8 py-3 font-bold text-[#081311]">Submit Grid</button>
            </div>
          )}

          {feedback && <p className="mt-5 text-center text-sm font-semibold text-[#f2cf79]" role="status">{feedback}</p>}
        </section>
      )}

      {gameType === 'balloon_burst' && balloon && (
        <section className="mx-auto max-w-xl text-center">
          <button
            type="button"
            disabled={bursting}
            onClick={() => setClicks((value) => value + 1)}
            className="mx-auto block"
          >
            <img
              src={`/balloon/${balloon.color}_balloon_${bursting ? 'burst' : 'plane'}.png`}
              alt={`${balloon.color} balloon`}
              draggable={false}
              className="h-48 w-auto select-none transition-transform duration-100 md:h-64"
              style={bursting ? undefined : { transform: `scale(${Math.min(1 + clicks * 0.03, 1.4)})` }}
            />
          </button>
          <p className="mt-6 text-sm text-[#a7afa3]">Round points: {roundPoints}</p>
          {(bursting || feedback) && (
            <p className="mt-2 text-sm text-[#f2cf79]">
              {bursting ? 'The balloon burst! Press Next to continue.' : feedback}
            </p>
          )}
          <button disabled={submitting} onClick={nextBalloon} className="mt-5 rounded-md bg-[#d7ad52] px-8 py-3 font-bold text-[#081311]">Next →</button>
        </section>
      )}

      {attackType === 'blackout' && (
        <div className={`attack-blackout${effectOn ? ' attack-blackout--active' : ''}`} aria-hidden="true">
          {blackoutImage && !failedBlackoutImages.has(blackoutImage) && (
            <img
              className="attack-blackout__image"
              src={blackoutImage}
              alt=""
              onError={() => setFailedBlackoutImages((images) => new Set(images).add(blackoutImage))}
            />
          )}
        </div>
      )}
    </RoundShell>
  )
}
