import { Router } from 'express'
import { createAuthController } from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { rateLimit } from '../middleware/rateLimit.js'
import { validate } from '../middleware/validate.js'
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../lib/schemas.js'

export default function authRoutes(db) {
  const router = Router()
  const controller = createAuthController(db)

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
  const forgotLimiter = rateLimit({
    windowMs: 15 * 60_000,
    max: 3,
    message: 'Too many reset requests. Try again in 15 minutes.',
  })
  const resetLimiter = rateLimit({
    windowMs: 15 * 60_000,
    max: 10,
    message: 'Too many reset attempts. Try again in 15 minutes.',
  })

  router.post('/forgot-password', forgotLimiter, validate(forgotPasswordSchema), controller.forgotPassword)
  router.post('/reset-password', resetLimiter, validate(resetPasswordSchema), controller.resetPassword)
  router.get('/me', requireAuth, controller.me)
  router.post('/logout', requireAuth, controller.logout)

  return router
}
