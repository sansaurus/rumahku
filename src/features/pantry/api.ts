import { supabase } from '@/lib/supabase'
import type { PantryItem } from '@/types/app'
import { createGroceryItem, fetchDefaultListId } from '@/features/groceries/api'
import type { GroceryCategory } from '@/features/groceries/categories'

export type PantryStorage = 'pantry' | 'fridge' | 'freezer' | 'cabinet' | 'other'

export interface PantryInput {
  name: string
  quantity: number
  unit: string | null
  category: GroceryCategory
  storage: PantryStorage
  expires_on: string | null
  notes: string | null
}

export async function fetchPantryItems(householdId: string): Promise<PantryItem[]> {
  const { data, error } = await supabase
    .from('pantry_items')
    .select('*')
    .eq('household_id', householdId)
    .order('expires_on', { ascending: true, nullsFirst: false })
    .order('name')
    .limit(1000)
  if (error) throw error
  return data ?? []
}

/** Items that expire on or before `until` (for the dashboard and reminders). */
export async function fetchExpiringPantryItems(householdId: string, until: string): Promise<PantryItem[]> {
  const { data, error } = await supabase
    .from('pantry_items')
    .select('*')
    .eq('household_id', householdId)
    .gt('quantity', 0)
    .lte('expires_on', until)
    .order('expires_on')
    .limit(50)
  if (error) throw error
  return data ?? []
}

export async function createPantryItem(householdId: string, input: PantryInput): Promise<PantryItem> {
  const { data, error } = await supabase
    .from('pantry_items')
    .insert({ household_id: householdId, ...input })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function updatePantryItem(id: string, patch: Partial<PantryInput>): Promise<PantryItem> {
  const { data, error } = await supabase.from('pantry_items').update(patch).eq('id', id).select('*').single()
  if (error) throw error
  return data
}

export async function deletePantryItem(id: string) {
  const { error } = await supabase.from('pantry_items').delete().eq('id', id)
  if (error) throw error
}

/** Put a pantry item on the household's default shopping list. */
export async function addPantryItemToShoppingList(householdId: string, item: PantryItem) {
  const listId = await fetchDefaultListId(householdId)
  await createGroceryItem(householdId, listId, {
    name: item.name,
    quantity: 1,
    unit: item.unit,
    category: item.category as GroceryCategory,
    notes: null,
  })
}
