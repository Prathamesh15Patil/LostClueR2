import { useState } from 'react'
import { apiRequest } from '../../services/api'
import BrandMark from '../BrandMark'
import ConfirmationDialog from '../shared/ConfirmationDialog'
import { useNavigate } from 'react-router'

function DashboardHeader({ team, rank }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [isConfirmingLogout, setIsConfirmingLogout] = useState(false)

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
      <div className="dashboard-header__brand">
        <BrandMark compact />
      </div>
      <div className="dashboard-header__event">Technical Treasure Hunt · Round 2</div>
      <div className="team-summary">
        <span className="team-summary__name">{team.teamName}</span>
        <span className="team-summary__divider" aria-hidden="true" />
        {/* <span className="team-summary__points">{team.points} pts</span> */}
        <span className="team-summary__rank">Rank {rank ?? '—'}</span>
        <button
          className="text-button"
          onClick={() => setIsConfirmingLogout(true)}
          type="button"
        >
          Log out
        </button>
      </div>
      <ConfirmationDialog
        cancelLabel="Stay logged in"
        confirmLabel={isLoggingOut ? 'Logging out…' : 'Log out'}
        description="Are you sure you want to log out?"
        error={error}
        onCancel={() => {
          setIsConfirmingLogout(false)
          setError('')
        }}
        onConfirm={handleLogout}
        open={isConfirmingLogout}
        pending={isLoggingOut}
        title="Confirm log out"
      />
    </header>
  )
}

export default DashboardHeader
