import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import CreateLinkForm from '../components/CreateLinkForm.jsx'
import LinkCard from '../components/LinkCard.jsx'
import { useToast } from '../components/Toast.jsx'
import { api } from '../lib/api.js'

const StatsDrawer = lazy(() => import('../components/StatsDrawer.jsx'))

function SkeletonList() {
  return (
    <div className="mt-6 space-y-3">
      {[0, 1, 2].map((row) => (
        <div key={row} className="card flex items-center gap-4 p-4">
          <div className="skeleton h-10 w-10 rounded-md" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-1/3" />
            <div className="skeleton h-3 w-1/2" />
          </div>
          <div className="skeleton h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const { push } = useToast()
  const location = useLocation()
  const prefill = location.state?.url ?? ''

  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(Boolean(prefill))
  const [statsLink, setStatsLink] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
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

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!modalOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setModalOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [modalOpen])

  const totals = useMemo(
    () => ({
      links: links.length,
      clicks: links.reduce((sum, link) => sum + (link.clicks ?? 0), 0),
    }),
    [links]
  )

  const handleCreated = (link) => {
    setLinks((current) => [link, ...current])
    setModalOpen(false)
  }

  const handleToggle = async (link) => {
    const nextActive = !link.is_active
    setLinks((current) => current.map((item) => (item.id === link.id ? { ...item, is_active: nextActive } : item)))
    try {
      const { link: updated } = await api.updateLink(link.id, { is_active: nextActive })
      setLinks((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      push(nextActive ? 'Link activated' : 'Link paused — it will no longer redirect', 'success')
    } catch (err) {
      setLinks((current) => current.map((item) => (item.id === link.id ? { ...item, is_active: link.is_active } : item)))
      push(err.message, 'error')
    }
  }

  const handleUpdate = async (link, patch) => {
    try {
      const { link: updated } = await api.updateLink(link.id, patch)
      setLinks((current) => current.map((item) => (item.id === updated.id ? updated : item)))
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
      setLinks((current) => current.filter((item) => item.id !== deleteTarget.id))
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
    <div className="mx-auto w-full max-w-[900px] px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">My Links</h1>
          <p className="mt-1 text-sm text-muted">
            {totals.links} {totals.links === 1 ? 'link' : 'links'} · {totals.clicks}{' '}
            {totals.clicks === 1 ? 'click' : 'clicks'}
          </p>
        </div>
        <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setModalOpen(true)}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Create Link
        </button>
      </div>

      {error && (
        <div className="mt-5 flex flex-col gap-3 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-danger">{error}</p>
          <button type="button" onClick={() => load()} className="btn-outline h-9 px-3 text-xs">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <SkeletonList />
      ) : links.length === 0 ? (
        <div className="card mt-6 flex flex-col items-center px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary-soft text-primary">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.5 1.5" />
              <path d="M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7L12 19" />
            </svg>
          </span>
          <h2 className="mt-4 text-base font-semibold">No links yet</h2>
          <p className="mt-1 max-w-xs text-sm text-muted">Create your first short link to get started.</p>
          <button type="button" className="btn-primary mt-6" onClick={() => setModalOpen(true)}>
            Create Link
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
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

      <Suspense fallback={null}>
        <StatsDrawer
          link={statsLink}
          onClose={() => {
            setStatsLink(null)
            load({ silent: true })
          }}
        />
      </Suspense>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/45 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Create a short link"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-[480px] animate-slide-up rounded-lg border border-line bg-surface p-6 shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">New Short Link</h2>
                <p className="mt-1 text-sm text-muted">Paste a long URL and we will shorten it.</p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close" className="icon-btn">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <CreateLinkForm
              defaultUrl={prefill}
              onCreated={handleCreated}
              onCancel={() => setModalOpen(false)}
            />
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete"
        >
          <div className="w-full max-w-sm animate-slide-up rounded-lg border border-line bg-surface p-6 shadow-lg">
            <h2 className="text-lg font-semibold tracking-tight">Delete this link?</h2>
            <p className="mt-1.5 text-sm text-muted">
              <span className="font-mono font-medium text-ink">/{deleteTarget.short_code}</span> will stop working
              immediately and its click history is removed. This cannot be undone.
            </p>
            <div className="mt-6 flex gap-2">
              <button type="button" className="btn-outline h-11 flex-1" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="btn-danger h-11 flex-1" onClick={confirmDelete} disabled={deleting}>
                {deleting ? 'Deleting' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
