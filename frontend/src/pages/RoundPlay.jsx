import { useEffect, useMemo, useRef, useState } from 'react'
import { apiRequest } from '../services/api'
import RoundShell from '../components/shared/RoundShell'
import LoadingState from '../components/shared/LoadingState'
import ErrorState from '../components/shared/ErrorState'
import ConfirmationDialog from '../components/shared/ConfirmationDialog'
import { formatTime, remainingSeconds } from '../components/shared/Timer'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'react-toastify'

const ROUND_TOAST_ID = 'round-event'
const CARD_PICK_COOLDOWN_MS = 2000
const BLACKOUT_IMAGE_NAME = /^[a-z0-9][a-z0-9._-]*\.(?:svg|png|jpe?g|webp|gif)$/i

function notifyRound(message, type = 'info') {
  if (toast.isActive(ROUND_TOAST_ID)) {
    toast.update(ROUND_TOAST_ID, {
      render: message,
      type,
      autoClose: 2600,
      closeButton: false,
    })
    return
  }

  toast(message, {
    toastId: ROUND_TOAST_ID,
    type,
    autoClose: 2600,
    closeButton: false,
  })
}

const notifyError = (message) => notifyRound(message, 'error')

function notifyPointResult(label, change, roundTotal) {
  const result = change === 0
    ? `${label}: no points gained or lost`
    : `${label}: ${change > 0 ? '+' : ''}${change} points`
  const type = change > 0 ? 'success' : change < 0 ? 'error' : 'info'
  notifyRound(`${result} · round total ${roundTotal}`, type)
}

function JapaneseDummySite() {
  return (
    <section
      aria-label="Japanese sample website"
      lang="ja"
      className="w-full max-w-2xl rounded-xl border border-[#d6d3c8] bg-[#f7f5ef]/90 p-5 text-[#24363a] shadow-2xl backdrop-blur-[2px] md:p-7"
    >
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#245b52] text-lg font-bold text-white">余</span>
          <div>
            <p className="font-semibold">余白の案内所</p>
            <p className="text-xs tracking-[.12em] text-[#647476]">YOHaku INFORMATION</p>
          </div>
        </div>
        <span className="rounded-full border border-[#245b52]/25 px-3 py-1 text-[10px] font-bold tracking-wider text-[#245b52]">テストページ</span>
      </header>
      <nav className="mt-4 flex gap-5 border-y border-[#24363a]/10 py-3 text-xs text-[#647476]">
        <span>ホーム</span><span>お知らせ</span><span>よくある質問</span>
      </nav>
      <div className="py-5">
        <p className="text-[10px] font-bold tracking-[.16em] text-[#9a7431]">本日のご案内</p>
        <h2 className="mt-2 text-xl font-semibold md:text-2xl">ページを読み込んでいます。たぶん。</h2>
        <p className="mt-3 text-sm leading-6 text-[#526267]">
          お探しの情報はただいま確認中です。担当者も同じものを探しています。少々お待ちください。
        </p>
        <div className="mt-4 rounded-lg bg-[#e8eee8] p-4 text-sm leading-6">
          深呼吸をひとつ。検索結果は増えませんが、気分は少し整うかもしれません。
        </div>
      </div>
      <footer className="border-t border-[#24363a]/10 pt-3 text-xs text-[#647476]">
        更新予定：必要性が確認でき次第。
      </footer>
    </section>
  )
}

const HINT_DELAY_SECONDS = 10
const SKIP_DELAY_SECONDS = 30

