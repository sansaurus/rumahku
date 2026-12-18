import {
  Boxes,
  CalendarDays,
  LayoutDashboard,
  ListChecks,
  Receipt,
  Refrigerator,
  Settings,
  ShoppingBasket,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export type ModuleKey =
  | 'dashboard'
  | 'chores'
  | 'groceries'
  | 'calendar'
  | 'pantry'
  | 'inventory'
  | 'maintenance'
  | 'bills'
  | 'expenses'
  | 'members'
  | 'settings'

export interface NavItem {
  key: ModuleKey
  label: string
  path: string
  icon: LucideIcon
  /** Development phase in which the module ships. Items beyond the current phase show a "Soon" tag. */
  phase: number
  description: string
  highlights?: string[]
}

export interface NavSection {
  label: string
  items: NavItem[]
}

/** The phase that is currently built. Bump as phases ship. */
export const CURRENT_PHASE = 1

export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Main',
    items: [
      { key: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard, phase: 1, description: 'Your household at a glance.' },
      {
        key: 'chores',
        label: 'Chores',
        path: '/chores',
        icon: ListChecks,
        phase: 2,
        description: 'Share the housework fairly with assignments, due dates and recurring schedules.',
        highlights: ['Assign chores to members', 'Daily, weekly and monthly repeats', 'Priorities and overdue tracking', 'Completion history'],
      },
      { key: 'groceries', label: 'Groceries', path: '/groceries', icon: ShoppingBasket, phase: 1, description: 'One shared shopping list, updated live.' },
      {
        key: 'calendar',
        label: 'Calendar',
        path: '/calendar',
        icon: CalendarDays,
        phase: 2,
        description: 'A family calendar for appointments, activities and important dates.',
        highlights: ['Month, week and day views', 'Member colours', 'Event reminders', 'Upcoming events on the dashboard'],
      },
    ],
  },
  {
    label: 'Household',
    items: [
      {
        key: 'pantry',
        label: 'Pantry',
        path: '/pantry',
        icon: Refrigerator,
        phase: 5,
        description: 'Track food and consumables at home and never miss an expiry date.',
        highlights: ['Quantities and categories', 'Items nearing expiry', 'Expiry alerts', 'Quick restock to groceries'],
      },
      {
        key: 'inventory',
        label: 'Inventory',
        path: '/inventory',
        icon: Boxes,
        phase: 3,
        description: 'A record of everything you own — with photos, receipts and warranties.',
        highlights: ['Photos, brand and model', 'Receipts and warranty documents', 'Locations by room', 'Linked maintenance history'],
      },
      {
        key: 'maintenance',
        label: 'Maintenance',
        path: '/maintenance',
        icon: Wrench,
        phase: 3,
        description: 'Keep appliances in good shape with service schedules and history.',
        highlights: ['Recurring service schedules', 'Service costs and technicians', 'Upcoming and overdue reminders', 'Linked to inventory items'],
      },
    ],
  },
  {
    label: 'Finances',
    items: [
      {
        key: 'bills',
        label: 'Bills',
        path: '/bills',
        icon: Receipt,
        phase: 4,
        description: 'Never miss a due date for electricity, water, internet or rent.',
        highlights: ['Recurring bills', 'Paid and unpaid tracking', 'Upcoming and overdue bills', 'Amounts in RM'],
      },
      {
        key: 'expenses',
        label: 'Expenses',
        path: '/expenses',
        icon: Wallet,
        phase: 4,
        description: 'Split shared costs and see who owes whom at a glance.',
        highlights: ['Equal or custom splits', 'Automatic balances', 'Settle up records', 'Expense history'],
      },
    ],
  },
  {
    label: 'Settings',
    items: [
      { key: 'members', label: 'Household Members', path: '/members', icon: Users, phase: 1, description: 'Invite people and manage roles.' },
      { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, phase: 1, description: 'Your profile and household preferences.' },
    ],
  },
]

export const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items)

export function navItem(key: ModuleKey): NavItem {
  return ALL_NAV_ITEMS.find((i) => i.key === key)!
}

export const isAvailable = (item: NavItem) => item.phase <= CURRENT_PHASE
