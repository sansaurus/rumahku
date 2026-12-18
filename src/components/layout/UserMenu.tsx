import { useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Mail, Settings, UserRound } from 'lucide-react'
import { Avatar, DropdownMenu, useToast } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useHousehold } from '@/features/households/household-context'
import { displayName } from '@/lib/format'
import { getErrorMessage } from '@/lib/errors'

export function UserMenu() {
  const { user, profile, signOut } = useAuth()
  const { active } = useHousehold()
  const navigate = useNavigate()
  const toast = useToast()
  const name = displayName(profile ?? { full_name: user?.user_metadata?.full_name as string | undefined, email: user?.email })

  return (
    <DropdownMenu
      width="w-64"
      label="Account"
      trigger={({ toggle, ...aria }) => (
        <button type="button" onClick={toggle} {...aria} className="flex h-10 items-center gap-2 rounded-control pl-1 pr-1.5 hover:bg-subtle sm:pr-2">
          <Avatar name={name} color={active?.membership.color} size="sm" />
          <span className="hidden max-w-[8rem] truncate text-sm font-semibold text-ink xl:block">{name}</span>
          <ChevronDown className="hidden size-4 text-muted sm:block" />
          <span className="sr-only">Open account menu</span>
        </button>
      )}
      header={
        <div className="mb-1 border-b border-line px-2.5 pb-3 pt-1.5">
          <p className="truncate text-sm font-semibold text-ink">{name}</p>
          <p className="truncate text-xs text-muted">{user?.email}</p>
        </div>
      }
      items={[
        { key: 'profile', label: 'Profile', icon: <UserRound />, onSelect: () => navigate('/settings#profile') },
        { key: 'settings', label: 'Household settings', icon: <Settings />, onSelect: () => navigate('/settings#household') },
        { key: 'invites', label: 'Invitations', icon: <Mail />, onSelect: () => navigate('/invitations') },
        {
          key: 'signout',
          label: 'Sign out',
          icon: <LogOut />,
          tone: 'danger',
          onSelect: async () => {
            try {
              await signOut()
              navigate('/login', { replace: true })
            } catch (e) {
              toast.error('Could not sign out', getErrorMessage(e))
            }
          },
        },
      ]}
    />
  )
}
