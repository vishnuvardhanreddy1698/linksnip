import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import CreateLinkForm from '../components/CreateLinkForm.jsx'
import LinkCard from '../components/LinkCard.jsx'
import { useToast } from '../components/Toast.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'

// recharts is heavy and only needed once a stats panel opens, so the
// drawer (and the charting library) loads on demand.
const StatsDrawer = lazy(() => import('../components/StatsDrawer.jsx'))

function SummaryCard({ label, shortLabel, value, tone = 'text-ink' }) {
  return (
    <div className="card px-3 py-3 sm:px-4">
      <p className="text-[10px] font-semibold uppercase leading-tight tracking-wide text-muted sm:text-[11px]">
        <span className="sm:hidden">{shortLabel ?? label}</span>
        <span className="hidden sm:inline">{label}</span>
      </p>
      <p className={`mt-0.5 text-xl font-extrabold tracking-tight sm:text-2xl ${tone}`}>{value}</p>
    </div>
  )
}

function SkeletonRows() {
  return (
    <div className="card overflow-hidden">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-0">
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-2/5" />
            <div className="skeleton h-3 w-1/4" />
          </div>
          <div className="skeleton hidden h-6 w-40 rounded-full sm:block" />
          <div className="skeleton h-6 w-12 rounded-full" />
          <div className="skeleton h-6 w-11 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const { push } = useToast()
  const location = useLocation()
  const prefill = location.state?.url ?? ''

  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(Boolean(prefill))
  const [formKey, setFormKey] = useState(0)
  const [statsLink, setStatsLink] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Guards the async fetch so a response arriving after unmount cannot set
  // state on a dead component.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const payload = await api.listLinks()
      if (mounted.current) setLinks(payload.links ?? [])
    } catch (err) {
      if (mounted.current) setError(err.message)
    } finally {
      if (mounted.current && !silent) setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const totals = useMemo(
    () => ({
      links: links.length,
      clicks: links.reduce((sum, link) => sum + (link.clicks ?? 0), 0),
      active: links.filter((link) => link.is_active).length,
    }),
    [links]
  )

  const handleCreated = (link) => {
    setLinks((current) => [link, ...current])
    setFormKey((key) => key + 1)
  }

  const handleToggle = async (link) => {
    const nextActive = !link.is_active
    setLinks((current) => current.map((l) => (l.id === link.id ? { ...l, is_active: nextActive } : l)))
    try {
      const { link: updated } = await api.updateLink(link.id, { is_active: nextActive })
      setLinks((current) => current.map((l) => (l.id === updated.id ? updated : l)))
      push(nextActive ? 'Link activated' : 'Link paused — it will no longer redirect', 'success')
    } catch (err) {
      setLinks((current) => current.map((l) => (l.id === link.id ? { ...l, is_active: link.is_active } : l)))
      push(err.message, 'error')
    }
  }

  const handleUpdate = async (link, patch) => {
    try {
      const { link: updated } = await api.updateLink(link.id, patch)
      setLinks((current) => current.map((l) => (l.id === updated.id ? updated : l)))
      push('Link updated', 'success')
    } catch (err) {
      push(err.message, 'error')
      throw err
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.deleteLink(deleteTarget.id)
      setLinks((current) => current.filter((l) => l.id !== deleteTarget.id))
      if (statsLink?.id === deleteTarget.id) setStatsLink(null)
      push('Link deleted', 'success')
      setDeleteTarget(null)
    } catch (err) {
      push(err.message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* ---------- Top bar ---------- */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">My Links</h1>
          <p className="mt-1 text-sm text-muted">
            {user?.name ? `Signed in as ${user.name}` : 'Manage and track every short link you own.'}
          </p>
        </div>
        <button
          type="button"
          className="btn-primary w-full py-3 sm:w-auto"
          onClick={() => setShowForm((open) => !open)}
          aria-expanded={showForm}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          {showForm ? 'Close form' : 'Create Link'}
        </button>
      </div>

      {/* ---------- Summary ---------- */}
      <div className="mt-6 grid grid-cols-3 gap-3">
        <SummaryCard label="Links" shortLabel="Links" value={totals.links} />
        <SummaryCard label="Total clicks" shortLabel="Clicks" value={totals.clicks} tone="text-success" />
        <SummaryCard label="Active" shortLabel="Active" value={totals.active} tone="text-primary" />
      </div>

      {/* ---------- Create form ---------- */}
      {showForm && (
        <div className="mt-5 animate-slide-up">
          <CreateLinkForm key={formKey} defaultUrl={prefill} onCreated={handleCreated} />
        </div>
      )}

      {/* ---------- Error ---------- */}
      {error && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-danger">{error}</p>
          <button type="button" onClick={() => load()} className="btn-secondary !py-2 text-xs">
            Retry
          </button>
        </div>
      )}

      {/* ---------- Links ---------- */}
      <div className="mt-6">
        {loading ? (
          <SkeletonRows />
        ) : links.length === 0 ? (
          <div className="card flex flex-col items-center px-6 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 15l6-6" />
                <path d="M11 6.5l.9-.9a3.5 3.5 0 015 5l-.9.9" />
                <path d="M13 17.5l-.9.9a3.5 3.5 0 01-5-5l.9-.9" />
              </svg>
            </span>
            <h2 className="mt-4 text-lg font-bold tracking-tight">No links yet. Create your first short link.</h2>
            <p className="mt-1.5 max-w-sm text-sm text-muted">
              Paste any long URL and we will turn it into a short link you can share — with click tracking built in.
            </p>
            <button
              type="button"
              className="btn-primary mt-6 px-5 py-2.5"
              onClick={() => {
                setShowForm(true)
                setFormKey((key) => key + 1)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              Create your first link
            </button>
          </div>
        ) : (
          <div className="card overflow-hidden">
            {/* Desktop header row */}
            <div className="hidden border-b border-line bg-bg/60 px-5 py-3 md:grid md:grid-cols-12 md:gap-3">
              <span className="md:col-span-4 text-[11px] font-bold uppercase tracking-wide text-muted">Link</span>
              <span className="md:col-span-4 text-[11px] font-bold uppercase tracking-wide text-muted">Short URL</span>
              <span className="md:col-span-1 text-[11px] font-bold uppercase tracking-wide text-muted">Clicks</span>
              <span className="md:col-span-1 text-[11px] font-bold uppercase tracking-wide text-muted">Active</span>
              <span className="md:col-span-2 text-right text-[11px] font-bold uppercase tracking-wide text-muted">Actions</span>
            </div>

            {links.map((link) => (
              <LinkCard
                key={link.id}
                link={link}
                onToggle={handleToggle}
                onDelete={setDeleteTarget}
                onStats={setStatsLink}
                onUpdate={handleUpdate}
                onCopied={(message, type) => push(message, type ?? 'success')}
              />
            ))}
          </div>
        )}
      </div>

      {links.length > 0 && (
        <p className="mt-4 text-center text-xs text-muted">
          Showing {links.length} {links.length === 1 ? 'link' : 'links'} · click count updates on every visit
        </p>
      )}

      {/* ---------- Stats drawer ---------- */}
      <Suspense fallback={null}>
        <StatsDrawer link={statsLink} onClose={() => { setStatsLink(null); load({ silent: true }) }} />
      </Suspense>

      {/* ---------- Delete confirmation ---------- */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Confirm delete">
          <div className="w-full max-w-sm animate-slide-up rounded-2xl border border-line bg-surface p-6 shadow-lift">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-danger/10 text-danger">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
              </svg>
            </span>
            <h2 className="mt-4 text-lg font-bold tracking-tight">Delete this link?</h2>
            <p className="mt-1.5 text-sm text-muted">
              <span className="font-mono font-semibold text-ink">/{deleteTarget.short_code}</span> will stop working
              immediately and its click history is removed. This cannot be undone.
            </p>
            <div className="mt-6 flex gap-3">
              <button type="button" className="btn-secondary flex-1" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="btn-danger flex-1" onClick={confirmDelete} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
