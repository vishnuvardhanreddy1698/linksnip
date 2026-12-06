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

export default function CreateLinkForm({ onCreated, onCancel, defaultUrl = '' }) {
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
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label className="label" htmlFor="original_url">
          Long URL <span className="text-danger">*</span>
        </label>
        <input
          id="original_url"
          type="text"
          inputMode="url"
          autoComplete="off"
          autoFocus
          placeholder="https://example.com/my-long-url"
          value={values.original_url}
          onChange={setField('original_url')}
          aria-invalid={Boolean(errors.original_url)}
          className={`input ${errors.original_url ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}`}
        />
        {errors.original_url && <p className="mt-1.5 text-xs font-medium text-danger">{errors.original_url}</p>}
      </div>

      <div>
        <label className="label" htmlFor="short_code">
          Custom alias <span className="font-normal text-muted">(optional)</span>
        </label>
        <div className="flex h-11 items-center rounded-md border border-line bg-surface px-3 transition-all duration-150 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
          <span className="select-none pr-0.5 font-mono text-sm text-muted">/</span>
          <input
            id="short_code"
            type="text"
            maxLength={20}
            autoComplete="off"
            placeholder="my-link"
            value={values.short_code}
            onChange={setField('short_code')}
            className="w-full bg-transparent font-mono text-sm text-ink placeholder:font-sans placeholder:text-muted/70 focus:outline-none"
          />
        </div>
        {errors.short_code ? (
          <p className="mt-1.5 text-xs font-medium text-danger">{errors.short_code}</p>
        ) : (
          <p className="mt-1.5 text-xs text-muted">
            {values.short_code.trim()
              ? `Your link will end in /${values.short_code.trim()}`
              : 'Leave blank for a random six-character code'}
          </p>
        )}
      </div>

      <div>
        <label className="label" htmlFor="title">
          Title <span className="font-normal text-muted">(optional)</span>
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

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-outline h-11" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn-primary h-11" disabled={submitting}>
          {submitting ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
              Creating
            </>
          ) : (
            'Create Link'
          )}
        </button>
      </div>
    </form>
  )
}
