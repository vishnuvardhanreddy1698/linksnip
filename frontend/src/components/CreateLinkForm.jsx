import { useState } from 'react'
import { api, shortUrlFor } from '../lib/api.js'
import { useToast } from './Toast.jsx'

const EMPTY = { original_url: '', title: '', short_code: '' }

function validate(values) {
  const errors = {}
  const url = values.original_url.trim()
  if (!url) {
    errors.original_url = 'Paste the URL you want to shorten.'
  } else {
    try {
      const parsed = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`)
      const host = parsed.hostname
      const looksReal = host.includes('.') || host === 'localhost'
      if (!['http:', 'https:'].includes(parsed.protocol) || !looksReal) {
        errors.original_url = 'That does not look like a real URL.'
      }
    } catch {
      errors.original_url = 'That does not look like a real URL.'
    }
  }

  const code = values.short_code.trim()
  if (code) {
    if (code.length > 20) errors.short_code = 'Max 20 characters.'
    else if (!/^[A-Za-z0-9-]+$/.test(code)) errors.short_code = 'Letters, numbers and hyphens only.'
  }
  return errors
}

export default function CreateLinkForm({ onCreated, defaultUrl = '' }) {
  const [values, setValues] = useState({ ...EMPTY, original_url: defaultUrl })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const { push } = useToast()

  const setField = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validate(values)
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    try {
      const { link } = await api.createLink({
        original_url: values.original_url.trim(),
        title: values.title.trim() || null,
        short_code: values.short_code.trim() || null,
      })
      onCreated?.(link)
      push(`Short link ready: ${shortUrlFor(link).replace(/^https?:\/\//, '')}`, 'success')
      setValues(EMPTY)
      setErrors({})
    } catch (error) {
      if (error.errors) setErrors(error.errors)
      push(error.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card p-4 sm:p-5" noValidate>
      <div className="grid gap-4 md:grid-cols-12">
        <div className="md:col-span-6">
          <label className="label" htmlFor="original_url">
            Long URL <span className="text-danger">*</span>
          </label>
          <input
            id="original_url"
            type="text"
            inputMode="url"
            autoComplete="off"
            placeholder="https://example.com/a/very/long/link"
            value={values.original_url}
            onChange={setField('original_url')}
            aria-invalid={Boolean(errors.original_url)}
            className={`input ${errors.original_url ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}`}
          />
          {errors.original_url && <p className="mt-1.5 text-xs font-medium text-danger">{errors.original_url}</p>}
        </div>

        <div className="md:col-span-3">
          <label className="label" htmlFor="title">
            Title <span className="font-normal normal-case text-muted/70">(optional)</span>
          </label>
          <input
            id="title"
            type="text"
            maxLength={120}
            placeholder="Launch page"
            value={values.title}
            onChange={setField('title')}
            className={`input ${errors.title ? 'border-danger' : ''}`}
          />
          {errors.title && <p className="mt-1.5 text-xs font-medium text-danger">{errors.title}</p>}
        </div>

        <div className="md:col-span-3">
          <label className="label" htmlFor="short_code">
            Custom code <span className="font-normal normal-case text-muted/70">(optional)</span>
          </label>
          <div className="flex items-center rounded-xl border border-line bg-surface px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
            <span className="select-none pr-1 font-mono text-xs text-muted">/</span>
            <input
              id="short_code"
              type="text"
              maxLength={20}
              autoComplete="off"
              placeholder="launch"
              value={values.short_code}
              onChange={setField('short_code')}
              className="w-full bg-transparent py-2.5 font-mono text-sm text-ink placeholder:font-sans placeholder:text-muted/70 focus:outline-none"
            />
          </div>
          {errors.short_code ? (
            <p className="mt-1.5 text-xs font-medium text-danger">{errors.short_code}</p>
          ) : (
            <p className="mt-1.5 text-xs text-muted">Blank = 6-char code</p>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">
          Every visit to the short link is logged with its referrer and device.
        </p>
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
          {submitting ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
              Shortening…
            </>
          ) : (
            <>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 15l6-6" />
                <path d="M11 6.5l.9-.9a3.5 3.5 0 015 5l-.9.9" />
                <path d="M13 17.5l-.9.9a3.5 3.5 0 01-5-5l.9-.9" />
              </svg>
              Shorten
            </>
          )}
        </button>
      </div>
    </form>
  )
}
