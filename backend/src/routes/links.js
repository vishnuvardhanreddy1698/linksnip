import { Router } from 'express'
import { createLinksController } from '../controllers/links.controller.js'
import { requireAuth } from '../middleware/auth.js'

export default function linkRoutes(db) {
  const router = Router()
  const controller = createLinksController(db)

  router.use(requireAuth)

  router.get('/', controller.list)
  router.post('/', controller.create)
  router.get('/:id', controller.getOne)
  router.patch('/:id', controller.update)
  router.delete('/:id', controller.remove)
  router.get('/:id/stats', controller.stats)

  return router
}
