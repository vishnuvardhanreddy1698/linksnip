import { Router } from 'express'
import { createAuthController } from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { rateLimit } from '../middleware/rateLimit.js'

export default function authRoutes(db) {
  const router = Router()
  const controller = createAuthController(db)

  // 20 attempts / 10 min per IP per endpoint — keeps credential stuffing expensive.
  const authLimiter = rateLimit({ windowMs: 10 * 60_000, max: 20, message: 'Too many attempts. Try again in a few minutes.' })

  router.post('/register', authLimiter, controller.register)
  router.post('/login', authLimiter, controller.login)
  router.get('/me', requireAuth, controller.me)

  return router
}
