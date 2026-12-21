import { supabase } from '@/lib/supabase'
import type { Chore, ChoreCompletion } from '@/types/app'

export type ChorePriority = 'low' | 'medium' | 'high'
export type ChoreRecurrence = 'none' | 'daily' | 'weekly' | 'monthly'

export interface ChoreInput {
  title: string
  description: string | null
  assigned_to: string | null
  priority: ChorePriority
  recurrence: ChoreRecurrence
  recurrence_interval: number
  due_date: string | null
}

export async function fetchChores(householdId: string): Promise<Chore[]> {
  const { data, error } = await supabase.from('chores').select('*').eq('household_id', householdId).order('due_date', { ascending: true, nullsFirst: false }).limit(500)
  if (error) throw error
  return data ?? []
}

export async function fetchChoreCompletions(householdId: string, limit = 60): Promise<ChoreCompletion[]> {
  const { data, error } = await supabase
    .from('chore_completions')
    .select('*')
    .eq('household_id', householdId)
    .order('completed_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data ?? []
}

export async function createChore(householdId: string, input: ChoreInput): Promise<Chore> {
  const { data, error } = await supabase.from('chores').insert({ household_id: householdId, ...input }).select('*').single()
  if (error) throw error
  return data
}

export async function updateChore(id: string, input: Partial<ChoreInput>): Promise<Chore> {
  const { data, error } = await supabase.from('chores').update(input).eq('id', id).select('*').single()
  if (error) throw error
  return data
}

export async function deleteChore(id: string) {
  const { error } = await supabase.from('chores').delete().eq('id', id)
  if (error) throw error
}

/** Returns the next due date for recurring chores, null for one-off. */
export async function completeChore(id: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('complete_chore', { p_chore_id: id })
  if (error) throw error
  return data ?? null
}

export async function undoChoreCompletion(id: string) {
  const { error } = await supabase.rpc('undo_chore_completion', { p_chore_id: id })
  if (error) throw error
}
