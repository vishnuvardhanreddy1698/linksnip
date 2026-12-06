import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const STRENGTH = [
  { label: '', color: 'bg-line', width: 'w-0' },
  { label: 'Weak', color: 'bg-danger', width: 'w-1/4' },
  { label: 'Fair', color: 'bg-warning', width: 'w-2/4' },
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
      navigate('/dashboard', { replace: true, state: pendingUrl ? { url: pendingUrl } : undefined })
    } catch (error) {
      if (error.errors) setErrors(error.errors)
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-60px)] items-center justify-center px-4 py-12">
      <div className="card w-full max-w-[420px] p-8 sm:p-10">
        <div className="mb-7 text-center">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-primary text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 15l6-6" />
              <path d="M11 6.5l.9-.9a3.5 3.5 0 015 5l-.9.9" />
              <path d="M13 17.5l-.9.9a3.5 3.5 0 01-5-5l.9-.9" />
            </svg>
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight">Create your account</h1>
          <p className="mt-1 text-sm text-muted">Free forever. Start shortening in seconds.</p>
        </div>

        {pendingUrl && (
          <p className="mb-5 rounded-md border border-primary/25 bg-primary-soft px-3.5 py-2.5 text-xs font-medium text-primary">
            We kept your link — it will be pre-filled after you sign up.
          </p>
        )}

        {formError && (
          <p role="alert" className="mb-5 rounded-md border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm font-medium text-danger">
            {formError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-muted hover:text-ink"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface2">
                <div className={`h-full rounded-full transition-all duration-200 ${meter.color} ${meter.width}`} />
              </div>
              <span className="w-12 text-right text-[11px] font-medium text-muted">{meter.label}</span>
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

          <button type="submit" className="btn-primary h-11 w-full" disabled={submitting}>
            {submitting ? (
              <>
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                  <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
                Creating account
              </>
            ) : (
              'Create account'
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary hover:text-primary-hover">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
