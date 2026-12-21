import { useCallback } from 'react'
import { fetchBills } from '@/features/bills/api'
import { isPaid } from '@/features/bills/meta'
import { fetchUpcomingEvents } from '@/features/calendar/api'
import { fetchChores } from '@/features/chores/api'
import { isOpen } from '@/features/chores/meta'
import { fetchExpenses, type ExpenseWithShares } from '@/features/expenses/api'
import { fetchSchedules } from '@/features/maintenance/api'
import { dueState } from '@/features/maintenance/meta'
import { fetchExpiringPantryItems } from '@/features/pantry/api'
import { EXPIRY_SOON_DAYS, expiryLabel, expiryState } from '@/features/pantry/meta'
import { useLiveQuery } from '@/hooks/useLiveQuery'
import { addDays, addMonths, daysBetween, formatTime, relativeDay, startOfMonthISO, toISODate } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import type { Bill, CalendarEvent, Chore, MaintenanceSchedule, PantryItem } from '@/types/app'

export interface Digest {
  chores: Chore[]
  events: CalendarEvent[]
  bills: Bill[]
  expenses: ExpenseWithShares[]
  schedules: MaintenanceSchedule[]
  pantry: PantryItem[]
  /** Sections that could not be loaded (e.g. a migration not yet applied). */
  failed: string[]
}

const EMPTY: Digest = { chores: [], events: [], bills: [], expenses: [], schedules: [], pantry: [], failed: [] }

const TABLES = ['chores', 'calendar_events', 'bills', 'expenses', 'maintenance_schedules', 'pantry_items']

/**
 * Everything the dashboard and reminders need, in one live query. Each part
 * loads independently so one failing module doesn't blank the whole page.
 */
export function useHouseholdDigest(key: string, householdId: string | null | undefined, today: string) {
  const fetcher = useCallback(async (): Promise<Digest> => {
    if (!householdId) return EMPTY
    const month = startOfMonthISO(today)
    const parts = await Promise.allSettled([
      fetchChores(householdId),
      fetchUpcomingEvents(householdId, 14, 30),
      fetchBills(householdId),
      fetchExpenses(householdId, month, addMonths(month, 1)),
      fetchSchedules(householdId),
      fetchExpiringPantryItems(householdId, addDays(today, EXPIRY_SOON_DAYS)),
    ])
    const names = ['chores', 'events', 'bills', 'expenses', 'maintenance', 'pantry']
    const value = <T,>(i: number): T[] => (parts[i].status === 'fulfilled' ? (parts[i] as PromiseFulfilledResult<T[]>).value : [])
    return {
      chores: value<Chore>(0).filter(isOpen),
      events: value<CalendarEvent>(1),
      bills: value<Bill>(2).filter((b) => !isPaid(b)),
      expenses: value<ExpenseWithShares>(3),
      schedules: value<MaintenanceSchedule>(4).filter((s) => s.is_active),
      pantry: value<PantryItem>(5),
      failed: names.filter((_, i) => parts[i].status === 'rejected'),
    }
  }, [householdId, today])

  return useLiveQuery<Digest>(key, householdId, TABLES, fetcher, EMPTY, (d, id) =>
    [d.chores, d.events, d.bills, d.expenses, d.schedules, d.pantry].some((rows) => rows.some((r) => r.id === id)),
  )
}

export interface Reminder {
  key: string
  kind: 'event' | 'chore' | 'bill' | 'maintenance' | 'pantry'
  title: string
  detail: string
  to: string
  urgent: boolean
}

/** In-app reminders derived from the digest, most urgent first. */
export function buildReminders(d: Digest, today: string, userId: string | undefined, now = new Date()): Reminder[] {
  const out: Reminder[] = []

  for (const e of d.events) {
    const start = new Date(e.starts_at)
    const end = new Date(e.ends_at)
    if (end < now) continue
    const remindFrom = e.reminder_minutes === null ? null : new Date(start.getTime() - e.reminder_minutes * 60_000)
    const startsToday = toISODate(start) === today || start <= now
    if ((remindFrom && now >= remindFrom) || startsToday) {
      const ongoing = start <= now
      out.push({
        key: `event:${e.id}:${e.starts_at}`,
        kind: 'event',
        title: e.title,
        detail: e.all_day ? 'Today · all day' : ongoing ? 'Happening now' : `${relativeDay(toISODate(start), today)} at ${formatTime(start)}`,
        to: '/calendar',
        urgent: ongoing || start.getTime() - now.getTime() < 3_600_000,
      })
    }
  }

  for (const c of d.chores) {
    if (!c.due_date || c.due_date > today) continue
    if (c.assigned_to && c.assigned_to !== userId) continue
    const overdue = c.due_date < today
    out.push({
      key: `chore:${c.id}:${c.due_date}`,
      kind: 'chore',
      title: c.title,
      detail: overdue ? `Overdue since ${relativeDay(c.due_date, today).toLowerCase()}` : c.assigned_to ? 'Your chore for today' : 'Due today · anyone',
      to: '/chores',
      urgent: overdue,
    })
  }

  for (const b of d.bills) {
    const days = daysBetween(today, b.due_date)
    if (days > 3) continue
    out.push({
      key: `bill:${b.id}:${b.due_date}`,
      kind: 'bill',
      title: `${b.name} · ${formatCurrency(Number(b.amount))}`,
      detail: days < 0 ? `Overdue by ${-days} ${-days === 1 ? 'day' : 'days'}` : days === 0 ? 'Due today' : `Due ${relativeDay(b.due_date, today).toLowerCase()}`,
      to: '/bills',
      urgent: days <= 0,
    })
  }

  for (const s of d.schedules) {
    const st = dueState(s, today)
    if (st !== 'overdue' && st !== 'soon') continue
    out.push({
      key: `maintenance:${s.id}:${s.next_due_date}`,
      kind: 'maintenance',
      title: s.title,
      detail: st === 'overdue' ? `Service overdue since ${relativeDay(s.next_due_date, today).toLowerCase()}` : `Service due ${relativeDay(s.next_due_date, today).toLowerCase()}`,
      to: '/maintenance',
      urgent: st === 'overdue',
    })
  }

  for (const p of d.pantry) {
    if (!p.expires_on) continue
    const st = expiryState(p, today)
    if (st !== 'expired' && st !== 'soon') continue
    out.push({ key: `pantry:${p.id}:${p.expires_on}`, kind: 'pantry', title: p.name, detail: expiryLabel(p.expires_on, today), to: '/pantry', urgent: st === 'expired' })
  }

  return out.sort((a, b) => Number(b.urgent) - Number(a.urgent))
}

