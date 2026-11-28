import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { PropsWithChildren } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { getAuthErrorMessage } from '../lib/authErrors'
import { fetchProfileWithRetry, type ProfileUpdate, type UserProfile } from '../lib/profile'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type Credentials = { email: string; password: string }
type Registration = Credentials & { fullName: string }
type AuthAction = { error: string | null; requiresEmailConfirmation?: boolean }
type AuthContextValue = {
  user: User | null
  session: Session | null
  profile: UserProfile | null
  loading: boolean
  profileLoading: boolean
  isConfigured: boolean
  signUp: (values: Registration) => Promise<AuthAction>
  signIn: (values: Credentials) => Promise<AuthAction>
  requestPasswordReset: (email: string, redirectTo: string) => Promise<AuthAction>
  signOut: () => Promise<AuthAction>
  refreshProfile: () => Promise<void>
  updateProfile: (values: ProfileUpdate) => Promise<AuthAction>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)

  const refreshProfile = useCallback(async () => {
    if (!user) { setProfile(null); return }
    setProfileLoading(true)
    setProfile(await fetchProfileWithRetry(user.id))
    setProfileLoading(false)
  }, [user])

  const applySession = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession)
    setUser(nextSession?.user ?? null)
    if (!nextSession?.user) { setProfile(null); return }
    setProfileLoading(true)
    setProfile(await fetchProfileWithRetry(nextSession.user.id))
    setProfileLoading(false)
  }, [])

  useEffect(() => {
  const client = supabase

  if (!client) {
    setLoading(false)
    return
  }

  let active = true

  const loadSession = async () => {
    const { data, error } = await client.auth.getSession()

    if (!active) return

    if (error) {
      console.error('Ошибка восстановления сессии:', error)
      setSession(null)
      setUser(null)
      setProfile(null)
      setLoading(false)
      return
    }

    await applySession(data.session)

    if (active) {
      setLoading(false)
    }
  }

  void loadSession()

  const {
    data: { subscription },
  } = client.auth.onAuthStateChange(
    (_event, nextSession) => {
      if (!active) return

      setSession(nextSession)
      setUser(nextSession?.user ?? null)

      if (!nextSession?.user) {
        setProfile(null)
        setProfileLoading(false)
        return
      }

      /*
       * Не загружаем профиль непосредственно внутри
       * auth callback. Даём Supabase завершить
       * обработку события авторизации.
       */
      window.setTimeout(() => {
        if (!active) return

        void fetchProfileWithRetry(nextSession.user.id).then(
          (nextProfile) => {
            if (!active) return

            setProfile(nextProfile)
            setProfileLoading(false)
          },
        )
      }, 0)
    },
  )

  return () => {
    active = false
    subscription.unsubscribe()
  }
}, [applySession])

  const signUp = useCallback(async ({ fullName, email, password }: Registration): Promise<AuthAction> => {
    if (!supabase) return { error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.' }
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } })
    if (error) return { error: getAuthErrorMessage(error) }
    if (data.session) await applySession(data.session)
    return { error: null, requiresEmailConfirmation: !data.session }
  }, [applySession])

  const signIn = useCallback(async ({ email, password }: Credentials): Promise<AuthAction> => {
    if (!supabase) return { error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.' }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error: getAuthErrorMessage(error) }
    await applySession(data.session)
    return { error: null }
  }, [applySession])

  const requestPasswordReset = useCallback(async (email: string, redirectTo: string): Promise<AuthAction> => {
    if (!supabase) return { error: 'Supabase не настроен. Добавьте параметры подключения в .env.' }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    return { error: error ? getAuthErrorMessage(error) : null }
  }, [])

  const signOut = useCallback(async (): Promise<AuthAction> => {
    if (!supabase) return { error: null }
    const { error } = await supabase.auth.signOut()
    if (error) return { error: getAuthErrorMessage(error) }
    await applySession(null)
    return { error: null }
  }, [applySession])

  const updateProfile = useCallback(async (values: ProfileUpdate): Promise<AuthAction> => {
    if (!supabase || !user) return { error: 'Для изменения профиля необходимо войти в аккаунт.' }
    const fullName = values.full_name?.trim() || null
    const { error: authError } = await supabase.auth.updateUser({ data: { full_name: fullName ?? '' } })
    if (authError) return { error: getAuthErrorMessage(authError) }
    const { data, error } = await supabase.from('profiles').update({ full_name: fullName, avatar_url: values.avatar_url ?? null }).eq('id', user.id).select().single()
    if (error) return { error: 'Не удалось сохранить профиль. Повторите попытку позже.' }
    setProfile(data)
    return { error: null }
  }, [user])

  const value = useMemo<AuthContextValue>(() => ({ user, session, profile, loading, profileLoading, isConfigured: isSupabaseConfigured, signUp, signIn, requestPasswordReset, signOut, refreshProfile, updateProfile }), [user, session, profile, loading, profileLoading, signUp, signIn, requestPasswordReset, signOut, refreshProfile, updateProfile])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
