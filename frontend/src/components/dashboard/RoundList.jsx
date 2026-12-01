function getRoundStatus(rounds, index) {
  const progressStatus = rounds[index].progressStatus

  if (progressStatus === 'completed') return 'completed'
  if (progressStatus === 'in_progress') return 'in_progress'

  const previousRoundsCompleted = rounds
    .slice(0, index)
    .every((round) => round.progressStatus === 'completed')

  return previousRoundsCompleted ? 'ready' : 'locked'
}

const statusLabels = {
  completed: 'Completed',
  in_progress: 'In progress',
  ready: 'Ready',
  locked: 'Locked',
}

function RoundList({ rounds, onSelect }) {
  return (
    <ol className="round-list grid">
      {rounds.map((round, index) => {
        const status = getRoundStatus(rounds, index)

        return (
          <li
            className={`round-card round-card--${status} ${status === 'locked' ? 'cursor-not-allowed' : 'cursor-pointer transition hover:border-[#d7ad52]/60'}`}
            key={round._id}
            onClick={() => status !== 'locked' && onSelect?.(round)}
          >
            <div className="round-card__number">{round.roundNumber}</div>
            <div className="round-card__content">
              <span className="eyebrow">ROUND {String(round.roundNumber).padStart(2, '0')}</span>
              <h3>{round.roundName}</h3>
              <p>{round.roundDescription}</p>
              {status === 'completed' && (
                <p className="mt-2 text-sm text-[#f2cf79]">
                  Points earned: <strong>{round.pointsEarned ?? 0}</strong>
                </p>
              )}
            </div>
            <span className={`status-pill status-pill--${status}`}>
              {statusLabels[status]}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export default RoundList
