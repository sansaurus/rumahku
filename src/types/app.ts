import type { Database, Tables } from './database'

export type HouseholdRole = Database['public']['Enums']['household_role']
export type InvitationStatus = Database['public']['Enums']['invitation_status']

export type Profile = Tables<'profiles'>
export type Household = Tables<'households'>
export type HouseholdMemberRow = Tables<'household_members'>
export type GroceryItem = Tables<'grocery_items'>
export type GroceryList = Tables<'grocery_lists'>
export type ActivityLog = Tables<'household_activity_logs'>
export type HouseholdInvitation = Tables<'household_invitations'>

export type MemberProfile = Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'>

export type HouseholdMember = HouseholdMemberRow & {
  profile: MemberProfile | null
}

/** A household the current user belongs to, with their membership. */
export type MyHousehold = Household & {
  membership: Pick<HouseholdMemberRow, 'id' | 'role' | 'color' | 'joined_at'>
}

export type MyInvitation = Database['public']['Functions']['get_my_invitations']['Returns'][number]
