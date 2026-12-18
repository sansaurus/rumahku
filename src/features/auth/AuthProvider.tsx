import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { storage, STORAGE_KEYS } from '@/lib/storage'
import type { Profile } from '@/types/app'
import { fetchProfile, signOut as apiSignOut } from './api'
import { AuthContext, type AuthContextValue } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [passwordRecovery, setPasswordRecovery] = useState(false)

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session)
      setLoading(false)
    })
    // Note: never await Supabase calls inside this callback (can deadlock the
    // auth lock); state updates only. Profile loading happens in an effect.
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (event === 'SIGNED_OUT') {
        setPasswordRecovery(false)
        storage.remove(STORAGE_KEYS.activeHousehold)
      }
      setSession(next)
      setLoading(false)
    })
    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user.id ?? null

  const refreshProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null)
      return
    }
    try {
      setProfile(await fetchProfile(userId))
    } catch {
      /* profile is non-critical; pages fall back to auth metadata */
    }
  }, [userId])

  useEffect(() => {
    void refreshProfile()
  }, [refreshProfile])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      passwordRecovery,
      refreshProfile,
      setProfile,
      signOut: async () => {
        await apiSignOut()
        setProfile(null)
      },
    }),
    [session, profile, loading, passwordRecovery, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
