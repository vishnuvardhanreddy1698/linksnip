import { Router } from 'express'
import { createHash } from 'node:crypto'
import { notFoundPage, inactivePage, serverErrorPage } from '../views/pages.js'
import { rateLimit } from '../middleware/rateLimit.js'

/**
 * Public redirect: GET /:code
 *  1. look the code up
 *  2. atomically bump links.clicks
 *  3. insert a row into clicks (referrer + user agent)
 *  4. 302 to the original URL
 * Unknown code -> 404 page. Inactive link -> 410 page.
 */
export default function createRedirectRouter(db) {
  const router = Router()

  const redirectLimiter = rateLimit({
    windowMs: 60_000,
    max: 100,
    message: 'Too many redirects from this IP. Try again in a minute.',
  })

  router.get('/:code', redirectLimiter, async (req, res) => {
    const { code } = req.params

    // Never treat our own API paths as short codes.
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

      // Tracking is awaited so the dashboard is correct the instant the
      // redirect lands, but a tracking failure must never block the user.
      const referrer = (req.get('referer') || '').slice(0, 500) || null
      const user_agent = (req.get('user-agent') || '').slice(0, 500) || null
      // Salted hash: enough to deduplicate abuse, useless as an identifier.
      const ip_hash = createHash('sha256')
        .update(`${process.env.IP_HASH_SALT || process.env.JWT_SECRET || 'linksnip'}|${req.ip}`)
        .digest('hex')

      try {
        await db.rpc('increment_link_clicks', { p_link_id: link.id })
        await db.from('clicks').insert([{ link_id: link.id, referrer, user_agent, ip_hash }])
      } catch (trackingError) {
        console.error('[redirect] click tracking failed:', trackingError?.message ?? trackingError)
      }

      // 302 (not 301) so browsers don't cache the hop and every click is counted.
      return res.redirect(302, link.original_url)
    } catch (err) {
      console.error('[redirect] lookup failed:', err?.message ?? err)
      return res.status(500).send(serverErrorPage())
    }
  })

  return router
}
