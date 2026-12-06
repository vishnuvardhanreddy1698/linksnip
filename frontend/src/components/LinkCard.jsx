import { useEffect, useRef, useState } from 'react'
import { shortUrlFor } from '../lib/api.js'

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {

  }

  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150 ${
        checked ? 'bg-success' : 'bg-line'
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all duration-150 ${
          checked ? 'left-[1.125rem]' : 'left-0.5'
        }`}
      />
    </button>
  )
}

export default function LinkCard({ link, onToggle, onDelete, onStats, onUpdate, onCopied }) {
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(link.title ?? '')
  const [saving, setSaving] = useState(false)
  const timer = useRef(null)
  const shortUrl = shortUrlFor(link)
  const prettyUrl = shortUrl.replace(/^https?:\/\//, '')

  useEffect(() => () => clearTimeout(timer.current), [])

  const handleCopy = async () => {
    const ok = await copyToClipboard(shortUrl)
    if (!ok) {
      onCopied?.('Copy failed — select the link and copy manually.', 'error')
      return
    }
    setCopied(true)
    onCopied?.('Short link copied to clipboard')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2000)
  }

  const handleToggle = async () => {
    setBusy(true)
    try {
      await onToggle(link)
    } finally {
      setBusy(false)
    }
  }

  const startEdit = () => {
    setDraft(link.title ?? '')
    setEditing(true)
  }

  const saveEdit = async () => {
    setSaving(true)
    try {
      await onUpdate(link, { title: draft.trim() || null })
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <article
      className={`card p-4 transition-all duration-150 hover:-translate-y-px hover:shadow-md sm:flex sm:items-center sm:gap-4 ${
        link.is_active ? '' : 'opacity-50'
      }`}
    >
      <div className="flex min-w-0 items-start gap-3 sm:flex-1 sm:items-center">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.5 1.5" />
          <path d="M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7L12 19" />
        </svg>
      </span>

      <div className="min-w-0 flex-1">
        {editing ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              autoFocus
              value={draft}
              maxLength={120}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') saveEdit()
                if (event.key === 'Escape') setEditing(false)
              }}
              aria-label="Link title"
              placeholder="Give this link a title"
              className="input h-9 !w-48 text-sm"
            />
            <button type="button" onClick={saveEdit} disabled={saving} className="btn-primary h-9 px-3 text-xs">
              {saving ? 'Saving' : 'Save'}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="btn-outline h-9 px-3 text-xs">
              Cancel
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <a
                href={shortUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="truncate text-[15px] font-semibold text-ink hover:text-primary"
                title={shortUrl}
              >
                {prettyUrl}
              </a>
              {!link.is_active && (
                <span className="pill shrink-0 bg-surface2 text-muted">Inactive</span>
              )}
            </div>
            <p className="mt-0.5 truncate text-sm text-muted" title={link.original_url}>
              {link.title?.trim() || link.original_url}
            </p>
            <p className="mt-1 text-[11px] text-muted/80">
              Created{' '}
              {new Date(link.created_at).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </>
        )}
      </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 sm:mt-0 sm:shrink-0 sm:justify-end">
        <span className="pill bg-success/10 font-semibold text-success-ink" title={`${link.clicks} total clicks`}>
          {link.clicks} {link.clicks === 1 ? 'click' : 'clicks'}
        </span>

        <Switch
          checked={link.is_active}
          onChange={handleToggle}
          label={`${link.is_active ? 'Deactivate' : 'Activate'} ${link.short_code}`}
        />

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? 'Copied' : 'Copy short link'}
            title={copied ? 'Copied!' : 'Copy'}
            className={`icon-btn ${copied ? 'text-success hover:text-success' : ''}`}
          >
            {copied ? (
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="12" height="12" rx="2" />
                <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
              </svg>
            )}
          </button>

          <button type="button" onClick={() => onStats(link)} aria-label={`Stats ${link.short_code}`} title="Stats" className="icon-btn">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
            </svg>
          </button>

          <button type="button" onClick={startEdit} aria-label={`Edit ${link.short_code}`} title="Edit title" className="icon-btn">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onDelete(link)}
            disabled={busy}
            aria-label={`Delete ${link.short_code}`}
            title="Delete"
            className="icon-btn hover:bg-danger/10 hover:text-danger"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6M10 11v6M14 11v6" />
            </svg>
          </button>
        </div>
      </div>
    </article>
  )
}
