import { useState } from 'react'
import { apiRequest } from '../../services/api'
import BrandMark from '../BrandMark'
import { useNavigate } from 'react-router'

function DashboardHeader({ team, rank }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  async function handleLogout() {
    setError('')
    setIsLoggingOut(true)

    try {
      await apiRequest('/teams/logout', { method: 'POST' })
      navigate('/')
    } catch (requestError) {
      setError(requestError.message)
      setIsLoggingOut(false)
    }
  }

  return (
    <header className="dashboard-header">
      <a aria-label="Technical Treasure Hunt home" className="dashboard-header__brand" href="/">
        <BrandMark compact />
      </a>
      <div className="dashboard-header__event">Technical Treasure Hunt · Round 2</div>
      <div className="team-summary">
        <span className="team-summary__name">{team.teamName}</span>
        <span className="team-summary__divider" aria-hidden="true" />
        <span className="team-summary__points">{team.points} pts</span>
        <span className="team-summary__rank">Rank {rank ?? '—'}</span>
        <button
          className="text-button"
          disabled={isLoggingOut}
          onClick={handleLogout}
          type="button"
        >
          {isLoggingOut ? 'Leaving…' : 'Log out'}
        </button>
      </div>
      {error && (
        <p className="dashboard-header__error" role="alert">
          {error}
        </p>
      )}
    </header>
  )
}

export default DashboardHeader
