import { createContext, useContext } from 'react'
import type { HouseholdMember, MyHousehold } from '@/types/app'
import type { Permissions } from './permissions'

export interface HouseholdContextValue {
  households: MyHousehold[]
  active: MyHousehold | null
  setActiveId: (id: string) => void
  members: HouseholdMember[]
  membersLoading: boolean
  loading: boolean
  error: string | null
  reload: () => Promise<MyHousehold[]>
  reloadMembers: () => Promise<void>
  permissions: Permissions
  /** Look up a member's display info by user id (for "added by" labels). */
  memberByUserId: (userId: string | null | undefined) => HouseholdMember | undefined
}

export const HouseholdContext = createContext<HouseholdContextValue | null>(null)

export function useHousehold(): HouseholdContextValue {
  const ctx = useContext(HouseholdContext)
  if (!ctx) throw new Error('useHousehold must be used inside <HouseholdProvider>')
  return ctx
}

/** For pages that are only rendered when a household is active. */
export function useActiveHousehold() {
  const ctx = useHousehold()
  if (!ctx.active) throw new Error('No active household')
  return { ...ctx, active: ctx.active }
}
