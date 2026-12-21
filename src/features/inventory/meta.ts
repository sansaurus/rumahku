import { Armchair, Car, CookingPot, Hammer, Package, Refrigerator, Trees, Tv, type LucideIcon } from 'lucide-react'
import { daysBetween } from '@/lib/dates'
import type { DocumentKind, InventoryCategory } from './api'

export const inventoryCategories: Record<InventoryCategory, { label: string; icon: LucideIcon }> = {
  appliance: { label: 'Appliance', icon: Refrigerator },
  electronics: { label: 'Electronics', icon: Tv },
  furniture: { label: 'Furniture', icon: Armchair },
  kitchen: { label: 'Kitchenware', icon: CookingPot },
  tools: { label: 'Tools', icon: Hammer },
  vehicle: { label: 'Vehicle', icon: Car },
  outdoor: { label: 'Outdoor & garden', icon: Trees },
  other: { label: 'Other', icon: Package },
}

export const SUGGESTED_LOCATIONS = ['Living room', 'Kitchen', 'Master bedroom', 'Bedroom', 'Bathroom', 'Dining room', 'Store room', 'Laundry area', 'Garage', 'Balcony', 'Garden']

export const documentKinds: Record<DocumentKind, string> = {
  receipt: 'Receipt',
  warranty: 'Warranty',
  manual: 'Manual',
  other: 'Other',
}

export type WarrantyState = { tone: 'sage' | 'accent' | 'neutral'; label: string } | null

export function warrantyState(expires: string | null, today: string): WarrantyState {
  if (!expires) return null
  const n = daysBetween(today, expires)
  if (n < 0) return { tone: 'neutral', label: 'Warranty expired' }
  if (n <= 60) return { tone: 'accent', label: n === 0 ? 'Warranty ends today' : `Warranty ends in ${n} days` }
  return { tone: 'sage', label: 'Under warranty' }
}
