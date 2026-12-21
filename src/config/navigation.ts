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
  description: string
}

export interface NavSection {
  label: string
  items: NavItem[]
}


export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Main',
    items: [
      { key: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard, description: 'Your household at a glance.' },
      {
        key: 'chores',
        label: 'Chores',
        path: '/chores',
        icon: ListChecks,
        description: 'Share the housework fairly with assignments, due dates and recurring schedules.',
      },
      { key: 'groceries', label: 'Groceries', path: '/groceries', icon: ShoppingBasket, description: 'One shared shopping list, updated live.' },
      {
        key: 'calendar',
        label: 'Calendar',
        path: '/calendar',
        icon: CalendarDays,
        description: 'A family calendar for appointments, activities and important dates.',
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
        description: 'Track food and consumables at home and never miss an expiry date.',
      },
      {
        key: 'inventory',
        label: 'Inventory',
        path: '/inventory',
        icon: Boxes,
        description: 'A record of everything you own — with photos, receipts and warranties.',
      },
      {
        key: 'maintenance',
        label: 'Maintenance',
        path: '/maintenance',
        icon: Wrench,
        description: 'Keep appliances in good shape with service schedules and history.',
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
        description: 'Never miss a due date for electricity, water, internet or rent.',
      },
      {
        key: 'expenses',
        label: 'Expenses',
        path: '/expenses',
        icon: Wallet,
        description: 'Split shared costs and see who owes whom at a glance.',
      },
    ],
  },
  {
    label: 'Settings',
    items: [
      { key: 'members', label: 'Household Members', path: '/members', icon: Users, description: 'Invite people and manage roles.' },
      { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, description: 'Your profile and household preferences.' },
    ],
  },
]

export const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items)

export function navItem(key: ModuleKey): NavItem {
  return ALL_NAV_ITEMS.find((i) => i.key === key)!
}

