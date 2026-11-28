const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3002/api'
).replace(/\/+$/, '')

export async function apiRequest(path, { body, headers, ...options } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const payload = await response.json()

  if (!response.ok || payload.success !== true) {
    throw new Error(payload.message || `Request failed (${response.status})`)
  }

  return payload.data
}
