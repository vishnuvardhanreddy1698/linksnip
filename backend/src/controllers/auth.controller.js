import bcrypt from 'bcryptjs'
import { isValidEmail, isValidHttpUrl } from '../lib/validation.js'
import { signToken } from '../middleware/auth.js'

const SALT_ROUNDS = 12
const PUBLIC_FIELDS = 'id, name, email, created_at'

export function createAuthController(db) {
  return {
    /** POST /api/auth/register */
    async register(req, res, next) {
      try {
        const name = String(req.body?.name ?? '').trim()
        const email = String(req.body?.email ?? '').trim().toLowerCase()
        const password = String(req.body?.password ?? '')

        const errors = {}
        if (name.length < 2 || name.length > 60) errors.name = 'Name must be 2–60 characters.'
        if (!isValidEmail(email)) errors.email = 'Enter a valid email address.'
        if (password.length < 8) errors.password = 'Password must be at least 8 characters.'
        if (password.length > 72) errors.password = 'Password must be 72 characters or fewer.'
        if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed', errors })

        const { data: existing } = await db.from('users').select('id').eq('email', email).maybeSingle()
        if (existing) return res.status(409).json({ error: 'An account with this email already exists.' })

        const password_hash = await bcrypt.hash(password, SALT_ROUNDS)

        const { data: user, error } = await db
          .from('users')
          .insert([{ name, email, password_hash }])
          .select(PUBLIC_FIELDS)
          .single()

        if (error) {
          // 23505 = unique_violation (race between the check above and the insert)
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
        const email = String(req.body?.email ?? '').trim().toLowerCase()
        const password = String(req.body?.password ?? '')

        if (!isValidEmail(email) || !password) {
          return res.status(400).json({ error: 'Email and password are required.' })
        }

        const { data: user, error } = await db
          .from('users')
          .select('id, name, email, password_hash, created_at')
          .eq('email', email)
          .maybeSingle()

        if (error) throw error

        // Same message for "no such user" and "wrong password" — no account enumeration.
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
     * Tokens are stateless, so the server has nothing to revoke: this is a
     * deliberate no-op that the client pairs with clearing localStorage.
     * It exists so the API surface matches the documented contract and so a
     * future token denylist has an obvious home.
     */
    async logout(req, res) {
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
