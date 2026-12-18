import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { ActivityLog } from '@/types/app'
import { fetchActivity } from './api'

/** Recent household activity, live-updated as new entries are written. */
export function useActivity(householdId: string | null | undefined, limit = 20) {
  const [entries, setEntries] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!householdId) return
    try {
      setEntries(await fetchActivity(householdId, limit))
      setError(null)
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load recent activity.'))
    } finally {
      setLoading(false)
    }
  }, [householdId, limit])

  useEffect(() => {
    setLoading(true)
    void reload()
  }, [reload])

  useEffect(() => {
    if (!householdId) return
    const channel = supabase
      .channel(`activity:${householdId}:${limit}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'household_activity_logs', filter: `household_id=eq.${householdId}` },
        (payload) => {
          const entry = payload.new as ActivityLog
          setEntries((list) => (list.some((e) => e.id === entry.id) ? list : [entry, ...list].slice(0, limit)))
        },
      )
      // Re-sync once change streaming is confirmed (see useGroceryItems).
      .on('system', {}, (payload: { extension?: string; status?: string }) => {
        if (payload?.extension === 'postgres_changes' && payload.status === 'ok') void reload()
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [householdId, limit, reload])

  return { entries, loading, error, reload }
}
