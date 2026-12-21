import type { Chore } from '@/types/app'
import type { ChorePriority, ChoreRecurrence } from './api'

export const priorityMeta: Record<ChorePriority, { label: string; tone: 'danger' | 'accent' | 'neutral'; rank: number }> = {
  high: { label: 'High', tone: 'danger', rank: 0 },
  medium: { label: 'Medium', tone: 'accent', rank: 1 },
  low: { label: 'Low', tone: 'neutral', rank: 2 },
}

export const recurrenceOptions: Array<{ value: ChoreRecurrence; label: string }> = [
  { value: 'none', label: "Doesn't repeat" },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

export function recurrenceLabel(c: Pick<Chore, 'recurrence' | 'recurrence_interval'>): string | null {
  const n = c.recurrence_interval
  switch (c.recurrence) {
    case 'daily':
      return n === 1 ? 'Every day' : `Every ${n} days`
    case 'weekly':
      return n === 1 ? 'Every week' : `Every ${n} weeks`
    case 'monthly':
      return n === 1 ? 'Every month' : `Every ${n} months`
    default:
      return null
  }
}

/** Open chores (one-off done chores are excluded). */
export function isOpen(c: Chore) {
  return c.completed_at === null
}

export function isOverdue(c: Chore, today: string) {
  return isOpen(c) && !!c.due_date && c.due_date < today
}
