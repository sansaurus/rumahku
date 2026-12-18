import { supabase } from '@/lib/supabase'
import type { HouseholdInvitation, HouseholdRole, MyInvitation } from '@/types/app'

export async function fetchHouseholdInvitations(householdId: string): Promise<HouseholdInvitation[]> {
  const { data, error } = await supabase
    .from('household_invitations')
    .select('*')
    .eq('household_id', householdId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data ?? []
}

export async function inviteMember(params: { householdId: string; email: string; role: Exclude<HouseholdRole, 'owner'>; message?: string }) {
  const { data, error } = await supabase.rpc('invite_household_member', {
    p_household_id: params.householdId,
    p_email: params.email.trim().toLowerCase(),
    p_role: params.role,
    p_message: params.message?.trim() || undefined,
  })
  if (error) throw error
  return data
}

export async function revokeInvitation(invitationId: string) {
  const { error } = await supabase.rpc('revoke_invitation', { p_invitation_id: invitationId })
  if (error) throw error
}

export async function fetchMyInvitations(): Promise<MyInvitation[]> {
  const { data, error } = await supabase.rpc('get_my_invitations')
  if (error) throw error
  return data ?? []
}

/** Returns the household id when accepted. */
export async function respondToInvitation(invitationId: string, accept: boolean): Promise<string | null> {
  const { data, error } = await supabase.rpc('respond_to_invitation', { p_invitation_id: invitationId, p_accept: accept })
  if (error) throw error
  return data ?? null
}

export function isExpired(inv: Pick<HouseholdInvitation, 'expires_at'>) {
  return new Date(inv.expires_at).getTime() <= Date.now()
}
