import jwt from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'

const TOKEN_TTL = '7d'
const ALGORITHM = 'HS256'

const revoked = new Map()

function pruneRevoked() {
  const now = Date.now()
  for (const [jti, expiresAt] of revoked) {
    if (expiresAt <= now) revoked.delete(jti)
  }
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: TOKEN_TTL,
    algorithm: ALGORITHM,
    jwtid: randomUUID(),
  })
}

export function revokeToken(token) {
  try {
    const payload = jwt.decode(token)
    if (payload?.jti) revoked.set(payload.jti, (payload.exp ?? 0) * 1000)
    return true
  } catch {
    return false
  }
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const [scheme, token] = header.split(' ')

  if (!token || scheme.toLowerCase() !== 'bearer') {
    return res.status(401).json({ error: 'Authentication required' })
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: [ALGORITHM] })
    pruneRevoked()
    if (payload.jti && revoked.has(payload.jti)) {
      return res.status(401).json({ error: 'Session has ended. Please log in again.' })
    }
    req.userId = payload.sub
    req.token = token
    return next()
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }
}
