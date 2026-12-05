import {
  generateCode,
  isValidHttpUrl,
  normalizeUrl,
  SHORT_CODE_RE,
  MAX_CODE_LENGTH,
  RESERVED_CODES,
} from '../lib/validation.js'

const DAY_MS = 24 * 60 * 60 * 1000
const MAX_GENERATE_ATTEMPTS = 5

function shortUrlFor(code) {
  // BASE_URL wins; otherwise Render injects RENDER_EXTERNAL_URL, so a
  // single-service deploy builds correct links with no manual config.
  const base = (
    process.env.BASE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    `http://localhost:${process.env.PORT || 5000}`
  ).replace(/\/+$/, '')
  return `${base}/${code}`
}

function present(link) {
  return { ...link, short_url: shortUrlFor(link.short_code) }
}

export function createLinksController(db) {
  return {
    /** GET /api/links */
    async list(req, res, next) {
      try {
        const { data, error } = await db
          .from('links')
          .select('*')
          .eq('user_id', req.userId)
          .order('created_at', { ascending: false })

        if (error) throw error
        return res.json({ links: (data ?? []).map(present) })
      } catch (err) {
        return next(err)
      }
    },

    /** POST /api/links */
    async create(req, res, next) {
      try {
        const rawUrl = String(req.body?.original_url ?? req.body?.url ?? '').trim()
        const title = req.body?.title == null ? null : String(req.body.title).trim()
        const customCode = req.body?.short_code == null ? '' : String(req.body.short_code).trim()

        const errors = {}
        if (!rawUrl) errors.original_url = 'A URL is required.'
        else if (!isValidHttpUrl(normalizeUrl(rawUrl))) errors.original_url = 'Enter a valid http(s) URL.'
        if (title && title.length > 120) errors.title = 'Title must be 120 characters or fewer.'
        if (customCode) {
          if (customCode.length > MAX_CODE_LENGTH) errors.short_code = `Short code must be at most ${MAX_CODE_LENGTH} characters.`
          else if (!SHORT_CODE_RE.test(customCode)) errors.short_code = 'Use letters, numbers and hyphens only.'
          else if (RESERVED_CODES.has(customCode.toLowerCase())) errors.short_code = 'That short code is reserved.'
        }
        if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed', errors })

        const original_url = normalizeUrl(rawUrl)

        let short_code = customCode
        if (short_code) {
          const { data: taken, error: takenErr } = await db
            .from('links')
            .select('id')
            .eq('short_code', short_code)
            .maybeSingle()
          if (takenErr) throw takenErr
          if (taken) return res.status(409).json({ error: 'That short code is already taken.', errors: { short_code: 'Already taken.' } })
        } else {
          for (let attempt = 0; attempt < MAX_GENERATE_ATTEMPTS; attempt += 1) {
            const candidate = generateCode()
            const { data: clash } = await db.from('links').select('id').eq('short_code', candidate).maybeSingle()
            if (!clash) {
              short_code = candidate
              break
            }
          }
          if (!short_code) {
            return res.status(503).json({ error: 'Could not allocate a unique short code. Please retry.' })
          }
        }

        const { data: link, error } = await db
          .from('links')
          .insert([{ user_id: req.userId, original_url, short_code, title: title || null }])
          .select()
          .single()

        if (error) {
          if (error.code === '23505') {
            return res.status(409).json({ error: 'That short code is already taken.' })
          }
          throw error
        }

        return res.status(201).json({ link: present(link) })
      } catch (err) {
        return next(err)
      }
    },

    /** GET /api/links/:id */
    async getOne(req, res, next) {
      try {
        const { data: link, error } = await db
          .from('links')
          .select('*')
          .eq('id', req.params.id)
          .eq('user_id', req.userId)
          .maybeSingle()

        if (error) throw error
        if (!link) return res.status(404).json({ error: 'Link not found.' })

        return res.json({ link: present(link), totalClicks: link.clicks })
      } catch (err) {
        return next(err)
      }
    },

    /** PATCH /api/links/:id  — title and/or is_active */
    async update(req, res, next) {
      try {
        const patch = {}

        if (req.body?.title !== undefined) {
          const title = req.body.title === null ? null : String(req.body.title).trim()
          if (title && title.length > 120) {
            return res.status(400).json({ error: 'Validation failed', errors: { title: 'Title must be 120 characters or fewer.' } })
          }
          patch.title = title || null
        }

        if (req.body?.is_active !== undefined) {
          if (typeof req.body.is_active !== 'boolean') {
            return res.status(400).json({ error: 'Validation failed', errors: { is_active: 'is_active must be a boolean.' } })
          }
          patch.is_active = req.body.is_active
        }

        if (!Object.keys(patch).length) {
          return res.status(400).json({ error: 'Nothing to update. Send `title` and/or `is_active`.' })
        }

        const { data: updated, error } = await db
          .from('links')
          .update(patch)
          .eq('id', req.params.id)
          .eq('user_id', req.userId)
          .select()

        if (error) throw error
        if (!updated || updated.length === 0) return res.status(404).json({ error: 'Link not found.' })

        return res.json({ link: present(updated[0]) })
      } catch (err) {
        return next(err)
      }
    },

    /** DELETE /api/links/:id */
    async remove(req, res, next) {
      try {
        const { data: deleted, error } = await db
          .from('links')
          .delete()
          .eq('id', req.params.id)
          .eq('user_id', req.userId)
          .select('id')

        if (error) throw error
        if (!deleted || deleted.length === 0) return res.status(404).json({ error: 'Link not found.' })

        return res.json({ ok: true, id: req.params.id })
      } catch (err) {
        return next(err)
      }
    },

    /** GET /api/links/:id/stats — total clicks + last 7 days grouped by day */
    async stats(req, res, next) {
      try {
        const { data: link, error } = await db
          .from('links')
          .select('*')
          .eq('id', req.params.id)
          .eq('user_id', req.userId)
          .maybeSingle()

        if (error) throw error
        if (!link) return res.status(404).json({ error: 'Link not found.' })

        // 7 buckets ending today (UTC), oldest first.
        const startOfToday = new Date()
        startOfToday.setUTCHours(0, 0, 0, 0)
        const since = new Date(startOfToday.getTime() - 6 * DAY_MS)

        const { data: rows, error: clicksErr } = await db
          .from('clicks')
          .select('clicked_at')
          .eq('link_id', link.id)
          .gte('clicked_at', since.toISOString())

        if (clicksErr) throw clicksErr

        const counts = new Map()
        for (const row of rows ?? []) {
          const key = new Date(row.clicked_at).toISOString().slice(0, 10)
          counts.set(key, (counts.get(key) ?? 0) + 1)
        }

        const days = Array.from({ length: 7 }, (_, i) => {
          const d = new Date(since.getTime() + i * DAY_MS)
          const date = d.toISOString().slice(0, 10)
          return {
            date,
            label: d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }),
            clicks: counts.get(date) ?? 0,
          }
        })

        return res.json({
          link: present(link),
          totalClicks: link.clicks,
          last7Days: days.reduce((sum, d) => sum + d.clicks, 0),
          days,
        })
      } catch (err) {
        return next(err)
      }
    },
  }
}
