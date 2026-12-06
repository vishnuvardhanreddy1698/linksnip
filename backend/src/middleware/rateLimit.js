/**
 * Minimal fixed-window rate limiter (in-memory).
 * Enough for a single-instance Capstone deployment; swap for Redis
 * or `express-rate-limit` + a shared store if you scale horizontally.
 */
const buckets = new Map()

export function rateLimit({
  windowMs = 60_000,
  max = 30,
  message = 'Too many requests, slow down.',
  keyGenerator,
} = {}) {
  return function limiter(req, res, next) {
    // Per-IP by default; pass keyGenerator to scope by user instead.
    const key = keyGenerator ? keyGenerator(req) : `${req.ip}|${req.baseUrl}${req.path}`
    const now = Date.now()
    let bucket = buckets.get(key)

    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs }
      buckets.set(key, bucket)
    }

    bucket.count += 1

    res.set('X-RateLimit-Limit', String(max))
    res.set('X-RateLimit-Remaining', String(Math.max(0, max - bucket.count)))
    res.set('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)))

    if (bucket.count > max) {
      res.set('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)))
      return res.status(429).json({ error: message })
    }
    return next()
  }
}
