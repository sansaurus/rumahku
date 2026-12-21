import type { Database, Tables } from './database'

export type HouseholdRole = Database['public']['Enums']['household_role']
export type InvitationStatus = Database['public']['Enums']['invitation_status']

export type Profile = Tables<'profiles'>
export type Household = Tables<'households'>
export type HouseholdMemberRow = Tables<'household_members'>
export type GroceryItem = Tables<'grocery_items'>
export type GroceryList = Tables<'grocery_lists'>
export type ActivityLog = Tables<'household_activity_logs'>
/** Every column except code_hash, which the API does not expose. */
export type HouseholdInvitation = Omit<Tables<'household_invitations'>, 'code_hash'>

export type MemberProfile = Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'>

export type HouseholdMember = HouseholdMemberRow & {
  profile: MemberProfile | null
}

/** A household the current user belongs to, with their membership. */
export type MyHousehold = Household & {
  membership: Pick<HouseholdMemberRow, 'id' | 'role' | 'color' | 'joined_at'>
}

export type MyInvitation = Database['public']['Functions']['get_my_invitations']['Returns'][number]

// Phase 2 – daily household management
export type Chore = Tables<'chores'>
export type ChoreCompletion = Tables<'chore_completions'>
export type CalendarEvent = Tables<'calendar_events'>

// Phase 3 – home management
export type InventoryItem = Tables<'inventory_items'>
export type InventoryDocument = Tables<'inventory_documents'>
export type MaintenanceSchedule = Tables<'maintenance_schedules'>
export type MaintenanceRecord = Tables<'maintenance_records'>

// Phase 4 – money
export type Bill = Tables<'bills'>
export type BillPayment = Tables<'bill_payments'>
export type Expense = Tables<'expenses'>
export type ExpenseShare = Tables<'expense_shares'>
export type Settlement = Tables<'settlements'>
export type MemberBalance = Database['public']['Functions']['get_household_balances']['Returns'][number]

// Phase 5 – kitchen
export type PantryItem = Tables<'pantry_items'>
