import { useEffect, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, shortUrlFor } from '../lib/api.js'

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
      .then((payload) => {
        if (!cancelled) setData(payload)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })

    return () => {
      cancelled = true
    }
  }, [link])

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
  const maxClicks = Math.max(1, ...chartData.map((day) => day.clicks))

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Link analytics">
      <button
        type="button"
        aria-label="Close analytics"
        onClick={onClose}
        className="absolute inset-0 animate-fade-in cursor-default bg-black/45"
      />

      <aside
        ref={panelRef}
        tabIndex={-1}
        className="relative flex h-full w-full max-w-[400px] animate-drawer-in flex-col overflow-y-auto border-l border-line bg-surface shadow-lg"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-4">
          <h2 className="text-base font-semibold tracking-tight">Link Analytics</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-btn">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div className="flex-1 px-5 py-5">
          <a
            href={shortUrlFor(link)}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-block max-w-full truncate rounded-full bg-surface2 px-3 py-1.5 font-mono text-xs text-muted hover:text-ink"
          >
            {shortUrlFor(link).replace(/^https?:\/\//, '')}
          </a>

          {error && (
            <p className="mt-4 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5 text-sm font-medium text-danger">
              {error}
            </p>
          )}

          {!data && !error && (
            <div className="mt-5 space-y-4">
              <div className="skeleton h-24 w-full" />
              <div className="skeleton h-48 w-full" />
              <div className="skeleton h-14 w-full" />
            </div>
          )}

          {data && (
            <>
              <div className="mt-5 text-center">
                <p data-total-clicks className="text-5xl font-bold leading-none tracking-tight text-ink">
                  {data.totalClicks}
                </p>
                <p className="mt-2 text-xs font-medium uppercase tracking-wide text-muted">Total clicks</p>
                <p className="mt-1 text-xs text-muted">{data.last7Days} in the last 7 days</p>
              </div>

              <div className="mt-7">
                <h3 className="mb-3 text-sm font-semibold">Last 7 days</h3>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-border))" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: 'rgb(var(--color-text-muted))' }}
                        axisLine={{ stroke: 'rgb(var(--color-border))' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        domain={[0, maxClicks]}
                        tick={{ fontSize: 11, fill: 'rgb(var(--color-text-muted))' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(108,71,255,.08)' }}
                        contentStyle={{
                          background: 'rgb(var(--color-surface))',
                          border: '1px solid rgb(var(--color-border))',
                          borderRadius: 10,
                          fontSize: 12,
                          color: 'rgb(var(--color-text))',
                          boxShadow: 'var(--shadow-md)',
                        }}
                        formatter={(value) => [`${value} click${value === 1 ? '' : 's'}`, 'Clicks']}
                      />
                      <Bar dataKey="clicks" radius={[4, 4, 0, 0]} maxBarSize={38} animationDuration={600}>
                        {chartData.map((entry) => (
                          <Cell key={entry.date} fill="#6C47FF" fillOpacity={entry.clicks ? 1 : 0.25} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <dl className="mt-7 space-y-3 border-t border-line pt-5">
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">Original URL</dt>
                  <dd className="mt-1 break-all text-sm text-ink">{data.link.original_url}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">Created</dt>
                    <dd className="mt-0.5 text-sm text-ink">
                      {new Date(data.link.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">Status</dt>
                    <dd className="mt-0.5">
                      <span className={`pill ${data.link.is_active ? 'bg-success/10 text-success' : 'bg-surface2 text-muted'}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${data.link.is_active ? 'bg-success' : 'bg-muted'}`} />
                        {data.link.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </dd>
                  </div>
                </div>
              </dl>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
