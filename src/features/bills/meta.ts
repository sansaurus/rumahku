import { CircleDollarSign, Droplets, Flame, Home, Landmark, Phone, Repeat, Shield, Tv, Wifi, Zap, type LucideIcon } from 'lucide-react'
import { addDays } from '@/lib/dates'
import type { Bill } from '@/types/app'
import type { BillCategory, BillRecurrence } from './api'

export const billCategories: Record<BillCategory, { label: string; icon: LucideIcon; color: string }> = {
  electricity: { label: 'Electricity', icon: Zap, color: 'text-accent-700 bg-accent-50' },
  water: { label: 'Water', icon: Droplets, color: 'text-info-500 bg-info-50' },
  internet: { label: 'Internet', icon: Wifi, color: 'text-sage-700 bg-sage-50' },
  rent: { label: 'Rent', icon: Home, color: 'text-sage-800 bg-sage-100' },
  mortgage: { label: 'Mortgage', icon: Landmark, color: 'text-sage-800 bg-sage-100' },
  phone: { label: 'Phone', icon: Phone, color: 'text-sage-700 bg-sage-50' },
  gas: { label: 'Gas', icon: Flame, color: 'text-accent-700 bg-accent-50' },
  tv: { label: 'TV & streaming', icon: Tv, color: 'text-sage-700 bg-sage-50' },
  insurance: { label: 'Insurance', icon: Shield, color: 'text-sage-700 bg-sage-50' },
  loan: { label: 'Loan', icon: Landmark, color: 'text-sage-700 bg-sage-50' },
  subscription: { label: 'Subscription', icon: Repeat, color: 'text-sage-700 bg-sage-50' },
  other: { label: 'Other', icon: CircleDollarSign, color: 'text-ink-soft bg-subtle' },
}

export const recurrenceLabels: Record<BillRecurrence, string> = {
  none: 'One-off',
  monthly: 'Monthly',
  quarterly: 'Every 3 months',
  yearly: 'Yearly',
}

export function isPaid(b: Bill) {
  return b.paid_at !== null
}

export type BillState = 'overdue' | 'soon' | 'upcoming' | 'paid'

export function billState(b: Bill, today: string): BillState {
  if (isPaid(b)) return 'paid'
  if (b.due_date < today) return 'overdue'
  if (b.due_date <= addDays(today, 7)) return 'soon'
  return 'upcoming'
}
