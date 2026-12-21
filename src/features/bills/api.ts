import { supabase } from '@/lib/supabase'
import type { Bill, BillPayment } from '@/types/app'

export type BillCategory = 'electricity' | 'water' | 'internet' | 'rent' | 'mortgage' | 'phone' | 'gas' | 'tv' | 'insurance' | 'loan' | 'subscription' | 'other'
export type BillRecurrence = 'none' | 'monthly' | 'quarterly' | 'yearly'

export interface BillInput {
  name: string
  category: BillCategory
  amount: number
  due_date: string
  recurrence: BillRecurrence
  reference: string | null
  notes: string | null
}

export async function fetchBills(householdId: string): Promise<Bill[]> {
  const { data, error } = await supabase.from('bills').select('*').eq('household_id', householdId).order('due_date').limit(500)
  if (error) throw error
  return data ?? []
}

export async function fetchBillPayments(householdId: string, limit = 100): Promise<BillPayment[]> {
  const { data, error } = await supabase
    .from('bill_payments')
    .select('*')
    .eq('household_id', householdId)
    .order('paid_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data ?? []
}

export async function createBill(householdId: string, input: BillInput) {
  const { data, error } = await supabase.from('bills').insert({ household_id: householdId, ...input }).select('*').single()
  if (error) throw error
  return data
}

export async function updateBill(id: string, input: BillInput) {
  const { data, error } = await supabase.from('bills').update(input).eq('id', id).select('*').single()
  if (error) throw error
  return data
}

export async function deleteBill(id: string) {
  const { error } = await supabase.from('bills').delete().eq('id', id)
  if (error) throw error
}

export async function payBill(params: { billId: string; amount: number; paidOn: string; paidBy: string; splitWith: string[] | null }) {
  const { error } = await supabase.rpc('pay_bill', {
    p_bill_id: params.billId,
    p_amount: params.amount,
    p_paid_on: params.paidOn,
    p_paid_by: params.paidBy,
    p_split_with: params.splitWith ?? undefined,
  })
  if (error) throw error
}

export async function undoBillPayment(billId: string) {
  const { error } = await supabase.rpc('undo_bill_payment', { p_bill_id: billId })
  if (error) throw error
}
