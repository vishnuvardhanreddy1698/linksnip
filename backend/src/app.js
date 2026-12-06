import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import authRoutes from './routes/auth.js'
import linkRoutes from './routes/links.js'
import createRedirectRouter from './routes/redirect.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Built SPA. Present on a single-service deploy (Render) and in local
// production builds; absent during `vite dev`, where Vite serves it.
const CLIENT_DIST = path.resolve(__dirname, '../../frontend/dist')
// Client-side routes that must render the SPA, never a short-code lookup.
const SPA_ROUTES = ['/', '/login', '/register', '/dashboard']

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
    [
      process.env.CLIENT_URL,
      process.env.BASE_URL,
      process.env.RENDER_EXTERNAL_URL, // injected by Render: same-origin deploy
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ]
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

  // Liveness + database probe. Always 200 while the process is alive (so a
  // transient DB blip cannot put Render into a restart loop); the `database`
  // field tells you whether Postgres answered.
  app.get('/api/health', async (req, res) => {
    let database = 'disconnected'
    try {
      const { error } = await db.from('users').select('id').limit(1)
      if (!error) database = 'connected'
    } catch {
      // stays 'disconnected'
    }
    res.json({
      status: 'ok',
      service: 'linksnip-api',
      database,
      uptime: Math.round(process.uptime()),
    })
  })

  app.use('/api/auth', authRoutes(db))
  app.use('/api/links', linkRoutes(db))

  // Unknown /api/* must be JSON, not the HTML 404 page.
  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found' }))

  // Static SPA (single-service deploy). Hashed assets get a long cache;
  // index.html must never be cached, or users get a stale bundle.
  if (fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
    app.use(
      express.static(CLIENT_DIST, {
        index: false,
        setHeaders(res, filePath) {
          res.setHeader(
            'Cache-Control',
            filePath.endsWith('index.html')
              ? 'no-cache'
              : 'public, max-age=31536000, immutable'
          )
        },
      })
    )
    app.get(SPA_ROUTES, (req, res) =>
      res.sendFile(path.join(CLIENT_DIST, 'index.html'), {
        headers: { 'Cache-Control': 'no-cache' },
      })
    )
  }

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
