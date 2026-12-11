import { useLocation, useNavigate } from 'react-router'

// Shown on every page except the two login pages and the dashboard (the team home).
const HIDDEN_PATHS = ['/', '/admin', '/dashboard']

export default function BackButton() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  if (HIDDEN_PATHS.includes(pathname)) return null

  return (
    <button
      type="button"
      onClick={() => navigate(-1)}
      className="fixed bottom-4 left-4 z-40 rounded-md border border-[#d7ad52]/40 bg-[#0c1a17] px-4 py-2 text-sm text-[#f3edda] hover:bg-[#d7ad52]/10"
    >
      ← Back
    </button>
  )
}
