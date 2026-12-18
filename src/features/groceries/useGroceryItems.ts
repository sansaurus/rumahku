import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { GroceryItem } from '@/types/app'
import {
  clearPurchasedItems,
  createGroceryItem,
  deleteGroceryItem,
  fetchDefaultListId,
  fetchGroceryItems,
  updateGroceryItem,
  type GroceryItemInput,
} from './api'

export type RealtimeStatus = 'connecting' | 'live' | 'offline'

function upsert(list: GroceryItem[], item: GroceryItem): GroceryItem[] {
  const idx = list.findIndex((i) => i.id === item.id)
  if (idx === -1) return [item, ...list]
  // ignore stale events (older than what we already have)
  if (new Date(list[idx].updated_at) > new Date(item.updated_at)) return list
  const next = list.slice()
  next[idx] = item
  return next
}

/**
 * Shared grocery list for a household, kept in sync across members with
 * Supabase Realtime. Mutations are applied optimistically where safe.
 */
export function useGroceryItems(householdId: string | null | undefined) {
  const [items, setItems] = useState<GroceryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [realtime, setRealtime] = useState<RealtimeStatus>('connecting')
  const listIdRef = useRef<string | null>(null)

  const reload = useCallback(async () => {
    if (!householdId) return
    try {
      const [rows, listId] = await Promise.all([fetchGroceryItems(householdId), fetchDefaultListId(householdId)])
      listIdRef.current = listId
      setItems(rows)
      setError(null)
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load the grocery list.'))
    } finally {
      setLoading(false)
    }
  }, [householdId])

  useEffect(() => {
    setItems([])
    setLoading(true)
    void reload()
  }, [reload])

  useEffect(() => {
    if (!householdId) return
    let channel: RealtimeChannel | null = supabase.channel(`grocery_items:${householdId}`)
    channel
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'grocery_items', filter: `household_id=eq.${householdId}` }, (payload) =>
        setItems((list) => upsert(list, payload.new as GroceryItem)),
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'grocery_items', filter: `household_id=eq.${householdId}` }, (payload) =>
        setItems((list) => upsert(list, payload.new as GroceryItem)),
      )
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'grocery_items' }, (payload) => {
        const id = (payload.old as { id?: string }).id
        if (id) setItems((list) => list.filter((i) => i.id !== id))
      })
      // The server confirms database change streaming shortly *after* the
      // channel joins (and again after every reconnect). Changes made before
      // that moment are not delivered, so re-sync once it is confirmed.
      .on('system', {}, (payload: { extension?: string; status?: string }) => {
        if (payload?.extension === 'postgres_changes' && payload.status === 'ok') {
          setRealtime('live')
          void reload()
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtime('live')
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtime('offline')
        }
      })
    return () => {
      if (channel) void supabase.removeChannel(channel)
      channel = null
    }
  }, [householdId, reload])

  const add = useCallback(
    async (input: GroceryItemInput) => {
      if (!householdId) throw new Error('No household selected.')
      const listId = listIdRef.current ?? (listIdRef.current = await fetchDefaultListId(householdId))
      const created = await createGroceryItem(householdId, listId, input)
      setItems((list) => upsert(list, created))
      return created
    },
    [householdId],
  )

  const update = useCallback(async (id: string, patch: Partial<GroceryItemInput>) => {
    const updated = await updateGroceryItem(id, patch)
    setItems((list) => upsert(list, updated))
    return updated
  }, [])

  const setPurchased = useCallback(async (item: GroceryItem, purchased: boolean) => {
    const optimistic = { ...item, is_purchased: purchased, purchased_at: purchased ? new Date().toISOString() : null }
    setItems((list) => list.map((i) => (i.id === item.id ? optimistic : i)))
    try {
      const updated = await updateGroceryItem(item.id, { is_purchased: purchased })
      setItems((list) => upsert(list, updated))
    } catch (e) {
      setItems((list) => list.map((i) => (i.id === item.id ? item : i)))
      throw e
    }
  }, [])

  const remove = useCallback(async (item: GroceryItem) => {
    setItems((list) => list.filter((i) => i.id !== item.id))
    try {
      await deleteGroceryItem(item.id)
    } catch (e) {
      setItems((list) => upsert(list, item))
      throw e
    }
  }, [])

  const clearPurchased = useCallback(async () => {
    if (!householdId) return 0
    const count = await clearPurchasedItems(householdId)
    setItems((list) => list.filter((i) => !i.is_purchased))
    return count
  }, [householdId])

  return { items, loading, error, realtime, reload, add, update, setPurchased, remove, clearPurchased }
}
