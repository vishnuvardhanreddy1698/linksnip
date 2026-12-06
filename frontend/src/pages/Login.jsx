import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function Login() {
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const setField = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError('')
  }

  const validate = () => {
    const next = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())) next.email = 'Enter a valid email address.'
    if (!values.password) next.password = 'Password is required.'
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
      await login(values.email.trim(), values.password)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-60px)] items-center justify-center px-4 py-12">
      <div className="card w-full max-w-[420px] p-8 sm:p-10">
        <div className="mb-8 text-center">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-primary text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 15l6-6" />
              <path d="M11 6.5l.9-.9a3.5 3.5 0 015 5l-.9.9" />
              <path d="M13 17.5l-.9.9a3.5 3.5 0 01-5-5l.9-.9" />
            </svg>
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight">Welcome back</h1>
          <p className="mt-1 text-sm text-muted">Sign in to manage your links.</p>
        </div>

        {formError && (
          <p role="alert" className="mb-5 rounded-md border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm font-medium text-danger">
            {formError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
                autoComplete="current-password"
                value={values.password}
                onChange={setField('password')}
                placeholder="Enter your password"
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
            {errors.password && <p className="mt-1.5 text-xs font-medium text-danger">{errors.password}</p>}
          </div>

          <button type="submit" className="btn-primary h-11 w-full" disabled={submitting}>
            {submitting ? (
              <>
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                  <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
                Signing in
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <p className="mt-4 text-center">
          <Link to="/forgot-password" className="text-sm text-muted underline-offset-2 hover:text-ink hover:underline">
            Forgot your password?
          </Link>
        </p>

        <p className="mt-4 text-center text-sm text-muted">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-medium text-primary hover:text-primary-hover">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  )
}
