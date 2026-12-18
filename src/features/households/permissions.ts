import type { HouseholdRole } from '@/types/app'

/**
 * UI-side mirror of the database rules, used only to show/hide controls.
 * The database (RLS + RPC checks) is the source of truth.
 */
export const roleLabels: Record<HouseholdRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
}

export const roleDescriptions: Record<HouseholdRole, string> = {
  owner: 'Full control, including deleting the household and managing roles.',
  admin: 'Can invite members, remove members and edit household details.',
  member: 'Can view and update shared household lists and records.',
}

export function permissionsFor(role: HouseholdRole | null | undefined) {
  const isOwner = role === 'owner'
  const isAdmin = role === 'admin'
  return {
    canInvite: isOwner || isAdmin,
    canInviteAdmins: isOwner,
    canManageRoles: isOwner,
    canEditHousehold: isOwner || isAdmin,
    canDeleteHousehold: isOwner,
    canRemove(targetRole: HouseholdRole) {
      if (targetRole === 'owner') return false
      if (isOwner) return true
      return isAdmin && targetRole === 'member'
    },
  }
}

export type Permissions = ReturnType<typeof permissionsFor>
