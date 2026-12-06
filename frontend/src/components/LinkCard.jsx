import { useEffect, useRef, useState } from 'react'
import { shortUrlFor } from '../lib/api.js'

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* fall through to the legacy path */ }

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

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
        checked ? 'bg-success' : 'bg-line'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all duration-200 ${
          checked ? 'left-[1.375rem]' : 'left-0.5'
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

  const displayTitle = link.title?.trim() || link.original_url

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
    <div
      className={`grid grid-cols-1 items-center gap-4 border-b border-line px-4 py-4 transition-colors last:border-0 hover:bg-primary/[0.03]
                  md:grid-cols-12 md:gap-3 md:px-5 ${link.is_active ? '' : 'opacity-70'}`}
    >
      {/* Title / destination */}
      <div className="min-w-0 md:col-span-4">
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
              className="input !w-44 !py-1.5 text-sm"
            />
            <button type="button" onClick={saveEdit} disabled={saving} className="btn-primary !px-2.5 !py-1.5 text-xs">
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="btn-secondary !px-2.5 !py-1.5 text-xs">
              Cancel
            </button>
          </div>
        ) : (
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-ink" title={displayTitle}>
            {displayTitle}
          </p>
          {!link.is_active && (
            <span className="pill shrink-0 bg-line/80 text-muted">Inactive</span>
          )}
        </div>
        )}
        {link.title && (
          <p className="mt-0.5 truncate text-xs text-muted" title={link.original_url}>
            {link.original_url}
          </p>
        )}
        <p className="mt-1 text-[11px] font-medium text-muted/80">
          Created{' '}
          {new Date(link.created_at).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </p>
      </div>

      {/* Short link + copy */}
      <div className="flex min-w-0 items-center gap-2 md:col-span-4">
        <a
          href={shortUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="pill min-w-0 max-w-full truncate bg-primary/10 font-mono text-[13px] text-primary transition-colors hover:bg-primary/20"
          title={shortUrl}
        >
          <span className="truncate">{shortUrl.replace(/^https?:\/\//, '')}</span>
        </a>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Copied' : 'Copy short link'}
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border transition-all duration-200 ${
            copied
              ? 'border-success bg-success text-white'
              : 'border-line bg-surface text-muted hover:border-primary/40 hover:text-primary'
          }`}
        >
          {copied ? (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="9" width="12" height="12" rx="2" />
              <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
            </svg>
          )}
        </button>
        {copied && <span className="text-xs font-semibold text-success md:hidden">Copied!</span>}
      </div>

      {/* Clicks */}
      <div className="md:col-span-1">
        <span className="pill bg-success/10 text-success" title={`${link.clicks} total clicks`}>
          {link.clicks}
          <span className="font-normal">{link.clicks === 1 ? 'click' : 'clicks'}</span>
        </span>
      </div>

      {/* Active toggle */}
      <div className="flex items-center justify-between gap-3 md:col-span-1 md:justify-start">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Active</span>
        <Toggle
          checked={link.is_active}
          onChange={handleToggle}
          label={`${link.is_active ? 'Deactivate' : 'Activate'} ${link.short_code}`}
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 md:col-span-2 md:justify-end">
        <button
          type="button"
          onClick={startEdit}
          aria-label={`Edit ${link.short_code}`}
          title="Edit title"
          className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-primary/40 hover:text-primary"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => onStats(link)}
          className="btn-secondary flex-1 !px-3 !py-2 text-xs md:flex-none"
        >
          Stats
        </button>
        <button
          type="button"
          onClick={() => onDelete(link)}
          disabled={busy}
          aria-label={`Delete ${link.short_code}`}
          className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-danger/40 hover:bg-danger/5 hover:text-danger"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6M10 11v6M14 11v6" />
          </svg>
        </button>
      </div>
    </div>
  )
}
