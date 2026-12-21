import { daysBetween } from '@/lib/dates'
import type { MaintenanceSchedule } from '@/types/app'

export type DueState = 'overdue' | 'soon' | 'ok' | 'paused'

export function dueState(s: Pick<MaintenanceSchedule, 'next_due_date' | 'remind_days_before' | 'is_active'>, today: string): DueState {
  if (!s.is_active) return 'paused'
  const n = daysBetween(today, s.next_due_date)
  if (n < 0) return 'overdue'
  if (n <= s.remind_days_before) return 'soon'
  return 'ok'
}

export const dueBadge: Record<DueState, { tone: 'danger' | 'accent' | 'sage' | 'neutral'; label: string }> = {
  overdue: { tone: 'danger', label: 'Overdue' },
  soon: { tone: 'accent', label: 'Due soon' },
  ok: { tone: 'sage', label: 'Scheduled' },
  paused: { tone: 'neutral', label: 'Paused' },
}

export function everyLabel(months: number) {
  if (months % 12 === 0) return months === 12 ? 'Every year' : `Every ${months / 12} years`
  return months === 1 ? 'Every month' : `Every ${months} months`
}

/** Common Malaysian household servicing plans. */
export const SCHEDULE_PRESETS: Array<{ title: string; months: number; hint: string }> = [
  { title: 'Aircon servicing', months: 6, hint: 'Clean filters, coils and drainage' },
  { title: 'Water filter replacement', months: 3, hint: 'Replace the filter cartridge' },
  { title: 'Washing machine maintenance', months: 12, hint: 'Drum clean and hose check' },
  { title: 'Water heater check', months: 12, hint: 'Safety and leak check' },
  { title: 'Car service', months: 6, hint: 'Oil change and inspection' },
  { title: 'Pest control', months: 6, hint: 'Termites and pests' },
]
