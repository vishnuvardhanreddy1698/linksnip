import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, tokenStorage } from '../lib/api.js'

const AuthContext = createContext(null)
const USER_CACHE_KEY = 'linksnip_user'

const readCachedUser = () => {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
const writeCachedUser = (value) => {
  try {
    if (value) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(value))
    else localStorage.removeItem(USER_CACHE_KEY)
  } catch {   }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => tokenStorage.get())
  const [booting, setBooting] = useState(true)

  const applySession = useCallback(({ token: nextToken, user: nextUser }) => {
    tokenStorage.set(nextToken)
    writeCachedUser(nextUser)
    setToken(nextToken)
    setUser(nextUser)
  }, [])

  const logout = useCallback(() => {
    tokenStorage.clear()
    writeCachedUser(null)
    setToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null)
      setUser(null)
    }
    window.addEventListener('linksnip:unauthorized', onUnauthorized)
    return () => window.removeEventListener('linksnip:unauthorized', onUnauthorized)
  }, [])

  useEffect(() => {
    let cancelled = false
    async function restore() {
      if (!tokenStorage.get()) {
        setBooting(false)
        return
      }
      try {
        const { user: me } = await api.me()
        if (!cancelled) {
          writeCachedUser(me)
          setUser(me)
        }
      } catch (error) {
        if (cancelled) return

        if (error?.status === 0) {
          const cached = readCachedUser()
          if (cached) setUser(cached)
        } else {
          logout()
        }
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
