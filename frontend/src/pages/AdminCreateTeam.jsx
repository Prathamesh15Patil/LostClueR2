import { useState } from 'react'
import { apiRequest } from '../services/api'
import { Link, useNavigate } from 'react-router'

export default function AdminCreateTeam() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ teamName: '', leaderName: '', leaderEmail: '' })
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [emailStatus, setEmailStatus] = useState('')

  function update(field, value) { setForm((current) => ({ ...current, [field]: value })) }

  async function generate(event) {
    event.preventDefault()
    setLoading(true); setError(''); setEmailStatus('')
    try {
      setPreview(await apiRequest('/admin/generateAccessCode', { method: 'POST', body: form }))
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }

  async function register() {
    setLoading(true); setError('')
    try {
      await apiRequest('/admin/register', { method: 'POST', body: { previewToken: preview.previewToken } })
      setPreview((current) => ({ ...current, registered: true }))
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }

  async function sendEmail() {
    setLoading(true); setError(''); setEmailStatus('')
    try {
      const result = await apiRequest('/admin/email-credentials', { method: 'POST', body: { teamName: preview.teamName } })
      setEmailStatus('Email sent to ' + result.sentTo)
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }

  async function logout() {
    await apiRequest('/admin/logout', { method: 'POST' })
    navigate('/admin')
  }

  return (
    <main className="min-h-screen bg-[#081311] text-[#f3edda]">
      <aside className="fixed bottom-0 left-0 top-0 hidden w-56 border-r border-[#d7ad52]/15 bg-[#0c1a17] p-5 md:block">
        <h2 className="text-sm font-bold text-[rgb(215,173,82)]">Treasure Hunt Admin🐐🐐🐐</h2>
        <nav className="mt-8 grid gap-2 text-sm">
          <Link to="/admin/teams" className="rounded-md bg-[#d7ad52]/15 px-4 py-3">Teams</Link>
          <Link to="/admin/leaderboard" className="rounded-md px-4 py-3 text-[#a7afa3] hover:bg-[#d7ad52]/10">Leaderboard</Link>
          <Link to="/admin/round-progress" className="rounded-md px-4 py-3 text-[#a7afa3] hover:bg-[#d7ad52]/10">Round progress</Link>
          <button onClick={logout} className="mt-4 px-4 py-3 text-left text-[#a7afa3]">Logout</button>
        </nav>
      </aside>
      <div className="md:ml-56">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d7ad52]/15 px-6 py-4 md:hidden">
          <nav className="flex flex-wrap gap-4 text-sm">
            <Link to="/admin/teams">Teams</Link>
            <Link to="/admin/leaderboard">Leaderboard</Link>
            <Link to="/admin/round-progress">Round progress</Link>
          </nav>
          <button onClick={logout} className="text-sm">Logout</button>
        </header>
        <div className="mx-auto max-w-3xl p-6 md:p-10">
          <span className="text-xs font-bold tracking-[.16em] text-[#d7ad52]">TEAM MANAGEMENT</span>
          <h1 className="mt-2 text-3xl font-semibold">Create Team</h1>
          <div className="mt-7 grid gap-6 md:grid-cols-2">
            <form onSubmit={generate} className="rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17] p-5">
              <label className="block text-sm">Team label<input value={form.teamName} onChange={(e) => update('teamName', e.target.value)} pattern="[a-zA-Z0-9]{1,40}" required className="mt-2 w-full rounded-md border border-[#d7ad52]/20 bg-[#10211d] px-4 py-3" /></label>
              <label className="mt-4 block text-sm">Leader name<input value={form.leaderName} onChange={(e) => update('leaderName', e.target.value)} required className="mt-2 w-full rounded-md border border-[#d7ad52]/20 bg-[#10211d] px-4 py-3" /></label>
              <label className="mt-4 block text-sm">Leader email<input value={form.leaderEmail} onChange={(e) => update('leaderEmail', e.target.value)} type="email" required className="mt-2 w-full rounded-md border border-[#d7ad52]/20 bg-[#10211d] px-4 py-3" /></label>
              {error && <p role="alert" className="mt-4 text-sm text-[#f0a29b]">{error}</p>}
              <button disabled={loading} className="mt-5 w-full rounded-md bg-[#d7ad52] px-5 py-3 font-bold text-[#081311] disabled:opacity-60">{loading ? 'Working…' : 'Generate access code'}</button>
            </form>
            {preview && (
              <section className="rounded-xl border border-[#d7ad52]/20 bg-[#10211d] p-5">
                {preview.registered ? (
                  <><div className="text-4xl">✓</div><h2 className="mt-3 text-xl font-semibold">Team registered</h2><p className="mt-2 text-sm text-[#a7afa3]">{preview.teamName}</p><p className="mt-4 text-center text-2xl font-bold tracking-[.25em] text-[#f2cf79]">{preview.accessCode}</p><button disabled={loading} onClick={sendEmail} className="mt-4 w-full rounded-md border border-[#d7ad52]/40 px-5 py-3 font-bold hover:bg-[#d7ad52]/10 disabled:opacity-60">Email team name and code to leader</button>{emailStatus && <p className="mt-3 text-sm text-green-300">{emailStatus}</p>}</>
                ) : (
                  <><span className="text-xs font-bold text-[#d7ad52]">CONFIRM TEAM</span><h2 className="mt-2 text-xl font-semibold">{preview.teamName}</h2><p className="mt-3 text-sm text-[#a7afa3]">{preview.leaderName}<br />{preview.leaderEmail}</p><div className="mt-5 rounded-lg border border-[#d7ad52]/30 p-4 text-center"><span className="text-xs text-[#a7afa3]">6-digit access code</span><strong className="mt-1 block text-3xl tracking-[.25em] text-[#f2cf79]">{preview.accessCode}</strong></div><button disabled={loading} onClick={register} className="mt-4 w-full rounded-md bg-[#d7ad52] px-5 py-3 font-bold text-[#081311]">Confirm and register</button></>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
