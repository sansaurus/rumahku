const LOCALE = 'en-MY'

export function greetingFor(date = new Date()): string {
  const h = date.getHours()
  if (h < 5) return 'Good evening'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export function formatLongDate(date = new Date()): string {
  return date.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatDate(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value
  return d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value
  return d.toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export function formatRelative(value: string | Date, now = new Date()): string {
  const d = typeof value === 'string' ? new Date(value) : value
  const seconds = Math.round((d.getTime() - now.getTime()) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 45) return 'just now'
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), 'hour')
  if (abs < 86400 * 7) return rtf.format(Math.round(seconds / 86400), 'day')
  return formatDate(d)
}

export function formatQuantity(quantity: number, unit?: string | null): string {
  const q = Number.isInteger(quantity) ? String(quantity) : String(Number(quantity.toFixed(2)))
  return unit ? `${q} ${unit}` : q
}

/** Malaysian Ringgit, used by the Phase 4 finance module. */
export function formatCurrency(amount: number, currency = 'MYR'): string {
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).format(amount)
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function displayName(profile: { full_name?: string | null; email?: string | null } | null | undefined): string {
  if (!profile) return 'Someone'
  const name = profile.full_name?.trim()
  if (name) return name
  return profile.email?.split('@')[0] ?? 'Someone'
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name
}

export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}
