import bcrypt from 'bcryptjs'
import { signToken, revokeToken } from '../middleware/auth.js'

const SALT_ROUNDS = 12
const PUBLIC_FIELDS = 'id, name, email, created_at'

/**
 * Input validation lives in lib/schemas.js and runs as middleware, so every
 * handler below receives `req.validated` already trimmed and type-checked.
 */
export function createAuthController(db) {
  return {
    /** POST /api/auth/register */
    async register(req, res, next) {
      try {
        const { name, email, password } = req.validated

        const { data: existing } = await db.from('users').select('id').eq('email', email).maybeSingle()
        if (existing) {
          return res.status(409).json({ error: 'An account with this email already exists.' })
        }

        const password_hash = await bcrypt.hash(password, SALT_ROUNDS)

        const { data: user, error } = await db
          .from('users')
          .insert([{ name, email, password_hash }])
          .select(PUBLIC_FIELDS)
          .single()

        if (error) {
          // 23505 = unique_violation (a race between the check above and the insert)
          if (error.code === '23505') {
            return res.status(409).json({ error: 'An account with this email already exists.' })
          }
          throw error
        }

        return res.status(201).json({ token: signToken(user), user })
      } catch (err) {
        return next(err)
      }
    },

    /** POST /api/auth/login */
    async login(req, res, next) {
      try {
        const { email, password } = req.validated

        const { data: user, error } = await db
          .from('users')
          .select('id, name, email, password_hash, created_at')
          .eq('email', email)
          .maybeSingle()

        if (error) throw error

        // One message for both failure modes — no account enumeration.
        const ok = user ? await bcrypt.compare(password, user.password_hash) : false
        if (!ok) return res.status(401).json({ error: 'Invalid email or password.' })

        const { password_hash: _ignored, ...safeUser } = user
        return res.json({ token: signToken(safeUser), user: safeUser })
      } catch (err) {
        return next(err)
      }
    },

    /**
     * POST /api/auth/logout
     * Records the token id in the denylist so the same JWT cannot be reused
     * after the client drops it. The client also clears localStorage.
     */
    async logout(req, res) {
      revokeToken(req.token)
      return res.status(200).json({ message: 'Logged out.' })
    },

    /** GET /api/auth/me */
    async me(req, res, next) {
      try {
        const { data: user, error } = await db
          .from('users')
          .select(PUBLIC_FIELDS)
          .eq('id', req.userId)
          .maybeSingle()

        if (error) throw error
        if (!user) return res.status(401).json({ error: 'Account no longer exists.' })

        return res.json({ user })
      } catch (err) {
        return next(err)
      }
    },
  }
}
