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

const CLIENT_DIST = path.resolve(__dirname, '../../frontend/dist')

const SPA_ROUTES = ['/', '/login', '/register', '/dashboard', '/forgot-password', '/reset-password']

export function createApp(db) {
  const app = express()

  app.set('trust proxy', 1)
  app.disable('x-powered-by')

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

  app.use((req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
    res.setHeader('X-Request-Id', req.get('x-request-id') || randomUUID())
    next()
  })

  app.use(compression())

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))
  }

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
      process.env.RENDER_EXTERNAL_URL,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ]
      .filter(Boolean)
      .map((o) => o.replace(/\/+$/, ''))
  )

  app.use(
    cors({
      origin(origin, callback) {

        if (!origin || allowedOrigins.has(origin.replace(/\/+$/, ''))) return callback(null, true)
        return callback(new Error(`Origin ${origin} is not allowed by CORS`))
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
    })
  )

  app.use(express.json({ limit: '10kb' }))

  const healthLimiter = rateLimit({ windowMs: 60_000, max: 30 })

  app.get('/api/health', healthLimiter, async (req, res) => {
    let database = 'disconnected'
    try {
      const { error } = await db.from('users').select('id').limit(1)
      if (!error) database = 'connected'
    } catch {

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

  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found' }))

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

  app.use('/', createRedirectRouter(db))

  const indexHtml = path.join(CLIENT_DIST, 'index.html')
  if (fs.existsSync(indexHtml)) {
    app.get('*', (req, res) =>
      res.sendFile(indexHtml, { headers: { 'Cache-Control': 'no-cache' } })
    )
  } else {
    app.use((req, res) => res.status(404).send(notFoundPage()))
  }

  app.use((err, req, res, next) => {
    if (err?.message?.includes('not allowed by CORS')) {
      return res.status(403).json({ error: 'Origin not allowed' })
    }
    console.error('[linksnip] unhandled error:', err)
    return res.status(500).json({ error: 'Internal server error' })
  })

  return app
}
