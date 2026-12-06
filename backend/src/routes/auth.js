import { Router } from 'express'
import { createAuthController } from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { rateLimit } from '../middleware/rateLimit.js'

export default function authRoutes(db) {
  const router = Router()
  const controller = createAuthController(db)

  // 10 attempts / minute per IP per endpoint — keeps credential stuffing expensive.
  const authLimiter = rateLimit({
    windowMs: 60_000,
    max: 10,
    message: 'Too many attempts. Try again in a minute.',
  })

  router.post('/register', authLimiter, controller.register)
  router.post('/login', authLimiter, controller.login)
  router.get('/me', requireAuth, controller.me)
  router.post('/logout', requireAuth, controller.logout)

  return router
}
