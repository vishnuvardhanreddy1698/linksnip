import { Router } from 'express'
import { createLinksController } from '../controllers/links.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { rateLimit } from '../middleware/rateLimit.js'
import { validate } from '../middleware/validate.js'
import { createLinkSchema, updateLinkSchema } from '../lib/schemas.js'

export default function linkRoutes(db) {
  const router = Router()
  const controller = createLinksController(db)

  router.use(requireAuth)

  // 20 new links per hour per user (keyed on the authenticated user, not the IP).
  const createLimiter = rateLimit({
    windowMs: 60 * 60_000,
    max: 20,
    message: 'Link creation limit reached (20 per hour). Try again later.',
    keyGenerator: (req) => `user:${req.userId}`,
  })

  router.get('/', controller.list)
  router.post('/', createLimiter, validate(createLinkSchema), controller.create)
  router.get('/:id', controller.getOne)
  router.patch('/:id', validate(updateLinkSchema), controller.update)
  router.delete('/:id', controller.remove)
  router.get('/:id/stats', controller.stats)

  return router
}
