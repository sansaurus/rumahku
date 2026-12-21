import { supabase } from '@/lib/supabase'
import type { CalendarEvent } from '@/types/app'

export interface EventInput {
  title: string
  description: string | null
  location: string | null
  starts_at: string
  ends_at: string
  all_day: boolean
  member_ids: string[]
  reminder_minutes: number | null
}

/** Events overlapping [from, to). */
export async function fetchEvents(householdId: string, from: Date, to: Date): Promise<CalendarEvent[]> {
  const { data, error } = await supabase
    .from('calendar_events')
    .select('*')
    .eq('household_id', householdId)
    .lt('starts_at', to.toISOString())
    .gte('ends_at', from.toISOString())
    .order('starts_at')
    .limit(1000)
  if (error) throw error
  return data ?? []
}

export async function fetchUpcomingEvents(householdId: string, days = 7, limit = 20): Promise<CalendarEvent[]> {
  const now = new Date()
  return (await fetchEvents(householdId, now, new Date(now.getTime() + days * 86_400_000))).slice(0, limit)
}

export async function createEvent(householdId: string, input: EventInput): Promise<CalendarEvent> {
  const { data, error } = await supabase.from('calendar_events').insert({ household_id: householdId, ...input }).select('*').single()
  if (error) throw error
  return data
}

export async function updateEvent(id: string, input: EventInput): Promise<CalendarEvent> {
  const { data, error } = await supabase.from('calendar_events').update(input).eq('id', id).select('*').single()
  if (error) throw error
  return data
}

export async function deleteEvent(id: string) {
  const { error } = await supabase.from('calendar_events').delete().eq('id', id)
  if (error) throw error
}

export const reminderOptions: Array<{ value: string; label: string }> = [
  { value: '', label: 'No reminder' },
  { value: '0', label: 'At the start time' },
  { value: '10', label: '10 minutes before' },
  { value: '30', label: '30 minutes before' },
  { value: '60', label: '1 hour before' },
  { value: '180', label: '3 hours before' },
  { value: '1440', label: '1 day before' },
  { value: '2880', label: '2 days before' },
  { value: '10080', label: '1 week before' },
]

export function reminderLabel(minutes: number | null): string | null {
  if (minutes === null) return null
  return reminderOptions.find((o) => o.value === String(minutes))?.label ?? `${minutes} minutes before`
}
