import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { UserProfile } from '../lib/profile'
import { useAuth } from '../contexts/AuthContext'

const roleAccess: Record<UserProfile['role'], readonly UserProfile['role'][]> = {
  student: ['student'], researcher: ['student', 'researcher'], admin: ['student', 'researcher', 'admin'],
}

export function hasRole(profile: UserProfile | null, allowed: readonly UserProfile['role'][]): boolean {
  return profile ? allowed.includes(profile.role) : false
}

export function AuthLoadingState() {
  return <main className="auth-state"><div className="loading-orb" /><p>Проверяем защищённую сессию…</p></main>
}

export function SupabaseConfigurationState() {
  return <main className="auth-state"><h1>Supabase is not configured.</h1><p>Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env</p></main>
}

export function ProtectedRoute() {
  const { user, loading, isConfigured } = useAuth()
  const location = useLocation()
  if (!isConfigured) return <SupabaseConfigurationState />
  if (loading) return <AuthLoadingState />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function PublicOnlyRoute() {
  const { user, loading, isConfigured } = useAuth()
  if (!isConfigured) return <Outlet />
  if (loading) return <AuthLoadingState />
  return user ? <Navigate to="/dashboard" replace /> : <Outlet />
}

export function RoleGuard({ allowed }: { allowed: readonly UserProfile['role'][] }) {
  const { profile, profileLoading } = useAuth()
  if (profileLoading) return <AuthLoadingState />
  return hasRole(profile, allowed) ? <Outlet /> : <Navigate to="/dashboard" replace />
}

export function RequireRole({ allowed, children }: { allowed: readonly UserProfile['role'][]; children: ReactNode }) {
  const { profile, profileLoading } = useAuth()
  if (profileLoading) return <AuthLoadingState />
  return hasRole(profile, allowed) ? children : <Navigate to="/dashboard" replace />
}

export function canAccess(role: UserProfile['role'] | undefined, destination: UserProfile['role']): boolean {
  return role ? roleAccess[role].includes(destination) : false
}
