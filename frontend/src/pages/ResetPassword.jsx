import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../lib/api.js'

export default function ResetPassword() {
  const { search } = useLocation()
  const token = new URLSearchParams(search).get('token') ?? ''

  const [values, setValues] = useState({ password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  const setField = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    const next = {}
    if (values.password.length < 8) next.password = 'Use at least 8 characters.'
    if (values.confirm !== values.password) next.confirm = 'Passwords do not match.'
    if (Object.keys(next).length) {
      setErrors(next)
      return
    }

    setSubmitting(true)
    setFormError('')
    try {
      await api.resetPassword(token, values.password)
      setDone(true)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const shell = (heading, subtext, children) => (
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
          <h1 className="mt-4 text-xl font-bold tracking-tight">{heading}</h1>
          <p className="mt-1 text-sm text-muted">{subtext}</p>
        </div>
        {children}
      </div>
    </div>
  )

  if (!token) {
    return shell(
      'Invalid reset link',
      'This link is missing its token, so it cannot be used.',
      <div className="space-y-4">
        <p className="rounded-md border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm font-medium text-danger">
          Request a new reset link to continue.
        </p>
        <Link to="/forgot-password" className="btn-primary h-11 w-full">
          Request a new link
        </Link>
      </div>
    )
  }

  if (done) {
    return shell(
      'Password updated!',
      'You can now sign in with your new password.',
      <div className="space-y-5">
        <div className="flex flex-col items-center gap-3 rounded-md border border-success/30 bg-success/5 px-4 py-5">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-success text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </span>
        </div>
        <Link to="/login" className="btn-primary h-11 w-full">
          Sign In
        </Link>
      </div>
    )
  }

  return shell(
    'Set new password',
    'Choose a password you have not used before.',
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {formError && (
        <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm font-medium text-danger">
          {formError}
        </p>
      )}

      <div>
        <label className="label" htmlFor="password">New password</label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          autoFocus
          value={values.password}
          onChange={setField('password')}
          placeholder="At least 8 characters"
          aria-invalid={Boolean(errors.password)}
          className={`input ${errors.password ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}`}
        />
        {errors.password && <p className="mt-1.5 text-xs font-medium text-danger">{errors.password}</p>}
      </div>

      <div>
        <label className="label" htmlFor="confirm">Confirm password</label>
        <input
          id="confirm"
          type="password"
          autoComplete="new-password"
          value={values.confirm}
          onChange={setField('confirm')}
          placeholder="Repeat your new password"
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
            Updating
          </>
        ) : (
          'Update Password'
        )}
      </button>

      <p className="text-center text-sm text-muted">
        <Link to="/forgot-password" className="font-medium text-primary hover:text-primary-hover">
          Request a new link
        </Link>
      </p>
    </form>
  )
}
