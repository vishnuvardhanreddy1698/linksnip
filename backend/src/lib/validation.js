export const SHORT_CODE_RE = /^[A-Za-z0-9-]{1,20}$/
export const MAX_CODE_LENGTH = 20
export const MAX_URL_LENGTH = 2048

// Short codes that would shadow our own routes.
export const RESERVED_CODES = new Set([
  'api', 'auth', 'login', 'register', 'dashboard', 'admin', 'app', 'www',
  'static', 'assets', 'health', 'favicon.ico', 'robots.txt', 'terms', 'privacy',
])

/** True only for absolute http(s) URLs. */
export function isValidHttpUrl(value) {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return false
  try {
    const url = new URL(trimmed)
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname)
  } catch {
    return false
  }
}

export function isValidEmail(value) {
  return typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}

/** 6 random chars from [a-zA-Z0-9]. */
export function generateCode() {
  let code = ''
  while (code.length < 6) code += Math.random().toString(36).slice(2, 8)
  return code.slice(0, 6)
}

export function normalizeUrl(value) {
  const trimmed = value.trim()
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}
