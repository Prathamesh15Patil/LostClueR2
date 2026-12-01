import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, Outlet } from 'react-router'
import { apiRequest } from '../../services/api'

const MAX_FULLSCREEN_EXITS = 5

function createExitEventId() {
  return window.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export default function TeamGuard() {
  const [access, setAccess] = useState('checking')
  const [team, setTeam] = useState(null)
  const [exitCount, setExitCount] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(
    () => Boolean(document.fullscreenElement),
  )
  const [hasPendingExitReport, setHasPendingExitReport] = useState(false)
  const [isReportingExit, setIsReportingExit] = useState(false)
  const [fullscreenError, setFullscreenError] = useState('')
  const hasEnteredFullscreen = useRef(Boolean(document.fullscreenElement))
  const pendingExitEventId = useRef(null)

  useEffect(() => {
    let active = true
    apiRequest('/teams/me')
      .then(({ team: currentTeam }) => {
        if (!active) return
        setTeam(currentTeam)
        setExitCount(currentTeam.fullscreenExitCount || 0)
        setAccess('allowed')
      })
      .catch(() => {
        if (active) setAccess('denied')
      })

    return () => {
      active = false
    }
  }, [])

  const reportFullscreenExit = useCallback(async (eventId) => {
    setIsReportingExit(true)
    setFullscreenError('')
    try {
      const result = await apiRequest('/teams/fullscreen-exit', {
        method: 'POST',
        body: { eventId },
      })
      pendingExitEventId.current = null
      setHasPendingExitReport(false)
      setExitCount(result.exitCount)
      if (result.disqualified) {
        hasEnteredFullscreen.current = false
        setTeam((currentTeam) => ({
          ...currentTeam,
          isDisqualified: true,
          points: 0,
          status: 'completed',
        }))
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => {})
        }
      }
    } catch (requestError) {
      setFullscreenError(
        `Could not record this fullscreen exit. Retry before continuing. ${requestError.message}`,
      )
    } finally {
      setIsReportingExit(false)
    }
  }, [])

  useEffect(() => {
    if (access !== 'allowed' || team?.isDisqualified) return undefined

    function handleFullscreenChange() {
      const entered = Boolean(document.fullscreenElement)
      setIsFullscreen(entered)

      if (entered) {
        hasEnteredFullscreen.current = true
        setFullscreenError('')
        return
      }

      if (!hasEnteredFullscreen.current || pendingExitEventId.current) return
      hasEnteredFullscreen.current = false
      const eventId = createExitEventId()
      pendingExitEventId.current = eventId
      setHasPendingExitReport(true)
      reportFullscreenExit(eventId)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    handleFullscreenChange()
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {})
      }
    }
  }, [access, reportFullscreenExit, team?.isDisqualified])

  useEffect(() => {
    if (access !== 'allowed' || team?.isDisqualified) return undefined

    function blockContextMenu(event) {
      event.preventDefault()
    }

    function blockInspectionShortcuts(event) {
      const key = event.key.toLowerCase()
      const ctrlOrMeta = event.ctrlKey || event.metaKey
      const devtoolsShortcut =
        event.key === 'F12' ||
        ((event.ctrlKey && event.shiftKey) ||
          (event.metaKey && event.altKey)) &&
          ['i', 'j', 'c', 'k'].includes(key) ||
        (ctrlOrMeta && key === 'u')

      if (devtoolsShortcut) {
        event.preventDefault()
        event.stopPropagation()
      }
    }

    document.addEventListener('contextmenu', blockContextMenu)
    window.addEventListener('keydown', blockInspectionShortcuts, true)
    return () => {
      document.removeEventListener('contextmenu', blockContextMenu)
      window.removeEventListener('keydown', blockInspectionShortcuts, true)
    }
  }, [access, team?.isDisqualified])

  async function enterFullscreen() {
    setFullscreenError('')
    if (typeof document.documentElement.requestFullscreen !== 'function') {
      setFullscreenError('Fullscreen is not supported by this browser. Contact the event organiser.')
      return
    }

    try {
      await document.documentElement.requestFullscreen()
    } catch {
      setFullscreenError('Allow fullscreen in your browser to continue playing.')
    }
  }

  if (access === 'checking') {
    return (
      <main className="grid min-h-screen place-items-center bg-[#081311] text-[#a7afa3]">
        Checking team session…
      </main>
    )
  }
  if (access === 'denied') return <Navigate to="/" replace />

  if (team?.isDisqualified) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#081311] px-5 text-[#f3edda]">
        <section className="max-w-lg rounded-xl border border-red-400/30 bg-[#0c1a17] p-8 text-center">
          <span className="text-xs font-bold tracking-[.16em] text-red-300">GAME ENDED</span>
          <h1 className="mt-3 text-3xl font-semibold">Your team has been disqualified</h1>
          <p className="mt-4 leading-6 text-[#a7afa3]">
            The fullscreen exit limit was exceeded. All rounds were completed with zero points.
            Please contact the event organiser if you believe this was a mistake.
          </p>
        </section>
      </main>
    )
  }

  return (
    <>
      <div aria-hidden={!isFullscreen} inert={!isFullscreen}>
        <Outlet />
      </div>
      {!isFullscreen && (
        <div
          aria-labelledby="fullscreen-title"
          aria-modal="true"
          className="fixed inset-0 z-[100] grid place-items-center bg-[#081311]/95 p-5 text-[#f3edda]"
          role="dialog"
        >
          <section className="w-full max-w-lg rounded-xl border border-[#d7ad52]/30 bg-[#0c1a17] p-7 text-center shadow-2xl">
            <span className="text-xs font-bold tracking-[.16em] text-[#d7ad52]">
              TEAM PLAY REQUIRES FULLSCREEN
            </span>
            <h1 className="mt-3 text-2xl font-semibold" id="fullscreen-title">
              {exitCount > 0 ? `Warning ${exitCount} of ${MAX_FULLSCREEN_EXITS}` : 'Enter fullscreen to continue'}
            </h1>
            <p className="mt-4 leading-6 text-[#a7afa3]">
              {exitCount > 0
                ? `You have exited fullscreen ${exitCount} time${exitCount === 1 ? '' : 's'}. Exceeding ${MAX_FULLSCREEN_EXITS} exits ends the game.`
                : 'The team game stays in fullscreen. Your browser may ask you to confirm.'}
            </p>
            {fullscreenError && (
              <p className="mt-4 text-sm text-red-300" role="alert">{fullscreenError}</p>
            )}
            {hasPendingExitReport ? (
              <button
                className="mt-6 rounded-md bg-[#d7ad52] px-6 py-3 font-bold text-[#081311] disabled:opacity-50"
                disabled={isReportingExit}
                onClick={() => reportFullscreenExit(pendingExitEventId.current)}
                type="button"
              >
                {isReportingExit ? 'Recording warning…' : 'Retry warning report'}
              </button>
            ) : (
              <button
                className="mt-6 rounded-md bg-[#d7ad52] px-6 py-3 font-bold text-[#081311]"
                onClick={enterFullscreen}
                type="button"
              >
                Return to fullscreen
              </button>
            )}
          </section>
        </div>
      )}
    </>
  )
}
