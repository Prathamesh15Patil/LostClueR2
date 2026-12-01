import { useState } from 'react'
import { apiRequest } from '../services/api'
import { useNavigate } from 'react-router'

export default function AdminLogin() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await apiRequest('/admin/login', { method: 'POST', body: { username, password } })
      navigate('/admin/teams')
    } catch (e) {
      setError(e.message)
      setLoading(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#081311] px-5 text-[#f3edda]">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17] p-7">
        <h1 className="mb-2 text-center text-2xl font-semibold">⚙ Daddy's Portal</h1>
        <h1 className="mb-8 text-center text-sm">Only real daddys allowed</h1>
        <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" required autoComplete="username" className="mb-3 w-full rounded-md border border-[#d7ad52]/20 bg-[#10211d] px-4 py-3 outline-none focus:border-[#d7ad52]" />
        <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required type="password" autoComplete="current-password" className="mb-4 w-full rounded-md border border-[#d7ad52]/20 bg-[#10211d] px-4 py-3 outline-none focus:border-[#d7ad52]" />
        {error && <p role="alert" className="mb-4 text-sm text-[#f0a29b]">{error}</p>}
        <button disabled={loading} className="w-full rounded-md bg-[#d7ad52] px-5 py-3 font-bold text-[#081311] disabled:opacity-60">{loading ? "Checking daddy's credentials…" : 'Let Daddy In →'}</button>
      </form>
    </main>
  )
}
