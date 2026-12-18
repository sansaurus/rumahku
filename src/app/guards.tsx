import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/features/auth/auth-context'
import { HouseholdProvider } from '@/features/households/HouseholdProvider'
import { useHousehold } from '@/features/households/household-context'
import { ErrorState } from '@/components/ui'
import { SplashScreen } from './SplashScreen'

/** Requires a signed-in user; otherwise redirects to /login and comes back afterwards. */
export function RequireAuth() {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <SplashScreen />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return (
    <HouseholdProvider>
      <Outlet />
    </HouseholdProvider>
  )
}

/** Requires membership of at least one household; otherwise shows onboarding. */
export function RequireHousehold({ children }: { children?: ReactNode }) {
  const { loading, active, error, reload } = useHousehold()
  if (loading) return <SplashScreen />
  if (error && !active)
    return (
      <div className="mx-auto max-w-md px-4 py-24">
        <ErrorState message={error} onRetry={() => void reload()} />
      </div>
    )
  if (!active) return <Navigate to="/onboarding" replace />
  return children ?? <Outlet />
}

/** Auth pages: send signed-in users onwards. */
export function PublicOnly() {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <SplashScreen />
  if (session) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />
  return <Outlet />
}
