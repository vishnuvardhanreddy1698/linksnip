const ORIGIN = typeof window !== 'undefined' ? window.location.origin : ''

const API_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : `${ORIGIN}/api`)
).replace(/\/+$/, '')

export const BASE_URL = (
  import.meta.env.VITE_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5000' : ORIGIN)
).replace(/\/+$/, '')

const TOKEN_KEY = 'linksnip_token'

export const tokenStorage = {
  get() {
    try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
  },
  set(token) {
    try { localStorage.setItem(TOKEN_KEY, token) } catch {   }
  },
  clear() {
    try { localStorage.removeItem(TOKEN_KEY) } catch {   }
  },
}

export class ApiError extends Error {
  constructor(message, status, errors = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (auth) {
    const token = tokenStorage.get()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Cannot reach the LinkSnip API. Is the backend running?', 0)
  }

  const payload = await response.json().catch(() => null)

  if (response.status === 401 && auth) {
    tokenStorage.clear()
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('linksnip:unauthorized'))
    }
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.error || `Request failed with status ${response.status}`,
      response.status,
      payload?.errors ?? null
    )
  }
  return payload
}

export const api = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => request('/auth/me'),
  forgotPassword: (email) =>
    request('/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
  resetPassword: (token, password) =>
    request('/auth/reset-password', { method: 'POST', body: { token, password }, auth: false }),

  listLinks: () => request('/links'),
  createLink: (payload) => request('/links', { method: 'POST', body: payload }),
  getLink: (id) => request(`/links/${id}`),
  updateLink: (id, payload) => request(`/links/${id}`, { method: 'PATCH', body: payload }),
  deleteLink: (id) => request(`/links/${id}`, { method: 'DELETE' }),
  stats: (id) => request(`/links/${id}/stats`),
}

export const shortUrlFor = (link) => link?.short_url || `${BASE_URL}/${link?.short_code ?? ''}`
