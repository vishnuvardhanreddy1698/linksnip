import { Router } from 'express'
import { createHash } from 'node:crypto'
import { notFoundPage, inactivePage, serverErrorPage } from '../views/pages.js'
import { rateLimit } from '../middleware/rateLimit.js'

export default function createRedirectRouter(db) {
  const router = Router()

  const redirectLimiter = rateLimit({
    windowMs: 60_000,
    max: 100,
    message: 'Too many redirects from this IP. Try again in a minute.',
  })

  router.get('/:code', redirectLimiter, async (req, res) => {
    const { code } = req.params

    if (code.toLowerCase() === 'api' || code === 'favicon.ico' || code === 'robots.txt') {
      return res.status(404).send(notFoundPage())
    }

    try {
      const { data: link, error } = await db
        .from('links')
        .select('*')
        .eq('short_code', code)
        .maybeSingle()

      if (error) throw error
      if (!link) return res.status(404).send(notFoundPage())
      if (!link.is_active) return res.status(410).send(inactivePage())

      const referrer = (req.get('referer') || '').slice(0, 500) || null
      const user_agent = (req.get('user-agent') || '').slice(0, 500) || null

      const ip_hash = createHash('sha256')
        .update(`${process.env.IP_HASH_SALT || process.env.JWT_SECRET || 'linksnip'}|${req.ip}`)
        .digest('hex')

      try {
        await db.rpc('increment_link_clicks', { p_link_id: link.id })
        await db.from('clicks').insert([{ link_id: link.id, referrer, user_agent, ip_hash }])
      } catch (trackingError) {
        console.error('[redirect] click tracking failed:', trackingError?.message ?? trackingError)
      }

      return res.redirect(302, link.original_url)
    } catch (err) {
      console.error('[redirect] lookup failed:', err?.message ?? err)
      return res.status(500).send(serverErrorPage())
    }
  })

  return router
}
