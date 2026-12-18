import { CalendarPlus, ListPlus, PackagePlus, ShoppingBasket, Wallet, type LucideIcon } from 'lucide-react'

export interface QuickAction {
  key: string
  label: string
  icon: LucideIcon
  /** Route to open; undefined while the module is not yet available. */
  to?: string
  phase: number
}

export const QUICK_ACTIONS: QuickAction[] = [
  { key: 'grocery', label: 'Add grocery item', icon: ShoppingBasket, to: '/groceries?new=1', phase: 1 },
  { key: 'chore', label: 'Add chore', icon: ListPlus, phase: 2 },
  { key: 'event', label: 'Add calendar event', icon: CalendarPlus, phase: 2 },
  { key: 'inventory', label: 'Add inventory item', icon: PackagePlus, phase: 3 },
  { key: 'expense', label: 'Add expense', icon: Wallet, phase: 4 },
]
