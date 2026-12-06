import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const FEATURES = [
  {
    title: 'Shorten',
    body: 'Turn any long, messy URL into a clean 6-character link in one click — or pick your own custom code.',
    icon: (
      <path d="M9 15l6-6M11 6.5l.9-.9a3.5 3.5 0 015 5l-.9.9M13 17.5l-.9.9a3.5 3.5 0 01-5-5l.9-.9" />
    ),
  },
  {
    title: 'Track',
    body: 'Every redirect is logged. See total clicks and a day-by-day bar chart for the last 7 days.',
    icon: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  },
  {
    title: 'Manage',
    body: 'Rename, pause or delete links any time. A disabled link stops redirecting instantly.',
    icon: <path d="M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5" />,
  },
]

export default function Landing() {
  const [url, setUrl] = useState('')
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()

  // Signed-in visitors have nothing to do on a marketing page.
  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  const handleShorten = (event) => {
    event.preventDefault()
    const trimmed = url.trim()
    if (!isAuthenticated) {
      navigate('/register', { state: { url: trimmed } })
      return
    }
    navigate('/dashboard', { state: { url: trimmed } })
  }

  return (
    <>
      {/* ---------------- Hero ---------------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #fff 0, transparent 45%), radial-gradient(circle at 80% 0%, #fff 0, transparent 40%)',
          }}
        />
        <div className="relative mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <span className="pill mx-auto mb-6 w-fit bg-white/15 text-white ring-1 ring-inset ring-white/25">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            Free · No credit card · Built on Supabase
          </span>

          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl">
            Shorten. Share. Track.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-indigo-100 sm:text-lg">
            Create short links and track every click.
          </p>

          <form onSubmit={handleShorten} className="mx-auto mt-9 max-w-2xl">
            <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-indigo-900/30 sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center gap-2 px-2">
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.5 1.5" />
                  <path d="M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7L12 19" />
                </svg>
                <input
                  type="text"
                  inputMode="url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="Paste a long URL here…"
                  aria-label="Long URL to shorten"
                  className="w-full bg-transparent py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
                />
              </div>
              <button type="submit" className="btn-primary shrink-0 !rounded-xl px-6 py-3 text-[15px]">
                Shorten it
              </button>
            </div>
            <p className="mt-3 text-xs font-medium text-indigo-100">
              {isAuthenticated
                ? 'You are signed in — this will open your dashboard.'
                : 'You will be asked to create a free account first.'}
            </p>
          </form>
        </div>
      </section>

      {/* ---------------- Features ---------------- */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Everything a short link needs</h2>
          <p className="mt-3 text-sm text-muted sm:text-base">
            Built with React, Express and PostgreSQL — with real click analytics, not a placeholder counter.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="card p-6 transition-shadow hover:shadow-lift">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {feature.icon}
                </svg>
              </span>
              <h3 className="mt-4 text-lg font-bold tracking-tight">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{feature.body}</p>
            </article>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to={isAuthenticated ? '/dashboard' : '/register'} className="btn-primary w-full px-6 py-3 sm:w-auto">
            {isAuthenticated ? 'Go to dashboard' : 'Create a free account'}
          </Link>
          <Link to="/login" className="btn-secondary w-full px-6 py-3 sm:w-auto">
            I already have an account
          </Link>
        </div>
      </section>

      {/* ---------------- Footer ---------------- */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-white">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 15l6-6" />
                <path d="M11 6.5l.9-.9a3.5 3.5 0 015 5l-.9.9" />
                <path d="M13 17.5l-.9.9a3.5 3.5 0 01-5-5l.9-.9" />
              </svg>
            </span>
            <span className="font-extrabold tracking-tight">LinkSnip</span>
          </div>
          <p className="text-xs text-muted">
            Capstone project · React · Express · Supabase PostgreSQL · {new Date().getFullYear()}
          </p>
          <div className="flex items-center gap-4 text-xs font-semibold text-muted">
            <Link to="/login" className="hover:text-ink">Login</Link>
            <Link to="/register" className="hover:text-ink">Sign up</Link>
          </div>
        </div>
      </footer>
    </>
  )
}
