const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3002/api'
).replace(/\/+$/, '')

// Tells the connection banner whether the server could be reached.
function reportReachable(reachable) {
  window.dispatchEvent(new CustomEvent('api:reachable', { detail: reachable }))
}

export async function apiRequest(path, { body, headers, ...options } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  } catch {
    reportReachable(false)
    throw new Error('Cannot reach the server. Check your connection.')
  }

  if ([502, 503, 504].includes(response.status)) {
    reportReachable(false)
    throw new Error('The server is starting up or unavailable. Please retry in a moment.')
  }

  reportReachable(true)
  const payload = await response.json()

  if (!response.ok || payload.success !== true) {
    throw new Error(payload.message || `Request failed (${response.status})`)
  }

  return payload.data
}
