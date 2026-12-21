import { supabase } from '@/lib/supabase'
import { removeHouseholdFiles, uploadHouseholdFile } from '@/lib/files'
import type { InventoryDocument, InventoryItem } from '@/types/app'

export type InventoryCategory = 'appliance' | 'electronics' | 'furniture' | 'kitchen' | 'tools' | 'vehicle' | 'outdoor' | 'other'
export type DocumentKind = 'receipt' | 'warranty' | 'manual' | 'other'

export interface InventoryInput {
  name: string
  category: InventoryCategory
  brand: string | null
  model: string | null
  serial_number: string | null
  location: string | null
  purchase_date: string | null
  purchase_price: number | null
  warranty_expires_on: string | null
  notes: string | null
  photo_path?: string | null
}

export async function fetchInventory(householdId: string): Promise<InventoryItem[]> {
  const { data, error } = await supabase.from('inventory_items').select('*').eq('household_id', householdId).order('name').limit(1000)
  if (error) throw error
  return data ?? []
}

export async function fetchInventoryItem(id: string): Promise<InventoryItem | null> {
  const { data, error } = await supabase.from('inventory_items').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export async function createInventoryItem(householdId: string, input: InventoryInput): Promise<InventoryItem> {
  const { data, error } = await supabase.from('inventory_items').insert({ household_id: householdId, ...input }).select('*').single()
  if (error) throw error
  return data
}

export async function updateInventoryItem(id: string, input: Partial<InventoryInput>): Promise<InventoryItem> {
  const { data, error } = await supabase.from('inventory_items').update(input).eq('id', id).select('*').single()
  if (error) throw error
  return data
}

/** Deletes the item, its document records and its files. */
export async function deleteInventoryItem(item: InventoryItem) {
  const docs = await fetchDocuments(item.id)
  const { error } = await supabase.from('inventory_items').delete().eq('id', item.id)
  if (error) throw error
  await removeHouseholdFiles([item.photo_path ?? '', ...docs.map((d) => d.file_path)]).catch(() => undefined)
}

export async function uploadItemPhoto(householdId: string, file: File) {
  return uploadHouseholdFile(householdId, 'inventory/photos', file)
}

export async function fetchDocuments(itemId: string): Promise<InventoryDocument[]> {
  const { data, error } = await supabase.from('inventory_documents').select('*').eq('item_id', itemId).order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function addDocument(householdId: string, itemId: string, kind: DocumentKind, file: File): Promise<InventoryDocument> {
  const path = await uploadHouseholdFile(householdId, `inventory/${itemId}`, file)
  const { data, error } = await supabase
    .from('inventory_documents')
    .insert({ household_id: householdId, item_id: itemId, kind, file_path: path, file_name: file.name.slice(0, 200), mime_type: file.type, size_bytes: file.size })
    .select('*')
    .single()
  if (error) {
    await removeHouseholdFiles([path]).catch(() => undefined)
    throw error
  }
  return data
}

export async function deleteDocument(doc: InventoryDocument) {
  const { error } = await supabase.from('inventory_documents').delete().eq('id', doc.id)
  if (error) throw error
  await removeHouseholdFiles([doc.file_path]).catch(() => undefined)
}

/** Create or update an item, uploading/removing its photo as needed. */
export async function saveInventoryItem(householdId: string, existing: InventoryItem | null, input: InventoryInput, photo: File | null | undefined) {
  let photoPath = existing?.photo_path ?? null
  let uploaded: string | null = null
  if (photo) {
    uploaded = await uploadItemPhoto(householdId, photo)
    photoPath = uploaded
  } else if (photo === null) {
    photoPath = null
  }
  try {
    const saved = existing
      ? await updateInventoryItem(existing.id, { ...input, photo_path: photoPath })
      : await createInventoryItem(householdId, { ...input, photo_path: photoPath })
    if (existing?.photo_path && existing.photo_path !== photoPath) await removeHouseholdFiles([existing.photo_path]).catch(() => undefined)
    return saved
  } catch (e) {
    if (uploaded) await removeHouseholdFiles([uploaded]).catch(() => undefined)
    throw e
  }
}