export default function RoundPlay() {
  const { roundId } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [startData, setStartData] = useState(null)
  const [playData, setPlayData] = useState(null)
  const [question, setQuestion] = useState(null)
  const [answer, setAnswer] = useState('')
  const [remaining, setRemaining] = useState(0)
  const [penalty, setPenalty] = useState(0)
  const [cards, setCards] = useState(null)
  const [roundPoints, setRoundPoints] = useState(0)
  const [turn, setTurn] = useState(null)
  const [teamPoints, setTeamPoints] = useState(0)
  const [history, setHistory] = useState([])
  const [cardPickAvailableAt, setCardPickAvailableAt] = useState(0)
  const [cardRisk, setCardRisk] = useState({ level: 'Warm-up', multiplier: 1 })
  const [revealedCardValues, setRevealedCardValues] = useState(null)
  const [revealedRisk, setRevealedRisk] = useState(null)
  const [noPayoutHand, setNoPayoutHand] = useState(false)
  const [grid, setGrid] = useState([])
  const [givenGrid, setGivenGrid] = useState([])
  const [selectedCell, setSelectedCell] = useState(null)
  const [failedBlackoutImages, setFailedBlackoutImages] = useState(() => new Set())
  const [blackoutImages, setBlackoutImages] = useState([])
  const [turtleCooldownUntil, setTurtleCooldownUntil] = useState(null)
  const [turtleCooldownRemaining, setTurtleCooldownRemaining] = useState(0)
  const [balloon, setBalloon] = useState(null)
  const [clicks, setClicks] = useState(0)
  const [clickReadyAt, setClickReadyAt] = useState(0)
  const [switchAvailableAt, setSwitchAvailableAt] = useState(null)
  const [cooldownNow, setCooldownNow] = useState(Date.now())
  const [dummySiteAttackIndexes, setDummySiteAttackIndexes] = useState([])
  const lastBalloonClickAt = useRef(0)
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
        if (start.attack?.attackType === 'blur') {
          setDummySiteAttackIndexes(
            (start.attackSchedule || []).flatMap((_, index) =>
              Math.random() < 0.35 ? [index] : [],
            ),
          )
        }
        const play = await apiRequest(`/rounds/${roundId}/play`, { method: 'POST', body: {} })
        if (!current) return
        setPlayData(play)
        setPenalty(play.progress?.penaltySeconds || 0)
        setRoundPoints(play.progress?.pointsEarned || 0)
        setQuestion(play.currentQuestion || null)
        setTurn(play.cardTurn ?? null)
        setCardRisk({
          level: play.cardRiskLevel || 'Warm-up',
          multiplier: play.cardRiskMultiplier || 1,
        })
        const cardReadyAt = Date.parse(play.cardPickAvailableAt ?? '')
        setCardPickAvailableAt(Number.isFinite(cardReadyAt) ? cardReadyAt : 0)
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
        setSwitchAvailableAt(play.balloon?.switchAvailableAt ?? null)
        try {
          const team = await apiRequest('/teams/me')
          if (current) setTeamPoints(team.team.points)
        } catch {
          // Team points remain available from later API responses.
        }
        setLoading(false)
        if (play.balloon === null && start.round.gameConfig?.gameType === 'balloon_burst') {
          const dealt = await apiRequest(`/rounds/${roundId}/balloon`, { method: 'POST', body: {} })
          if (current) {
            setBalloon(dealt.balloon)
            setSwitchAvailableAt(dealt.switchAvailableAt)
          }
        }
      } catch (e) {
        if (current) { setError(e.message); setLoading(false) }
      }
    }
    initialize()
    return () => { current = false }
  }, [roundId])

  useEffect(() => {
    if (startData?.attack?.attackType !== 'blackout') return undefined

    let active = true
    async function loadBlackoutImages() {
      try {
        const response = await fetch('/blackout/images.json')
        if (!response.ok) {
          throw new Error(`Image list request failed (${response.status})`)
        }

        const imageNames = await response.json()
        if (
          !Array.isArray(imageNames) ||
          imageNames.some((name) => typeof name !== 'string' || !BLACKOUT_IMAGE_NAME.test(name))
        ) {
          throw new Error('The blackout image list contains an invalid filename')
        }

        if (active) setBlackoutImages([...new Set(imageNames)])
      } catch (loadError) {
        console.error('Unable to load blackout images:', loadError)
        if (active) notifyError('Blackout artwork could not be loaded.')
      }
    }

    loadBlackoutImages()
    return () => {
      active = false
    }
  }, [startData?.attack?.attackType])

  useEffect(() => {
    if (
      !balloon &&
      (!cardPickAvailableAt || cardPickAvailableAt <= Date.now())
    ) return
    const timer = window.setInterval(() => {
      const now = Date.now()
      setCooldownNow(now)
      if (!balloon && now >= cardPickAvailableAt) {
        window.clearInterval(timer)
      }
    }, 100)
    return () => window.clearInterval(timer)
  }, [balloon, cardPickAvailableAt])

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
    try {
      const result = await apiRequest(`/rounds/${roundId}/answer`, {
        method: 'POST',
        body: { questionCode: question.questionCode, answer: submittedAnswer },
      })
      if (result.cooldownActive) {
        setTurtleCooldownUntil(Date.parse(result.cooldownUntil))
        notifyRound(`Please wait ${result.cooldownSecondsRemaining} seconds before trying again.`, 'warning')
        return
      }
      setPenalty((value) => result.totalPenaltySeconds ?? value)
      if (result.correct) {
        setRoundPoints((value) => value + result.pointsAwarded)
        setTeamPoints(result.teamPoints)
        notifyPointResult(
          'Correct answer',
          result.pointsAwarded,
          result.progress?.pointsEarned ?? roundPoints + result.pointsAwarded,
        )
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
        }
      } else {
        if (question.questionType === 'turtle_family' && result.cooldownUntil) {
          setTurtleCooldownUntil(Date.parse(result.cooldownUntil))
        }
        if (result.pointsDeducted !== undefined) {
          setTeamPoints(result.teamPoints)
          const nextRoundPoints = Math.max(0, roundPoints - result.pointsDeducted)
          setRoundPoints(nextRoundPoints)
          notifyPointResult(
            question.questionType === 'turtle_family'
              ? `Wrong answer · wait ${result.cooldownSecondsRemaining}s`
              : 'Wrong answer',
            -result.pointsDeducted,
            nextRoundPoints,
          )
        } else if (result.penaltyApplied) {
          notifyRound(
            `Wrong answer — ${result.penaltyApplied}s time penalty`,
            'warning',
          )
        } else {
          notifyRound('Wrong answer — try again', 'error')
        }
      }
    } catch (e) {
      notifyError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  // Missing Letters only: moves on from a word without points.
  async function skipQuestion() {
    if (!question || submitting) return
    setSubmitting(true)
    try {
      const result = await apiRequest(`/rounds/${roundId}/skip`, {
        method: 'POST',
        body: { questionCode: question.questionCode },
      })
      setQuestion(result.nextQuestion)
      setAnswer('')
    } catch (e) {
      notifyError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function pickCard(cardIndex) {
    if (cards || submitting || Date.now() < cardPickAvailableAt) return
    setSubmitting(true)
    try {
      const result = await apiRequest(`/rounds/${roundId}/card`, {
        method: 'POST',
        body: { cardIndex, turn },
      })
      setCards(result.cards)
      setRevealedCardValues(result.cardValues)
      setRevealedRisk({
        level: result.riskLevel,
        multiplier: result.riskMultiplier,
      })
      setNoPayoutHand(result.noPayoutHand === true)
      setCardRisk({
        level: result.nextRiskLevel,
        multiplier: result.nextRiskMultiplier,
      })
      setRoundPoints(result.roundPointsEarned)
      setTeamPoints(result.teamPoints)
      setTurn(result.nextTurn)
      const nextPickAt = Date.parse(result.cardPickAvailableAt ?? '')
      setCardPickAvailableAt(Number.isFinite(nextPickAt) ? nextPickAt : 0)
      notifyPointResult(
        result.noPayoutHand ? 'Dead hand' : `Picked ${result.picked}`,
        result.pointsChange,
        result.roundPointsEarned,
      )
    } catch (e) {
      notifyError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  function nextCardTurn() {
    if (Date.now() < cardPickAvailableAt) return
    setCards(null)
    setRevealedCardValues(null)
    setRevealedRisk(null)
    setNoPayoutHand(false)
  }

  async function nextBalloon() {
    if (
      submitting ||
      (switchAvailableAt && Date.now() < switchAvailableAt)
    ) return
    setSubmitting(true)
    try {
      const result = await apiRequest(`/rounds/${roundId}/balloon`, {
        method: 'POST',
        body: { turn: balloon.turn, clicks },
      })
      setRoundPoints(result.roundPointsEarned)
      setTeamPoints(result.teamPoints)
      setBalloon(result.balloon)
      setSwitchAvailableAt(result.switchAvailableAt)
      setClicks(0)
      lastBalloonClickAt.current = 0
      setClickReadyAt(0)
      notifyPointResult(
        result.burst ? 'Balloon burst' : 'Balloon',
        result.pointsBanked,
        result.roundPointsEarned,
      )
    } catch (e) {
      notifyError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  function pumpBalloon() {
    const now = Date.now()
    if (bursting || now - lastBalloonClickAt.current < 1000) return

    lastBalloonClickAt.current = now
    setClickReadyAt(now + 1000)
    setClicks((value) => value + 1)
  }

  // Question data holds the chapter as text, e.g. "Chapter 2 - The Hidden Map".
  const chapterText = question?.questionData?.chapter ?? ''
  const chapterNumber = Number(chapterText.match(/\d+/)?.[0]) || 1
  // The balloon bursts on its colour's burst click, never by itself.
  const burstClicks = startData?.round?.gameConfig?.balloonTypes?.[balloon?.color]?.burstClicks
  const bursting = Number.isFinite(burstClicks) && clicks >= burstClicks
  const clickCooldownRemaining = Math.max(
    0,
    Math.ceil((clickReadyAt - cooldownNow) / 1000),
  )
  const switchCooldownRemaining = switchAvailableAt
    ? Math.max(0, Math.ceil((switchAvailableAt - cooldownNow) / 1000))
    : 0
  const cardCooldownRemaining = Math.max(
    0,
    Math.ceil((cardPickAvailableAt - cooldownNow) / 1000),
  )
  const cardCooldownProgress = Math.max(
    0,
    Math.min(
      100,
      ((CARD_PICK_COOLDOWN_MS - (cardPickAvailableAt - cooldownNow)) /
        CARD_PICK_COOLDOWN_MS) *
        100,
    ),
  )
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
  const showDummySite =
    attackType === 'blur' &&
    effectOn &&
    dummySiteAttackIndexes.includes(activeAttackIndex)
  const attackEffect = attackType === 'blur'
    ? `attack-blur${effectOn ? ' attack-blur--active' : ''}`
    : attackType === 'screen_shake' && effectOn ? 'animate-pulse' : ''
  const blackoutImage = attackType === 'blackout' && effectOn && blackoutImages.length
    ? `/blackout/${blackoutImages[activeAttackIndex % blackoutImages.length]}`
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
  // Missing Letters: the hint and the skip button unlock after a wait on each word.
  const [unlockedCode, setUnlockedCode] = useState({ hint: null, skip: null })
  useEffect(() => {
    if (gameType !== 'missing_letters' || !question?.questionCode) return
    const code = question.questionCode
    const hintTimer = window.setTimeout(() => setUnlockedCode((v) => ({ ...v, hint: code })), HINT_DELAY_SECONDS * 1000)
    const skipTimer = window.setTimeout(() => setUnlockedCode((v) => ({ ...v, skip: code })), SKIP_DELAY_SECONDS * 1000)
    return () => {
      window.clearTimeout(hintTimer)
      window.clearTimeout(skipTimer)
    }
  }, [gameType, question?.questionCode])
  const hintVisible = unlockedCode.hint === question?.questionCode
  const skipVisible = unlockedCode.skip === question?.questionCode
  const showDecoys = !decoyDelay || decoysVisibleQuestionCode === question?.questionCode
  const submitButtons = useMemo(() => Array.from({ length: buttonCount }, (_, i) => i), [buttonCount])
  const configuredCardValues = startData?.round?.gameConfig?.cardValues ?? {}
  const possibleCardValues = Object.fromEntries(
    Object.entries(configuredCardValues).map(([card, value]) => [
      card,
      value * cardRisk.multiplier,
    ]),
  )
  const formatCardValue = (value) => `${value > 0 ? '+' : ''}${value}`
  const guaranteedCatTurns = startData?.round?.gameConfig?.guaranteedCatTurns ?? 0
  const guaranteedOpening = (turn ?? 0) < guaranteedCatTurns
  const possibleOutcomes = guaranteedOpening
    ? `cat: ${formatCardValue(possibleCardValues.cat ?? 0)} · Opening turns are guaranteed cats.`
    : `${Object.entries(possibleCardValues)
      .map(([card, value]) => `${card}: ${formatCardValue(value)}`)
      .join(' · ')} · Any hand could pay out nothing.`

  if (loading) return <LoadingState message="Preparing the round…" />
  if (error) return <ErrorState message={error} />

  return (
    <RoundShell
      roundName={roundName}
      roundNumber={roundNumber}
      timer={formatTime(remaining)}
      points={teamPoints}
      attackEffect={attackEffect}
      overlay={showDummySite ? <JapaneseDummySite /> : null}
    >
      {attackType === 'time_penalty' && question?.isPenaltyQuestion && (
        <div className="mb-4 rounded-lg border border-red-400/30 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          Time Penalty: a wrong answer on this question will remove seconds from the round.
        </div>
      )}

      {gameType === 'card_gamble' && (
        <section className="mx-auto max-w-3xl text-center">
          {!cards && (
            <div
              aria-live="polite"
              className={`card-risk mb-6 rounded-lg border px-4 py-3 ${
                cardRisk.multiplier >= 5
                  ? 'card-risk--extreme border-red-400/40 bg-red-950/30'
                  : cardRisk.multiplier >= 3
                    ? 'border-orange-300/30 bg-orange-950/20'
                    : 'border-[#d7ad52]/25 bg-[#10211d]'
              }`}
            >
              <p className="font-bold tracking-wide">
                {cardRisk.level} · ×{cardRisk.multiplier} stakes
              </p>
              <p className="mt-1 text-sm text-[#a7afa3]">
                {possibleOutcomes}
              </p>
            </div>
          )}
          {cardCooldownRemaining > 0 && (
            <div className="mx-auto mb-5 max-w-sm" role="status">
              <p className="mb-2 text-sm text-[#a7afa3]">
                Next pick in {cardCooldownRemaining}s
              </p>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#d7ad52]/15">
                <div
                  className="h-full rounded-full bg-[#d7ad52] transition-[width] duration-100"
                  style={{ width: `${cardCooldownProgress}%` }}
                />
              </div>
            </div>
          )}
          {!cards ? (
            <>
              <h2 className="mb-7 text-2xl font-semibold">Pick a card</h2>
              <div className="grid grid-cols-3 gap-3 md:gap-6">
                {[0,1,2].map((index) => (
                  <button key={index} disabled={submitting || cardCooldownRemaining > 0} onClick={() => pickCard(index)} className={`aspect-4/5 rounded-xl border-2 border-[#d7ad52]/50 bg-[#10211d] text-4xl text-[#d7ad52] shadow-lg transition hover:-translate-y-1 hover:border-[#f2cf79] disabled:cursor-not-allowed disabled:opacity-50 ${cardRisk.multiplier >= 3 ? 'card-stress' : ''}`}>✣</button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className={`mb-4 text-sm font-bold ${noPayoutHand ? 'text-red-300' : 'text-[#f2cf79]'}`} role="status">
                {noPayoutHand
                  ? 'Dead hand — every card paid out 0 points.'
                  : `${revealedRisk?.level} · x${revealedRisk?.multiplier} stakes`}
              </p>
              <div className="mb-4 flex justify-center gap-3 md:gap-6">
                {cards.map((card, index) => {
                  const cardValue = revealedCardValues?.[card] ?? 0
                  return (
                    <div
                      key={index}
                      className="card-reveal h-40 w-32 md:h-48 md:w-40"
                      role="img"
                      aria-label={`${card} card, ${formatCardValue(cardValue)} points`}
                    >
                      <div
                        aria-hidden="true"
                        className="card-reveal__inner"
                        style={{ animationDelay: `${index * 140}ms` }}
                      >
                        <div className="card-reveal__face card-reveal__back">✣</div>
                        <div className={`card-reveal__face card-reveal__front border ${card === 'cat' ? 'border-green-300 bg-[#e9f3dd] text-[#17251b]' : card === 'lion' ? 'border-red-300 bg-[#f3ded7] text-[#2c1a16]' : 'border-slate-300 bg-[#d9dde0] text-[#1f2421]'}`}>
                          <div className="text-4xl">{card === 'cat' ? '🐱' : card === 'lion' ? '🦁' : '🪨'}</div>
                          <b className="mt-2 capitalize">{card}</b>
                          <b>{formatCardValue(cardValue)}</b>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
          <div className="mt-7 flex flex-wrap items-center justify-end gap-3">
            <span className="mr-auto text-sm text-[#a7afa3]">Turn: {turn ?? 0} · Round gain: {roundPoints}</span>
            {cards && (
              <button
                disabled={submitting || cardCooldownRemaining > 0}
                onClick={nextCardTurn}
                className="rounded-md bg-[#d7ad52] px-5 py-2 font-bold text-[#081311] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cardCooldownRemaining > 0
                  ? `Next turn in ${cardCooldownRemaining}s`
                  : 'Next Turn →'}
              </button>
            )}
            <button disabled={submitting || completeStarted} onClick={() => setConfirmStop(true)} className="rounded-md border border-[#d7ad52]/40 px-5 py-2 text-sm hover:bg-[#d7ad52]/10 disabled:cursor-not-allowed disabled:opacity-50">Stop / Keep My Points</button>
          </div>
        </section>
      )}

      {(gameType === 'bodmas' || gameType === 'missing_letters' || gameType === 'turtle_family' || gameType === 'sudoku') && question && (
        <section className="mx-auto max-w-5xl">
          {gameType === 'bodmas' && (
            <div className="mx-auto max-w-xl text-center">
              <h2 className="mb-5 text-xl font-semibold">Solve the Expression</h2>
              <div className="rounded-lg border border-[#d7ad52]/25 bg-[#10211d] px-5 py-6 text-3xl font-bold">{question.questionData.expression}</div>
              <input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Enter your answer" type="number" className="mt-5 w-full rounded-lg border border-[#d7ad52]/25 bg-[#10211d] px-4 py-4 text-center outline-none focus:border-[#d7ad52]" />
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
              <p className="mt-5 text-sm text-[#f2cf79]">
                {hintVisible
                  ? `Hint: ${question.questionData.hint}`
                  : `Hint appears after ${HINT_DELAY_SECONDS} seconds`}
              </p>
              <input value={answer} onChange={(e) => setAnswer(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && submitAnswer(answer)} placeholder="Enter the complete word" className="mt-5 w-full rounded-lg border border-[#d7ad52]/25 bg-[#10211d] px-4 py-4 text-center uppercase outline-none focus:border-[#d7ad52]" />
              <div className="mt-5 flex justify-center gap-3">
                <button disabled={submitting} onClick={() => submitAnswer(answer)} className="rounded-md bg-[#d7ad52] px-8 py-3 font-bold text-[#081311]">Submit</button>
                {skipVisible && (
                  <button disabled={submitting} onClick={skipQuestion} className="rounded-md border border-[#d7ad52]/40 px-8 py-3 hover:bg-[#d7ad52]/10 disabled:opacity-50">Skip word</button>
                )}
              </div>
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

        </section>
      )}

      {gameType === 'balloon_burst' && balloon && (
        <section className="mx-auto max-w-xl text-center">
          <button
            type="button"
            disabled={bursting || clickCooldownRemaining > 0}
            onClick={pumpBalloon}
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
          <p className="mt-2 text-sm text-[#a7afa3]" role="status">
            {clickCooldownRemaining > 0
              ? `Next click in ${clickCooldownRemaining}s`
              : 'One click per second'}
          </p>
          <p className="mt-6 text-sm text-[#a7afa3]">Round points: {roundPoints}</p>
          {bursting && (
            <p className="mt-2 text-sm text-[#f2cf79]">
              The balloon burst. Wait for the countdown before switching.
            </p>
          )}
          <button disabled={submitting || switchCooldownRemaining > 0} onClick={nextBalloon} className="mt-5 rounded-md bg-[#d7ad52] px-8 py-3 font-bold text-[#081311] disabled:cursor-not-allowed disabled:opacity-50">
            {switchCooldownRemaining > 0 ? `Next balloon in ${switchCooldownRemaining}s` : 'Next →'}
          </button>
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
      {gameType === 'card_gamble' && (
        <ConfirmationDialog
          open={confirmStop}
          title="Stop and keep your points?"
          description={`End this round now and keep your ${roundPoints} round points?`}
          confirmLabel="Stop and keep points"
          cancelLabel="Continue playing"
          pending={completeStarted}
          onCancel={() => setConfirmStop(false)}
          onConfirm={finishRound}
        />
      )}
    </RoundShell>
  )
}
