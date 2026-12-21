import { supabase } from '@/lib/supabase'
import type { Expense, ExpenseShare, MemberBalance, Settlement } from '@/types/app'

export type ExpenseCategory = 'groceries' | 'utilities' | 'rent' | 'dining' | 'transport' | 'household' | 'entertainment' | 'health' | 'education' | 'travel' | 'other'
export type ExpenseWithShares = Expense & { expense_shares: Pick<ExpenseShare, 'user_id' | 'amount'>[] }

export async function fetchExpenses(householdId: string, from?: string, to?: string): Promise<ExpenseWithShares[]> {
  let q = supabase.from('expenses').select('*, expense_shares(user_id, amount)').eq('household_id', householdId)
  if (from) q = q.gte('spent_on', from)
  if (to) q = q.lt('spent_on', to)
  const { data, error } = await q.order('spent_on', { ascending: false }).order('created_at', { ascending: false }).limit(500)
  if (error) throw error
  return (data ?? []) as ExpenseWithShares[]
}

export async function fetchSettlements(householdId: string, from?: string, to?: string): Promise<Settlement[]> {
  let q = supabase.from('settlements').select('*').eq('household_id', householdId)
  if (from) q = q.gte('settled_on', from)
  if (to) q = q.lt('settled_on', to)
  const { data, error } = await q.order('settled_on', { ascending: false }).limit(200)
  if (error) throw error
  return data ?? []
}

export async function fetchBalances(householdId: string): Promise<MemberBalance[]> {
  const { data, error } = await supabase.rpc('get_household_balances', { p_household_id: householdId })
  if (error) throw error
  return data ?? []
}

export interface ExpenseInput {
  description: string
  amount: number
  paidBy: string
  spentOn: string
  category: ExpenseCategory
  notes: string | null
  splitMethod: 'equal' | 'custom'
  participants: string[]
  customAmounts: number[] | null
}

export async function saveExpense(householdId: string, input: ExpenseInput, expenseId?: string): Promise<string> {
  const { data, error } = await supabase.rpc('save_expense', {
    p_household_id: householdId,
    p_description: input.description,
    p_amount: input.amount,
    p_paid_by: input.paidBy,
    p_spent_on: input.spentOn,
    p_participants: input.participants,
    p_split_method: input.splitMethod,
    p_custom_amounts: input.customAmounts ?? undefined,
    p_category: input.category,
    p_notes: input.notes ?? undefined,
    p_expense_id: expenseId,
  })
  if (error) throw error
  return data
}

export async function deleteExpense(id: string) {
  const { data, error } = await supabase.from('expenses').delete().eq('id', id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Only the person who added or paid this expense, or an admin, can delete it.')
}

export async function addSettlement(householdId: string, s: { from: string; to: string; amount: number; settledOn: string; note: string | null }) {
  const { error } = await supabase
    .from('settlements')
    .insert({ household_id: householdId, from_user: s.from, to_user: s.to, amount: s.amount, settled_on: s.settledOn, note: s.note })
  if (error) throw error
}

export async function deleteSettlement(id: string) {
  const { data, error } = await supabase.from('settlements').delete().eq('id', id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Only the person who recorded this repayment, or an admin, can delete it.')
}

export interface Debt {
  from: string
  to: string
  amount: number
}

/** Fewest repayments that settle everyone (greedy, exact to the sen). */
export function simplifyDebts(balances: Pick<MemberBalance, 'user_id' | 'net'>[]): Debt[] {
  const owed = balances.map((b) => ({ id: b.user_id, c: Math.round(Number(b.net) * 100) })).filter((b) => b.c > 0).sort((a, b) => b.c - a.c)
  const owes = balances.map((b) => ({ id: b.user_id, c: -Math.round(Number(b.net) * 100) })).filter((b) => b.c > 0).sort((a, b) => b.c - a.c)
  const out: Debt[] = []
  let i = 0
  let j = 0
  while (i < owes.length && j < owed.length) {
    const pay = Math.min(owes[i].c, owed[j].c)
    if (pay > 0) out.push({ from: owes[i].id, to: owed[j].id, amount: pay / 100 })
    owes[i].c -= pay
    owed[j].c -= pay
    if (owes[i].c === 0) i++
    if (owed[j].c === 0) j++
  }
  return out
}

/** Equal split exactly like the database: extra sen go to the first people. */
export function equalShares(amount: number, n: number): number[] {
  if (n <= 0) return []
  const cents = Math.round(amount * 100)
  const base = Math.floor(cents / n)
  const extra = cents - base * n
  return Array.from({ length: n }, (_, i) => (base + (i < extra ? 1 : 0)) / 100)
}
