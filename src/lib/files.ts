import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/** Private bucket; every path starts with "<household_id>/". */
export const FILES_BUCKET = 'household-files'
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
export const DOCUMENT_TYPES = [...IMAGE_TYPES, 'application/pdf']

export function validateFile(file: File, types: string[]): string | null {
  if (!types.includes(file.type)) return types.includes('application/pdf') ? 'Use a photo (JPG, PNG, WebP, HEIC) or a PDF.' : 'Use a JPG, PNG, WebP or HEIC photo.'
  if (file.size > MAX_FILE_BYTES) return 'Files can be up to 10 MB.'
  return null
}

function safeName(name: string) {
  const cleaned = name.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(-80)
  return cleaned || 'file'
}

export async function uploadHouseholdFile(householdId: string, folder: string, file: File): Promise<string> {
  const path = `${householdId}/${folder}/${crypto.randomUUID()}-${safeName(file.name)}`
  const { error } = await supabase.storage.from(FILES_BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return path
}

export async function removeHouseholdFiles(paths: string[]) {
  const list = paths.filter(Boolean)
  if (list.length === 0) return
  const { error } = await supabase.storage.from(FILES_BUCKET).remove(list)
  if (error) throw error
}

const cache = new Map<string, { url: string; until: number }>()

export async function signedUrl(path: string, download?: string): Promise<string> {
  const key = download ? `${path}#dl` : path
  const hit = cache.get(key)
  if (hit && hit.until > Date.now()) return hit.url
  const { data, error } = await supabase.storage.from(FILES_BUCKET).createSignedUrl(path, 3600, download ? { download } : undefined)
  if (error) throw error
  cache.set(key, { url: data.signedUrl, until: Date.now() + 50 * 60_000 })
  return data.signedUrl
}

/** Short-lived URL for a private file (null while loading or on error). */
export function useSignedUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    setUrl(null)
    if (path) signedUrl(path).then((u) => alive && setUrl(u)).catch(() => alive && setUrl(null))
    return () => {
      alive = false
    }
  }, [path])
  return url
}

export function formatBytes(n: number | null | undefined) {
  if (!n) return ''
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
