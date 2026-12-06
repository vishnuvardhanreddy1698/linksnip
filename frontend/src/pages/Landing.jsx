import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const FEATURES = [
  {
    icon: 'M13 2L4.5 13.5H11l-1 8.5L19.5 10H13l0-8z',
    title: 'Instant',
    body: 'Paste a URL, get a six-character link before your hand leaves the mouse.',
  },
  {
    icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    title: 'Analytics',
    body: 'Every click logged with a seven-day chart, so you know what actually gets opened.',
  },
  {
    icon: 'M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4zM9 12l2 2 4-4',
    title: 'Secure',
    body: 'Bcrypt passwords, scoped JWT sessions and row-level security on every query.',
  },
]

export default function Landing() {
  const [url, setUrl] = useState('')
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()

  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  const handleShorten = (event) => {
    event.preventDefault()
    navigate('/register', { state: { url: url.trim() } })
  }

  return (
    <div className="flex min-h-[calc(100vh-60px)] flex-col">
      <section className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16 sm:px-6">
        <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative mx-auto w-full max-w-3xl text-center">
          <span className="pill mx-auto mb-6 w-fit border border-line bg-surface text-muted shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Free · No credit card
          </span>

          <h1 className="text-[42px] font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            Shorten. Share. Track.
          </h1>
          <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-muted sm:text-lg">
            Create short links in seconds. See who clicks.
          </p>

          <form onSubmit={handleShorten} className="mx-auto mt-9 max-w-xl">
            <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-2 shadow-md sm:flex-row sm:items-center">
              <input
                type="text"
                inputMode="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com/my-long-url"
                aria-label="Long URL to shorten"
                className="h-11 w-full flex-1 rounded-md bg-transparent px-3 text-sm text-ink placeholder:text-muted/70 focus:outline-none"
              />
              <button type="submit" className="btn-primary h-11 shrink-0 px-6">
                Shorten
              </button>
            </div>
          </form>

          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/register" className="btn-primary btn-lg w-full sm:w-auto">
              Get Started Free
            </Link>
            <Link to="/login" className="btn-ghost btn-lg w-full border border-line sm:w-auto">
              Sign In
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1100px] px-4 pb-16 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="card p-6 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
            >
              <span className="grid h-10 w-10 place-items-center rounded-md bg-primary-soft text-primary">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={feature.icon} />
                </svg>
              </span>
              <h2 className="mt-4 text-base font-semibold tracking-tight">{feature.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-line py-6">
        <p className="text-center text-xs text-muted">© {new Date().getFullYear()} LinkSnip</p>
      </footer>
    </div>
  )
}
