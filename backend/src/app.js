import express from 'express'
import cors from 'cors'
import authRoutes from './routes/auth.js'
import linkRoutes from './routes/links.js'
import createRedirectRouter from './routes/redirect.js'

/**
 * Builds the Express app around an injected database client.
 * Injection keeps the HTTP layer testable without a live Supabase
 * project (see backend/tests/), and production passes the real client.
 */
export function createApp(db) {
  const app = express()

  app.set('trust proxy', 1) // Render sits behind a proxy: needed for correct req.ip
  app.disable('x-powered-by')

  const allowedOrigins = new Set(
    [process.env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173']
      .filter(Boolean)
      .map((o) => o.replace(/\/+$/, ''))
  )

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin / curl / server-to-server requests send no Origin header.
        if (!origin || allowedOrigins.has(origin.replace(/\/+$/, ''))) return callback(null, true)
        return callback(new Error(`Origin ${origin} is not allowed by CORS`))
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
    })
  )

  app.use(express.json({ limit: '64kb' }))

  app.get('/api/health', (req, res) =>
    res.json({ status: 'ok', service: 'linksnip-api', uptime: Math.round(process.uptime()) })
  )

  app.use('/api/auth', authRoutes(db))
  app.use('/api/links', linkRoutes(db))

  // Unknown /api/* must be JSON, not the HTML 404 page.
  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found' }))

  // Public short-link redirect lives at the root.
  app.use('/', createRedirectRouter(db))

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err?.message?.includes('not allowed by CORS')) {
      return res.status(403).json({ error: 'Origin not allowed' })
    }
    console.error('[linksnip] unhandled error:', err)
    return res.status(500).json({ error: 'Internal server error' })
  })

  return app
}
