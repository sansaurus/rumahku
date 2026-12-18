import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { env } from './env'

/**
 * The single Supabase client used across the app.
 * Uses the publishable (public) key only; all authorisation is enforced by
 * Row Level Security in the database.
 */
export const supabase = createClient<Database>(
  env.supabaseUrl || 'http://localhost:54321',
  env.supabasePublishableKey || 'missing-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storageKey: 'rumahku-auth',
    },
    realtime: {
      params: { eventsPerSecond: 10 },
    },
  },
)
