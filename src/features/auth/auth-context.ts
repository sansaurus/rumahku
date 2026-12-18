import { createContext, useContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { Profile } from '@/types/app'

export interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  /** true until the initial session has been restored */
  loading: boolean
  /** true after arriving from a password-recovery link */
  passwordRecovery: boolean
  refreshProfile: () => Promise<void>
  setProfile: (p: Profile) => void
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
