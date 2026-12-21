/**
 * Date helpers. "Dates" (due dates, expiry dates) are plain YYYY-MM-DD strings
 * in the household's time zone; events use full timestamps.
 */

const DAY = 86_400_000

/** Today's date (YYYY-MM-DD) in a time zone, default the browser's. */
export function todayISO(timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  } catch {
    return toISODate(new Date())
  }
}

/** Local calendar date of a Date object as YYYY-MM-DD. */
export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Parse YYYY-MM-DD as a local date (no UTC shift). */
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

export function addMonths(iso: string, months: number): string {
  const d = parseISODate(iso)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toISODate(d)
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / DAY)
}

/** "Today", "Tomorrow", "Yesterday", "in 5 days", "3 days ago", or a date. */
export function relativeDay(iso: string, today: string): string {
  const n = daysBetween(today, iso)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  if (n > 1 && n <= 6) return `In ${n} days`
  if (n < -1 && n >= -13) return `${-n} days ago`
  return formatISODate(iso)
}

export function formatISODate(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  return parseISODate(iso).toLocaleDateString('en-MY', opts)
}

/** Monday-based start of the week containing `d`. */
export function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dow = (x.getDay() + 6) % 7
  x.setDate(x.getDate() - dow)
  return x
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

export function formatTime(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d
  return x.toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' })
}

/** Value for <input type="datetime-local"> from a Date. */
export function toLocalInputValue(d: Date): string {
  return `${toISODate(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function startOfMonthISO(today: string): string {
  return today.slice(0, 8) + '01'
}
