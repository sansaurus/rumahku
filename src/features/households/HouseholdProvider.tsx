import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '@/features/auth/auth-context'
import { getErrorMessage } from '@/lib/errors'
import { storage, STORAGE_KEYS } from '@/lib/storage'
import { supabase } from '@/lib/supabase'
import type { HouseholdMember, MyHousehold } from '@/types/app'
import { fetchMembers, fetchMyHouseholds } from './api'
import { HouseholdContext, type HouseholdContextValue } from './household-context'
import { permissionsFor } from './permissions'

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [households, setHouseholds] = useState<MyHousehold[]>([])
  const [activeId, setActiveIdState] = useState<string | null>(() => storage.get(STORAGE_KEYS.activeHousehold))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [members, setMembers] = useState<HouseholdMember[]>([])
  const [membersLoading, setMembersLoading] = useState(false)

  const setActiveId = useCallback((id: string) => {
    storage.set(STORAGE_KEYS.activeHousehold, id)
    setActiveIdState(id)
  }, [])

  const reload = useCallback(async () => {
    if (!userId) return []
    try {
      const list = await fetchMyHouseholds(userId)
      setHouseholds(list)
      setError(null)
      return list
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load your households.'))
      return []
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    setLoading(true)
    void reload()
  }, [reload])

  // Resolve the active household (stored choice, else the first one).
  const active = useMemo(() => {
    if (households.length === 0) return null
    return households.find((h) => h.id === activeId) ?? households[0]
  }, [households, activeId])
  const activeHouseholdId = active?.id ?? null

  const reloadMembers = useCallback(async () => {
    if (!activeHouseholdId) {
      setMembers([])
      return
    }
    try {
      setMembers(await fetchMembers(activeHouseholdId))
    } catch {
      /* the members list shows its own error state on next attempt */
    } finally {
      setMembersLoading(false)
    }
  }, [activeHouseholdId])

  useEffect(() => {
    setMembersLoading(true)
    void reloadMembers()
  }, [reloadMembers])

  // Live membership updates: joins, leaves, role changes, household renames.
  const reloadRef = useRef({ reload, reloadMembers })
  reloadRef.current = { reload, reloadMembers }
  const knownMembershipIds = useRef(new Set<string>())
  knownMembershipIds.current = new Set([...households.map((h) => h.membership.id), ...members.map((m) => m.id)])
  useEffect(() => {
    if (!userId) return
    const channel = supabase.channel(`memberships:${userId}:${activeHouseholdId ?? 'none'}`)
    const refreshAll = () => {
      void reloadRef.current.reload()
      void reloadRef.current.reloadMembers()
    }
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'household_members', filter: `user_id=eq.${userId}` }, refreshAll)
    // Deletes cannot be filtered by column (only the primary key is sent), so
    // react only to deletions of memberships we know about.
    channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'household_members' }, (payload) => {
      const id = (payload.old as { id?: string }).id
      if (id && knownMembershipIds.current.has(id)) refreshAll()
    })
    if (activeHouseholdId) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'household_members', filter: `household_id=eq.${activeHouseholdId}` },
        refreshAll,
      )
      channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'households', filter: `id=eq.${activeHouseholdId}` }, () => {
        void reloadRef.current.reload()
      })
    }
    channel.subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [userId, activeHouseholdId])

  const memberByUserId = useCallback((id: string | null | undefined) => (id ? members.find((m) => m.user_id === id) : undefined), [members])

  const value = useMemo<HouseholdContextValue>(
    () => ({
      households,
      active,
      setActiveId,
      members,
      membersLoading,
      loading,
      error,
      reload,
      reloadMembers,
      permissions: permissionsFor(active?.membership.role),
      memberByUserId,
    }),
    [households, active, setActiveId, members, membersLoading, loading, error, reload, reloadMembers, memberByUserId],
  )

  return <HouseholdContext.Provider value={value}>{children}</HouseholdContext.Provider>
}
