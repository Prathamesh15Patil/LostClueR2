import { useEffect, useState } from 'react'
import DashboardHeader from '../components/dashboard/DashboardHeader'
import RoundList from '../components/dashboard/RoundList'
import { apiRequest } from '../services/api'
import { useNavigate } from 'react-router'

function Dashboard() {
  const navigate = useNavigate()
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadDashboard() {
      try {
        const [teamData, roundsData, leaderboardData] = await Promise.all([
          apiRequest('/teams/me'),
          apiRequest('/rounds'),
          apiRequest('/leaderboard/me'),
        ])

        if (isCurrent) {
          setDashboard({
            team: teamData.team,
            rounds: roundsData.rounds,
            rank: leaderboardData.rank,
          })
        }
      } catch (requestError) {
        if (isCurrent) setError(requestError.message)
      }
    }

    loadDashboard()

    return () => {
      isCurrent = false
    }
  }, [])

  if (error) {
    return (
      <main className="screen screen--message grid min-h-screen place-items-center">
        <section className="message-panel" role="alert">
          <span className="eyebrow">TEAM DASHBOARD</span>
          <h1>We couldn’t load your team data.</h1>
          <p>{error}</p>
          <a className="primary-button message-panel__link" href="/">
            Return to team login
            <span aria-hidden="true">→</span>
          </a>
        </section>
      </main>
    )
  }

  if (!dashboard) {
    return (
      <main
        aria-live="polite"
        className="screen screen--message grid min-h-screen place-items-center"
      >
        <p className="loading-message">Loading your team dashboard…</p>
      </main>
    )
  }

  const readyRound = dashboard.rounds.find((round, index) => {
    if (round.progressStatus === 'completed' || round.progressStatus === 'in_progress') {
      return false
    }

    return dashboard.rounds
      .slice(0, index)
      .every((previousRound) => previousRound.progressStatus === 'completed')
  })

  function openRound(round) {
    if (round.progressStatus === 'locked') return
    if (round.progressStatus === 'in_progress') {
      navigate(`/round/${round._id}/play`)
    } else if (round.roundNumber === 1) {
      navigate(`/round/${round._id}/intro`)
    } else {
      navigate(`/defence/${round._id}`)
    }
  }

  return (
    <main className="screen screen--dashboard min-h-screen">
      <DashboardHeader team={dashboard.team} rank={dashboard.rank} />
      <section className="dashboard-content">
        <div className="dashboard-intro">
          <div>
            <span className="eyebrow">YOUR HUNT</span>
            <h1>Choose your next move.</h1>
            <p>Rounds unlock in order. Keep an eye on your team’s progress.</p>
          </div>
          <div className="points-card">
            <span className="eyebrow">TEAM POINTS</span>
            <strong>{dashboard.team.points}</strong>
            <span>points</span>
          </div>
        </div>

        <section aria-labelledby="rounds-heading" className="rounds-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">THE CHALLENGES</span>
              <h2 id="rounds-heading">Round progress</h2>
            </div>
            {readyRound && (
              <p className="next-action">
                <span aria-hidden="true" className="next-action__dot" />
                {readyRound.roundName} is ready
              </p>
            )}
          </div>
          <RoundList rounds={dashboard.rounds} onSelect={openRound} />
        </section>
      </section>
      <footer className="screen-footer">
        <span>TECHNICAL TREASURE HUNT</span>
        <span>YOUR PROGRESS IS SAVED</span>
      </footer>
    </main>
  )
}

export default Dashboard
