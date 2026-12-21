import { supabase } from '@/lib/supabase'
import type { HouseholdInvitation, HouseholdRole, MyInvitation } from '@/types/app'

/** All columns the API exposes (code_hash is deliberately not readable). */
const INVITATION_COLUMNS =
  'id, household_id, email, role, status, message, invited_by, responded_by, created_at, responded_at, expires_at, failed_attempts'

/** Wrong codes allowed before an invitation locks (must match the database). */
export const MAX_CODE_ATTEMPTS = 5

export async function fetchHouseholdInvitations(householdId: string): Promise<HouseholdInvitation[]> {
  const { data, error } = await supabase
    .from('household_invitations')
    .select(INVITATION_COLUMNS)
    .eq('household_id', householdId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data ?? []
}

export interface CreatedInvitation {
  invitationId: string
  /** The one-time code, shown to the inviter once. */
  code: string
}

export async function inviteMember(params: {
  householdId: string
  email: string
  role: Exclude<HouseholdRole, 'owner'>
  message?: string
}): Promise<CreatedInvitation> {
  const { data, error } = await supabase.rpc('invite_household_member', {
    p_household_id: params.householdId,
    p_email: params.email.trim().toLowerCase(),
    p_role: params.role,
    p_message: params.message?.trim() || undefined,
  })
  if (error) throw error
  const row = data?.[0]
  if (!row) throw new Error('The invitation could not be created. Please try again.')
  return { invitationId: row.invitation_id, code: row.code }
}

/** Replaces a lost code. The old code stops working. */
export async function regenerateInvitationCode(invitationId: string): Promise<string> {
  const { data, error } = await supabase.rpc('regenerate_invitation_code', { p_invitation_id: invitationId })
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

export type AcceptResult =
  | { result: 'joined'; household_id: string }
  | { result: 'invalid_code'; attempts_left: number }
  | { result: 'locked' }

export async function acceptInvitation(invitationId: string, code: string): Promise<AcceptResult> {
  const { data, error } = await supabase.rpc('accept_invitation', {
    p_invitation_id: invitationId,
    p_code: normaliseInviteCode(code),
  })
  if (error) throw error
  return data as unknown as AcceptResult
}

export async function declineInvitation(invitationId: string) {
  const { error } = await supabase.rpc('decline_invitation', { p_invitation_id: invitationId })
  if (error) throw error
}

export function isExpired(inv: Pick<HouseholdInvitation, 'expires_at'>) {
  return new Date(inv.expires_at).getTime() <= Date.now()
}

export function isLocked(inv: Pick<HouseholdInvitation, 'status' | 'failed_attempts'>) {
  return inv.status === 'revoked' && inv.failed_attempts >= MAX_CODE_ATTEMPTS
}

/** "abcd efgh" / "ABCD-EFGH" → "ABCDEFGH" */
export function normaliseInviteCode(code: string) {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** "ABCDEFGH" → "ABCD-EFGH" for display */
export function formatInviteCode(code: string) {
  const c = normaliseInviteCode(code)
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c
}
