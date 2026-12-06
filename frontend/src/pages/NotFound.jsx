import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100vh-60px)] flex-col items-center justify-center px-4 text-center">
      <p className="text-[80px] font-bold leading-none tracking-tight text-primary">404</p>
      <h1 className="mt-4 text-xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        The link you&apos;re looking for doesn&apos;t exist.
      </p>
      <Link to="/" className="btn-primary mt-7 px-5">
        Go Home
      </Link>
    </div>
  )
}
