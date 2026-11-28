export function formatTime(seconds) {
  const safe = Math.max(0, Math.ceil(seconds))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

export function remainingSeconds(startedAt, duration, penaltySeconds = 0) {
  if (!startedAt) return duration
  const elapsed = (Date.now() - new Date(startedAt).getTime()) / 1000
  return Math.max(0, duration - elapsed - penaltySeconds)
}
