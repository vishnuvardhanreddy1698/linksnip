import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, tokenStorage } from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => tokenStorage.get())
  const [booting, setBooting] = useState(true)

  const applySession = useCallback(({ token: nextToken, user: nextUser }) => {
    tokenStorage.set(nextToken)
    setToken(nextToken)
    setUser(nextUser)
  }, [])

  const logout = useCallback(() => {
    tokenStorage.clear()
    setToken(null)
    setUser(null)
  }, [])

  // Any 401 (expired token, revoked account) clears the session, and
  // ProtectedRoute then redirects to /login.
  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null)
      setUser(null)
    }
    window.addEventListener('linksnip:unauthorized', onUnauthorized)
    return () => window.removeEventListener('linksnip:unauthorized', onUnauthorized)
  }, [])

  // Restore the session on refresh: a stored token is only trusted once
  // /api/auth/me confirms it still maps to a live account.
  useEffect(() => {
    let cancelled = false
    async function restore() {
      if (!tokenStorage.get()) {
        setBooting(false)
        return
      }
      try {
        const { user: me } = await api.me()
        if (!cancelled) setUser(me)
      } catch {
        if (!cancelled) logout()
      } finally {
        if (!cancelled) setBooting(false)
      }
    }
    restore()
    return () => { cancelled = true }
  }, [logout])

  const login = useCallback(async (email, password) => {
    const session = await api.login({ email, password })
    applySession(session)
    return session.user
  }, [applySession])

  const register = useCallback(async ({ name, email, password }) => {
    const session = await api.register({ name, email, password })
    applySession(session)
    return session.user
  }, [applySession])

  const value = useMemo(
    () => ({ user, token, booting, isAuthenticated: Boolean(user), login, register, logout }),
    [user, token, booting, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
