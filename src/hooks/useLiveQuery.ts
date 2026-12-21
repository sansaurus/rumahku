import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { getErrorMessage } from '@/lib/errors'

export type LiveStatus = 'connecting' | 'live' | 'offline'

/**
 * Loads household data and reloads it whenever another member changes one of
 * the given tables (Supabase Realtime; RLS decides who receives what).
 *
 * DELETE events carry only the row id and cannot be filtered by household, so
 * they trigger a reload only if `knows(id)` says the row is on screen.
 */
export function useLiveQuery<T>(
  key: string,
  householdId: string | null | undefined,
  tables: string[],
  fetcher: () => Promise<T>,
  initial: T,
  knows?: (data: T, id: string) => boolean,
) {
  const [data, setData] = useState<T>(initial)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<LiveStatus>('connecting')
  const fetcherRef = useRef(fetcher)
  const dataRef = useRef(data)
  const knowsRef = useRef(knows)
  const timer = useRef<number | undefined>(undefined)
  // Keep the latest values for the realtime callbacks (runs before effects).
  useLayoutEffect(() => {
    fetcherRef.current = fetcher
    dataRef.current = data
    knowsRef.current = knows
  })

  const reload = useCallback(async () => {
    try {
      const next = await fetcherRef.current()
      setData(next)
      setError(null)
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load this page.'))
    } finally {
      setLoading(false)
    }
  }, [])

  const scheduleReload = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void reload(), 150)
  }, [reload])

  const tableKey = tables.join(',')
  useEffect(() => {
    if (!householdId) return
    setLoading(true)
    void reload()
    let channel: RealtimeChannel | null = supabase.channel(`${key}:${householdId}:${Math.random().toString(36).slice(2, 8)}`)
    for (const table of tableKey.split(',')) {
      channel = channel
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter: `household_id=eq.${householdId}` }, scheduleReload)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter: `household_id=eq.${householdId}` }, scheduleReload)
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table }, (payload) => {
          const id = (payload.old as { id?: string }).id
          if (!id || !knowsRef.current || knowsRef.current(dataRef.current, id)) scheduleReload()
        })
    }
    channel
      .on('system', {}, (payload: { extension?: string; status?: string }) => {
        if (payload?.extension === 'postgres_changes' && payload.status === 'ok') {
          setStatus('live')
          scheduleReload()
        }
      })
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') setStatus('live')
        else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') setStatus('offline')
      })
    return () => {
      window.clearTimeout(timer.current)
      if (channel) void supabase.removeChannel(channel)
      channel = null
    }
  }, [key, householdId, tableKey, reload, scheduleReload])

  return { data, setData, loading, error, status, reload }
}

/** knows() helper for hooks whose data is an array of rows with ids. */
export function hasId<T extends { id: string }>(rows: T[], id: string) {
  return rows.some((r) => r.id === id)
}
