import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="LinkSnip home">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 15l6-6" />
          <path d="M11 6.5l.9-.9a3.5 3.5 0 015 5l-.9.9" />
          <path d="M13 17.5l-.9.9a3.5 3.5 0 01-5-5l.9-.9" />
        </svg>
      </span>
      <span className="text-lg font-extrabold tracking-tight">LinkSnip</span>
    </Link>
  )
}

function ThemeToggle() {
  const { isDark, toggle } = useTheme()
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:text-ink"
    >
      {isDark ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.8A8.5 8.5 0 1111.2 3a6.6 6.6 0 009.8 9.8z" />
        </svg>
      )}
    </button>
  )
}

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()

  const initials = (user?.name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 shadow-[0_1px_2px_rgba(16,24,40,.04)] backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo />

        <div className="flex items-center gap-2 sm:gap-3">
          {isAuthenticated && (
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `hidden rounded-xl px-3 py-2 text-sm font-semibold transition-colors sm:block ${
                  isActive ? 'text-primary' : 'text-muted hover:text-ink'
                }`
              }
            >
              Dashboard
            </NavLink>
          )}

          <ThemeToggle />

          {isAuthenticated ? (
            <>
              <span className="hidden items-center gap-2 md:flex">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {initials}
                </span>
                <span className="max-w-[10rem] truncate text-sm font-medium text-muted">
                  {user?.name}
                </span>
              </span>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  logout()
                  navigate('/login')
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">
                Login
              </Link>
              <Link to="/register" className="btn-primary">
                Sign up
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  )
}
