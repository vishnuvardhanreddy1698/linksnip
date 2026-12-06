import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import compression from 'compression'
import morgan from 'morgan'
import { randomUUID } from 'node:crypto'
import authRoutes from './routes/auth.js'
import linkRoutes from './routes/links.js'
import createRedirectRouter from './routes/redirect.js'
import { rateLimit } from './middleware/rateLimit.js'
import { notFoundPage } from './views/pages.js'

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

  // Security headers. The CSP is explicit rather than default because the SPA
  // loads Google Fonts and ships one inline theme script; upgrade-insecure-
  // requests is off so plain http://localhost works in development.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: null,
        },
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'no-referrer' },
    })
  )

  // Nothing on this origin needs a camera, mic or geolocation.
  app.use((req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
    res.setHeader('X-Request-Id', req.get('x-request-id') || randomUUID())
    next()
  })

  app.use(compression())

  // Request log. Silenced in tests so the suite output stays readable.
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))
  }

  // One response envelope for every JSON route: { message, data } on success,
  // { message, error } on failure. The legacy top-level keys are kept so older
  // clients (and the tests) keep working unchanged.
  app.use((req, res, next) => {
    const json = res.json.bind(res)
    res.json = (body) => {
      if (body && typeof body === 'object' && !Array.isArray(body) && !('message' in body)) {
        const isError = typeof body.error === 'string'
        return json(
          isError
            ? { message: body.error, ...body }
            : { message: body.message ?? 'OK', data: body, ...body }
        )
      }
      return json(body)
    }
    next()
  })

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

  app.use(express.json({ limit: '10kb' }))

  // Liveness + database probe. Always 200 while the process is alive (so a
  // transient DB blip cannot put Render into a restart loop); the `database`
  // field tells you whether Postgres answered.
  const healthLimiter = rateLimit({ windowMs: 60_000, max: 30 })

  app.get('/api/health', healthLimiter, async (req, res) => {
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

  // Public short-link redirect lives at the root. Single-segment paths are
  // always treated as short codes.
  app.use('/', createRedirectRouter(db))

  // Anything left over is either a client-side route (/a/b/c) or, when no
  // build is present, an unknown path. Serve the SPA shell so the React
  // router can render its own 404 page, or the styled server 404 page.
  const indexHtml = path.join(CLIENT_DIST, 'index.html')
  if (fs.existsSync(indexHtml)) {
    app.get('*', (req, res) =>
      res.sendFile(indexHtml, { headers: { 'Cache-Control': 'no-cache' } })
    )
  } else {
    app.use((req, res) => res.status(404).send(notFoundPage()))
  }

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
