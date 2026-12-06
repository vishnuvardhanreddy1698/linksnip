import { useEffect, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, shortUrlFor } from '../lib/api.js'

function Stat({ label, value, mono = false }) {
  return (
    <div className="rounded-xl border border-line bg-bg/60 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-1 break-words text-sm font-semibold text-ink ${mono ? 'font-mono text-[13px]' : ''}`}>{value}</p>
    </div>
  )
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

export default function StatsDrawer({ link, onClose }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const panelRef = useRef(null)

  useEffect(() => {
    if (!link) return undefined
    let cancelled = false
    setData(null)
    setError('')

    api
      .stats(link.id)
      .then((payload) => { if (!cancelled) setData(payload) })
      .catch((err) => { if (!cancelled) setError(err.message) })

    return () => { cancelled = true }
  }, [link])

  // Escape closes, Tab stays inside the panel, and focus returns to whatever
  // opened the drawer once it is gone.
  useEffect(() => {
    if (!link) return undefined
    const opener = document.activeElement
    const panel = panelRef.current
    panel?.focus()

    const onKey = (event) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const items = panel.querySelectorAll(FOCUSABLE)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      opener?.focus?.()
    }
  }, [link, onClose])

  if (!link) return null

  const chartData = data?.days ?? []
  const maxClicks = Math.max(1, ...chartData.map((d) => d.clicks))

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Link statistics">
      <button
        type="button"
        aria-label="Close statistics"
        onClick={onClose}
        className="absolute inset-0 animate-fade-in cursor-default bg-black/40 backdrop-blur-[2px]"
      />

      <aside
        ref={panelRef}
        tabIndex={-1}
        className="relative flex h-full w-full max-w-md animate-slide-up flex-col overflow-y-auto border-l border-line bg-surface shadow-drawer sm:animate-none">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-surface/95 px-5 py-4 backdrop-blur">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Link stats</p>
            <h2 className="mt-0.5 truncate text-lg font-bold tracking-tight text-ink">
              {link.title?.trim() || link.short_code}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition-colors hover:bg-bg hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div className="flex-1 px-5 py-5">
          {error && (
            <p className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2.5 text-sm font-medium text-danger">
              {error}
            </p>
          )}

          {!data && !error && (
            <div className="space-y-4">
              <div className="skeleton h-28 w-full" />
              <div className="skeleton h-52 w-full" />
              <div className="skeleton h-16 w-full" />
            </div>
          )}

          {data && (
            <>
              <div className="rounded-2xl border border-line bg-gradient-to-br from-primary/10 to-primary/5 p-5 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Total clicks</p>
                <p className="mt-1 text-5xl font-extrabold tracking-tight text-ink">{data.totalClicks}</p>
                <p className="mt-1 text-xs font-medium text-muted">
                  {data.last7Days} in the last 7 days
                </p>
              </div>

              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">Clicks per day</h3>
                  <span className="pill bg-primary/10 text-primary">Last 7 days</span>
                </div>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }}
                        axisLine={{ stroke: 'rgb(var(--border))' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        domain={[0, maxClicks]}
                        tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(99,102,241,.08)' }}
                        contentStyle={{
                          background: 'rgb(var(--surface))',
                          border: '1px solid rgb(var(--border))',
                          borderRadius: 12,
                          fontSize: 12,
                          color: 'rgb(var(--text))',
                          boxShadow: '0 10px 30px -12px rgba(16,24,40,.25)',
                        }}
                        formatter={(value) => [`${value} click${value === 1 ? '' : 's'}`, 'Clicks']}
                      />
                      <Bar dataKey="clicks" radius={[6, 6, 0, 0]} maxBarSize={44}>
                        {chartData.map((entry) => (
                          <Cell key={entry.date} fill="#6366F1" fillOpacity={entry.clicks ? 1 : 0.28} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Original URL</p>
                  <a
                    href={data.link.original_url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="block break-all rounded-xl border border-line bg-bg/60 p-3 text-sm text-primary underline-offset-2 hover:underline"
                  >
                    {data.link.original_url}
                  </a>
                </div>

                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Short URL</p>
                  <a
                    href={shortUrlFor(data.link)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="block break-all rounded-xl border border-line bg-bg/60 p-3 font-mono text-[13px] text-ink hover:border-primary/40"
                  >
                    {shortUrlFor(data.link)}
                  </a>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Stat
                    label="Created"
                    value={new Date(data.link.created_at).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  />
                  <div className="rounded-xl border border-line bg-bg/60 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Status</p>
                    <span
                      className={`pill mt-1 ${
                        data.link.is_active ? 'bg-success/10 text-success' : 'bg-line text-muted'
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${data.link.is_active ? 'bg-success' : 'bg-muted'}`} />
                      {data.link.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
