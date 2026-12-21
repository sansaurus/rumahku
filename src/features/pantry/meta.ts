import { Archive, Box, Refrigerator, Snowflake, Warehouse, type LucideIcon } from 'lucide-react'
import { daysBetween, formatISODate } from '@/lib/dates'
import type { PantryItem } from '@/types/app'
import type { PantryStorage } from './api'

/** Items expiring within this many days count as "expiring soon". */
export const EXPIRY_SOON_DAYS = 3

export const storageMeta: Record<PantryStorage, { label: string; icon: LucideIcon }> = {
  pantry: { label: 'Pantry', icon: Warehouse },
  fridge: { label: 'Fridge', icon: Refrigerator },
  freezer: { label: 'Freezer', icon: Snowflake },
  cabinet: { label: 'Cabinet', icon: Archive },
  other: { label: 'Other', icon: Box },
}

export type ExpiryState = 'expired' | 'soon' | 'ok' | 'none'

export function expiryState(item: Pick<PantryItem, 'expires_on'>, today: string): ExpiryState {
  if (!item.expires_on) return 'none'
  const d = daysBetween(today, item.expires_on)
  if (d < 0) return 'expired'
  if (d <= EXPIRY_SOON_DAYS) return 'soon'
  return 'ok'
}

export function expiryLabel(expiresOn: string, today: string): string {
  const d = daysBetween(today, expiresOn)
  if (d < -1) return `Expired ${-d} days ago`
  if (d === -1) return 'Expired yesterday'
  if (d === 0) return 'Expires today'
  if (d === 1) return 'Expires tomorrow'
  if (d < 14) return `Expires in ${d} days`
  return `Expires ${formatISODate(expiresOn, d > 300 ? undefined : { day: 'numeric', month: 'short' })}`
}
