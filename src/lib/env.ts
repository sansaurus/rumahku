/**
 * Runtime configuration read from Vite environment variables.
 * Only public values are allowed here — they are bundled into the browser.
 */

/** Accepts `https://ref.supabase.co`, `https://ref.supabase.co/` or `https://ref.supabase.co/rest/v1/`. */
export function normaliseSupabaseUrl(raw: string | undefined): string {
  if (!raw) return ''
  return raw
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/(rest|auth|realtime|storage)\/v1$/i, '')
}

const supabaseUrl = normaliseSupabaseUrl(import.meta.env.VITE_SUPABASE_URL)
const supabasePublishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()

export const env = {
  supabaseUrl,
  supabasePublishableKey,
  isConfigured: Boolean(supabaseUrl && supabasePublishableKey),
} as const
