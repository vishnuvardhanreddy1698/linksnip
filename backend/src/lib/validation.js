export const SHORT_CODE_RE = /^[A-Za-z0-9-]{1,20}$/
export const MAX_CODE_LENGTH = 20
export const MAX_URL_LENGTH = 2048

export const RESERVED_CODES = new Set([
  'api', 'auth', 'login', 'register', 'dashboard', 'admin', 'app', 'www',
  'static', 'assets', 'health', 'favicon.ico', 'robots.txt', 'terms', 'privacy',
  'forgot-password', 'reset-password',
])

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

export function generateCode() {
  let code = ''
  while (code.length < 6) code += Math.random().toString(36).slice(2, 8)
  return code.slice(0, 6)
}

export function normalizeUrl(value) {
  const trimmed = value.trim()
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

export function isPrivateHost(value) {
  if (process.env.ALLOW_PRIVATE_URLS === '1') return false
  let hostname
  try {
    hostname = new URL(value).hostname.toLowerCase().replace(/^\[|\]$/g, '')
  } catch {
    return false
  }

  if (
    ['localhost', '0.0.0.0', '::1', '::'].includes(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return true
  }

  const v4 = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!v4) return false
  const a = Number(v4[1])
  const b = Number(v4[2])
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  )
}
