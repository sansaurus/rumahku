import { supabase } from '@/lib/supabase'
import type { ActivityLog } from '@/types/app'

export async function fetchActivity(householdId: string, limit = 20): Promise<ActivityLog[]> {
  const { data, error } = await supabase
    .from('household_activity_logs')
    .select('*')
    .eq('household_id', householdId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data ?? []
}
