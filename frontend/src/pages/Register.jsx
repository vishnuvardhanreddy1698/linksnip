import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const STRENGTH = [
  { label: 'Too short', color: 'bg-line', width: 'w-0' },
  { label: 'Weak', color: 'bg-danger', width: 'w-1/4' },
  { label: 'Fair', color: 'bg-amber-500', width: 'w-2/4' },
  { label: 'Good', color: 'bg-primary', width: 'w-3/4' },
  { label: 'Strong', color: 'bg-success', width: 'w-full' },
]

function scorePassword(password) {
  if (!password) return 0
  if (password.length < 8) return 1
  let score = 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) score += 1
  return Math.min(score, 4)
}

export default function Register() {
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const pendingUrl = location.state?.url ?? ''

  const strength = scorePassword(values.password)
  const meter = STRENGTH[strength]

  const setField = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError('')
  }

  const validate = () => {
    const next = {}
    if (values.name.trim().length < 2) next.name = 'Name must be at least 2 characters.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())) next.email = 'Enter a valid email address.'
    if (values.password.length < 8) next.password = 'Use at least 8 characters.'
    if (values.confirm !== values.password) next.confirm = 'Passwords do not match.'
    return next
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validate()
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    setFormError('')
    try {
      await register({ name: values.name.trim(), email: values.email.trim(), password: values.password })
      // Auto-login already happened inside register(); go straight to the dashboard.
      navigate('/dashboard', { replace: true, state: pendingUrl ? { url: pendingUrl } : undefined })
    } catch (error) {
      if (error.errors) setErrors(error.errors)
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-12 sm:py-20">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">Create your account</h1>
        <p className="mt-1.5 text-sm text-muted">Free forever. Start shortening in seconds.</p>

        {pendingUrl && (
          <p className="mt-5 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs font-medium text-primary">
            We kept your link — it will be pre-filled after you sign up.
          </p>
        )}

        {formError && (
          <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm font-medium text-danger">
            {formError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="name">Full name</label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              value={values.name}
              onChange={setField('name')}
              placeholder="Vishnu Vardhan"
              aria-invalid={Boolean(errors.name)}
              className={`input ${errors.name ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}`}
            />
            {errors.name && <p className="mt-1.5 text-xs font-medium text-danger">{errors.name}</p>}
          </div>

          <div>
            <label className="label" htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={setField('email')}
              placeholder="you@example.com"
              aria-invalid={Boolean(errors.email)}
              className={`input ${errors.email ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}`}
            />
            {errors.email && <p className="mt-1.5 text-xs font-medium text-danger">{errors.email}</p>}
          </div>

          <div>
            <label className="label" htmlFor="password">Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={values.password}
                onChange={setField('password')}
                placeholder="At least 8 characters"
                aria-invalid={Boolean(errors.password)}
                className={`input pr-16 ${errors.password ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:text-ink"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                <div className={`h-full rounded-full transition-all duration-300 ${meter.color} ${meter.width}`} />
              </div>
              <span className="w-20 text-right text-[11px] font-semibold text-muted">
                {values.password ? meter.label : ''}
              </span>
            </div>
            {errors.password && <p className="mt-1.5 text-xs font-medium text-danger">{errors.password}</p>}
          </div>

          <div>
            <label className="label" htmlFor="confirm">Confirm password</label>
            <input
              id="confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={values.confirm}
              onChange={setField('confirm')}
              placeholder="Repeat your password"
              aria-invalid={Boolean(errors.confirm)}
              className={`input ${errors.confirm ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}`}
            />
            {errors.confirm && <p className="mt-1.5 text-xs font-medium text-danger">{errors.confirm}</p>}
          </div>

          <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary hover:text-primary-hover">
            Log in
          </Link>
        </p>
      </div>
    </div>
  )
}
