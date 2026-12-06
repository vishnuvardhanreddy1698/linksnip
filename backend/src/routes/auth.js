import { Router } from 'express'
import { createAuthController } from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { rateLimit } from '../middleware/rateLimit.js'
import { validate } from '../middleware/validate.js'
import { registerSchema, loginSchema } from '../lib/schemas.js'

export default function authRoutes(db) {
  const router = Router()
  const controller = createAuthController(db)

  // Separate budgets: registering is cheaper to abuse than logging in, so it
  // gets the tighter allowance.
  const registerLimiter = rateLimit({
    windowMs: 60_000,
    max: 5,
    message: 'Too many sign-up attempts. Try again in a minute.',
  })
  const loginLimiter = rateLimit({
    windowMs: 60_000,
    max: 10,
    message: 'Too many login attempts. Try again in a minute.',
  })

  router.post('/register', registerLimiter, validate(registerSchema), controller.register)
  router.post('/login', loginLimiter, validate(loginSchema), controller.login)
  router.get('/me', requireAuth, controller.me)
  router.post('/logout', requireAuth, controller.logout)

  return router
}
