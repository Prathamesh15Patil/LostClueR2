import { useEffect, useState } from 'react'

// Offline comes from the browser's online/offline events. Server trouble comes
// from api.js, which reports on real requests, so nothing polls the server.
export default function ConnectionBanner() {
  const [online, setOnline] = useState(navigator.onLine)
  const [serverReachable, setServerReachable] = useState(true)

  useEffect(() => {
    const goOnline = () => {
      setOnline(true)
      setServerReachable(true)
    }
    const goOffline = () => setOnline(false)
    const onReachable = (event) => setServerReachable(event.detail)

    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    window.addEventListener('api:reachable', onReachable)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('api:reachable', onReachable)
    }
  }, [])

  if (online && serverReachable) return null

  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-50 bg-[#d7ad52] px-4 py-2 text-center text-sm font-semibold text-[#081311]">
      {online
        ? 'Reconnecting to the server… your next action will retry.'
        : 'You are offline. Reconnecting when your network returns…'}
    </div>
  )
}
