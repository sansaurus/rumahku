import { supabase } from '@/lib/supabase'
import type { GroceryItem } from '@/types/app'
import type { GroceryCategory } from './categories'

export interface GroceryItemInput {
  name: string
  quantity: number
  unit: string | null
  category: GroceryCategory
  notes: string | null
}

export async function fetchGroceryItems(householdId: string): Promise<GroceryItem[]> {
  const { data, error } = await supabase
    .from('grocery_items')
    .select('*')
    .eq('household_id', householdId)
    .order('created_at', { ascending: false })
    .limit(1000)
  if (error) throw error
  return data ?? []
}

export async function fetchDefaultListId(householdId: string): Promise<string> {
  const { data, error } = await supabase
    .from('grocery_lists')
    .select('id')
    .eq('household_id', householdId)
    .eq('is_default', true)
    .single()
  if (error) throw error
  return data.id
}

export async function createGroceryItem(householdId: string, listId: string, input: GroceryItemInput): Promise<GroceryItem> {
  const { data, error } = await supabase
    .from('grocery_items')
    .insert({ household_id: householdId, list_id: listId, ...input })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function updateGroceryItem(id: string, patch: Partial<GroceryItemInput> & { is_purchased?: boolean }): Promise<GroceryItem> {
  const { data, error } = await supabase.from('grocery_items').update(patch).eq('id', id).select('*').single()
  if (error) throw error
  return data
}

export async function deleteGroceryItem(id: string) {
  const { error } = await supabase.from('grocery_items').delete().eq('id', id)
  if (error) throw error
}

export async function clearPurchasedItems(householdId: string): Promise<number> {
  const { data, error } = await supabase.rpc('clear_purchased_grocery_items', { p_household_id: householdId })
  if (error) throw error
  return data ?? 0
}
