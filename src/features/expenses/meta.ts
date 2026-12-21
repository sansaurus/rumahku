import { Building2, Bus, CircleDollarSign, GraduationCap, HeartPulse, Home, Plane, Popcorn, ShoppingCart, Utensils, Zap, type LucideIcon } from 'lucide-react'
import type { ExpenseCategory } from './api'

export const expenseCategories: Record<ExpenseCategory, { label: string; icon: LucideIcon }> = {
  groceries: { label: 'Groceries', icon: ShoppingCart },
  utilities: { label: 'Bills & utilities', icon: Zap },
  rent: { label: 'Rent & housing', icon: Building2 },
  dining: { label: 'Food & dining', icon: Utensils },
  transport: { label: 'Transport', icon: Bus },
  household: { label: 'Household', icon: Home },
  entertainment: { label: 'Entertainment', icon: Popcorn },
  health: { label: 'Health', icon: HeartPulse },
  education: { label: 'Education', icon: GraduationCap },
  travel: { label: 'Travel', icon: Plane },
  other: { label: 'Other', icon: CircleDollarSign },
}
