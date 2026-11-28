import { useState } from 'react'
import { apiRequest } from '../../services/api'
import PrimaryButton from '../PrimaryButton'
import { useNavigate } from 'react-router'

function LoginForm() {
  const navigate = useNavigate()
  const [teamName, setTeamName] = useState('')
  const [accessCode, setAccessCode] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      await apiRequest('/teams/login', {
        method: 'POST',
        body: { teamName, accessCode },
      })
      navigate('/dashboard')
    } catch (requestError) {
      setError(requestError.message)
      setIsSubmitting(false)
    }
  }

  return (
    <form className="login-form grid" onSubmit={handleSubmit}>
      <div className="login-form__heading">
        <span className="eyebrow">TEAM ACCESS</span>
        <h2>Enter the hunt</h2>
        <p>Use the team name and access code provided by your organiser.</p>
      </div>

      <label className="field grid gap-2">
        <span>Team name</span>
        <input
          autoComplete="organization"
          name="teamName"
          onChange={(event) => setTeamName(event.target.value)}
          placeholder="e.g. CodeCrackers"
          required
          value={teamName}
        />
      </label>

      <label className="field grid gap-2">
        <span>Access code</span>
        <input
          autoComplete="current-password"
          name="accessCode"
          onChange={(event) => setAccessCode(event.target.value)}
          placeholder="Enter your team code"
          required
          type="password"
          value={accessCode}
        />
      </label>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <PrimaryButton className="login-form__submit" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Enter the hunt'}
        <span aria-hidden="true">→</span>
      </PrimaryButton>

      <p className="login-form__help">
        Having trouble? Ask your event organiser for assistance.
      </p>
    </form>
  )
}

export default LoginForm
