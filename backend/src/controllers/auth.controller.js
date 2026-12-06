import bcrypt from 'bcryptjs'
import { createHash, randomBytes } from 'node:crypto'
import { signToken, revokeToken } from '../middleware/auth.js'

const SALT_ROUNDS = 12
const PUBLIC_FIELDS = 'id, name, email, created_at'
const RESET_TTL_MS = 60 * 60 * 1000
const GENERIC_RESET_MESSAGE = 'If that email is registered, a reset link has been sent.'

const clientUrl = () =>
  (process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').replace(/\/+$/, '')

const hashToken = (token) => createHash('sha256').update(token).digest('hex')

export function createAuthController(db) {
  return {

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

    async login(req, res, next) {
      try {
        const { email, password } = req.validated

        const { data: user, error } = await db
          .from('users')
          .select('id, name, email, password_hash, created_at')
          .eq('email', email)
          .maybeSingle()

        if (error) throw error

        const ok = user ? await bcrypt.compare(password, user.password_hash) : false
        if (!ok) return res.status(401).json({ error: 'Invalid email or password.' })

        const { password_hash: _ignored, ...safeUser } = user
        return res.json({ token: signToken(safeUser), user: safeUser })
      } catch (err) {
        return next(err)
      }
    },

    async logout(req, res) {
      revokeToken(req.token)
      return res.status(200).json({ message: 'Logged out.' })
    },

    async forgotPassword(req, res, next) {
      try {
        const { email } = req.validated

        const { data: user } = await db
          .from('users')
          .select('id, email')
          .eq('email', email)
          .maybeSingle()

        if (user) {
          const token = randomBytes(32).toString('hex')
          const expires_at = new Date(Date.now() + RESET_TTL_MS).toISOString()

          await db.from('password_resets').insert([
            { user_id: user.id, token_hash: hashToken(token), expires_at },
          ])

          const resetUrl = `${clientUrl()}/reset-password?token=${token}`

          if (typeof db.auth?.resetPasswordForEmail === 'function') {
            try {
              await db.auth.resetPasswordForEmail(email, {
                redirectTo: `${clientUrl()}/reset-password`,
              })
            } catch (mailError) {
              console.error('[linksnip] reset email could not be sent:', mailError?.message ?? mailError)
            }
          }

          if (process.env.NODE_ENV !== 'production') {
            return res.status(200).json({ message: GENERIC_RESET_MESSAGE, dev_reset_url: resetUrl })
          }
        }

        return res.status(200).json({ message: GENERIC_RESET_MESSAGE })
      } catch (err) {
        return next(err)
      }
    },

    async resetPassword(req, res, next) {
      try {
        const { token, password } = req.validated

        const { data: reset, error: lookupError } = await db
          .from('password_resets')
          .select('*')
          .eq('token_hash', hashToken(token))
          .maybeSingle()

        if (lookupError) throw lookupError

        const expired = reset ? new Date(reset.expires_at).getTime() < Date.now() : true
        if (!reset || reset.used_at || expired) {
          return res.status(400).json({ error: 'Reset link is invalid or has expired.' })
        }

        const password_hash = await bcrypt.hash(password, SALT_ROUNDS)
        const { error: updateError } = await db
          .from('users')
          .update({ password_hash })
          .eq('id', reset.user_id)
          .select('id')

        if (updateError) throw updateError

        await db
          .from('password_resets')
          .update({ used_at: new Date().toISOString() })
          .eq('id', reset.id)

        return res.status(200).json({ message: 'Password updated successfully.' })
      } catch (err) {
        return next(err)
      }
    },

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
