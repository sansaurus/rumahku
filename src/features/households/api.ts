import { supabase } from '@/lib/supabase'
import type { HouseholdMember, HouseholdRole, MyHousehold } from '@/types/app'

export async function fetchMyHouseholds(userId: string): Promise<MyHousehold[]> {
  const { data, error } = await supabase
    .from('household_members')
    .select('id, role, color, joined_at, household:households(*)')
    .eq('user_id', userId)
    .order('joined_at', { ascending: true })
  if (error) throw error
  return (data ?? [])
    .filter((row) => row.household)
    .map((row) => ({
      ...row.household!,
      membership: { id: row.id, role: row.role, color: row.color, joined_at: row.joined_at },
    }))
}

export async function fetchMembers(householdId: string): Promise<HouseholdMember[]> {
  const { data, error } = await supabase
    .from('household_members')
    .select('*, profile:profiles(id, full_name, email, avatar_url)')
    .eq('household_id', householdId)
    .order('joined_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function createHousehold(name: string, description?: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_household', {
    p_name: name.trim(),
    p_description: description?.trim() || undefined,
  })
  if (error) throw error
  return data
}

export async function updateHousehold(householdId: string, patch: { name?: string; description?: string | null }) {
  const { data, error } = await supabase.from('households').update(patch).eq('id', householdId).select('id')
  if (error) throw error
  if (!data || data.length === 0) throw new Error('You do not have permission to edit this household.')
}

export async function deleteHousehold(householdId: string) {
  const { data, error } = await supabase.from('households').delete().eq('id', householdId).select('id')
  if (error) throw error
  if (!data || data.length === 0) throw new Error('Only the household owner can delete the household.')
}

export async function updateMemberRole(memberId: string, role: Exclude<HouseholdRole, 'owner'>) {
  const { error } = await supabase.rpc('update_member_role', { p_member_id: memberId, p_role: role })
  if (error) throw error
}

export async function transferOwnership(memberId: string) {
  const { error } = await supabase.rpc('transfer_household_ownership', { p_member_id: memberId })
  if (error) throw error
}

/** Removes another member, or leaves the household when given your own membership id. */
export async function removeMember(memberId: string) {
  const { error } = await supabase.rpc('remove_household_member', { p_member_id: memberId })
  if (error) throw error
}

export async function updateMyColor(memberId: string, color: string) {
  const { error } = await supabase.from('household_members').update({ color }).eq('id', memberId)
  if (error) throw error
}
