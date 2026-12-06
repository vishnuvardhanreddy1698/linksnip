import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const send = async (event) => {
    event?.preventDefault()
    const value = email.trim()
    if (!EMAIL_RE.test(value)) {
      setError('Enter a valid email address.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await api.forgotPassword(value)
      setSent(true)
    } catch (err) {
      setError(err.message)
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
          <h1 className="mt-4 text-xl font-bold tracking-tight">
            {sent ? 'Check your email' : 'Forgot your password?'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {sent
              ? `We sent a reset link to ${email.trim()}`
              : "Enter your email and we'll send you a reset link."}
          </p>
        </div>

        {sent ? (
          <div className="space-y-5">
            <div className="flex flex-col items-center gap-3 rounded-md border border-success/30 bg-success/5 px-4 py-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-success text-white">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </span>
              <p className="text-center text-xs text-muted">
                The link expires in one hour. Check your spam folder if it does not arrive.
              </p>
            </div>

            <button
              type="button"
              onClick={() => send()}
              disabled={submitting}
              className="btn-outline h-11 w-full"
            >
              {submitting ? 'Sending' : 'Resend email'}
            </button>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-4" noValidate>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setError('')
                }}
                placeholder="you@example.com"
                aria-invalid={Boolean(error)}
                className={`input ${error ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}`}
              />
              {error && <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
            </div>

            <button type="submit" className="btn-primary h-11 w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                    <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  Sending
                </>
              ) : (
                'Send Reset Link'
              )}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-muted">
          <Link to="/login" className="font-medium text-primary hover:text-primary-hover">
            ← Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  )
}
