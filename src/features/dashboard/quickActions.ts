import { CalendarPlus, ListPlus, PackagePlus, ShoppingBasket, Wallet, type LucideIcon } from 'lucide-react'

export interface QuickAction {
  key: string
  label: string
  icon: LucideIcon
  /** Route that opens the module with its "add" form. */
  to: string
}

export const QUICK_ACTIONS: QuickAction[] = [
  { key: 'chore', label: 'Add chore', icon: ListPlus, to: '/chores?new=1' },
  { key: 'grocery', label: 'Add grocery item', icon: ShoppingBasket, to: '/groceries?new=1' },
  { key: 'expense', label: 'Add expense', icon: Wallet, to: '/expenses?new=1' },
  { key: 'event', label: 'Add calendar event', icon: CalendarPlus, to: '/calendar?new=1' },
  { key: 'inventory', label: 'Add inventory item', icon: PackagePlus, to: '/inventory?new=1' },
]
