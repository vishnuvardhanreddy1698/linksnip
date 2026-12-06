import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[65vh] w-full max-w-lg flex-col items-center justify-center px-4 text-center">
      <p className="text-7xl font-extrabold tracking-tight text-primary">404</p>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Page not found</h1>
      <p className="mt-2 text-sm text-muted">
        The page you are looking for does not exist, or it has moved.
      </p>
      <Link to="/" className="btn-primary mt-6 px-6 py-3">
        Back to home
      </Link>
    </div>
  )
}
