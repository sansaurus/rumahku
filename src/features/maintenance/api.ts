import { supabase } from '@/lib/supabase'
import type { MaintenanceRecord, MaintenanceSchedule } from '@/types/app'

export interface ScheduleInput {
  inventory_item_id: string | null
  title: string
  description: string | null
  interval_months: number
  next_due_date: string
  remind_days_before: number
  is_active: boolean
}

export interface ServiceInput {
  schedule_id: string | null
  inventory_item_id: string | null
  title: string
  service_date: string
  cost: number | null
  technician_name: string | null
  technician_contact: string | null
  description: string | null
}

export async function fetchSchedules(householdId: string, itemId?: string): Promise<MaintenanceSchedule[]> {
  let q = supabase.from('maintenance_schedules').select('*').eq('household_id', householdId)
  if (itemId) q = q.eq('inventory_item_id', itemId)
  const { data, error } = await q.order('next_due_date').limit(500)
  if (error) throw error
  return data ?? []
}

export async function fetchRecords(householdId: string, opts: { itemId?: string; limit?: number } = {}): Promise<MaintenanceRecord[]> {
  let q = supabase.from('maintenance_records').select('*').eq('household_id', householdId)
  if (opts.itemId) q = q.eq('inventory_item_id', opts.itemId)
  const { data, error } = await q.order('service_date', { ascending: false }).order('created_at', { ascending: false }).limit(opts.limit ?? 200)
  if (error) throw error
  return data ?? []
}

export async function createSchedule(householdId: string, input: ScheduleInput) {
  const { data, error } = await supabase.from('maintenance_schedules').insert({ household_id: householdId, ...input }).select('*').single()
  if (error) throw error
  return data
}

export async function updateSchedule(id: string, input: Partial<ScheduleInput>) {
  const { data, error } = await supabase.from('maintenance_schedules').update(input).eq('id', id).select('*').single()
  if (error) throw error
  return data
}

export async function deleteSchedule(id: string) {
  const { error } = await supabase.from('maintenance_schedules').delete().eq('id', id)
  if (error) throw error
}

export async function logService(householdId: string, input: ServiceInput) {
  const { data, error } = await supabase.from('maintenance_records').insert({ household_id: householdId, ...input }).select('*').single()
  if (error) throw error
  return data
}

export async function updateRecord(id: string, input: Partial<Omit<ServiceInput, 'schedule_id' | 'inventory_item_id'>>) {
  const { data, error } = await supabase.from('maintenance_records').update(input).eq('id', id).select('*').single()
  if (error) throw error
  return data
}

export async function deleteRecord(id: string) {
  const { error } = await supabase.from('maintenance_records').delete().eq('id', id)
  if (error) throw error
}
