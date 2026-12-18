import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Mail } from 'lucide-react'
import { DropdownMenu, EmptyState } from '@/components/ui'
import { ActivityItem } from '@/features/activity/ActivityItem'
import { useActivity } from '@/features/activity/useActivity'
import { useAuth } from '@/features/auth/auth-context'
import { useHousehold } from '@/features/households/household-context'
import { useMyInvitations } from '@/features/invitations/useMyInvitations'
import { storage, STORAGE_KEYS } from '@/lib/storage'

/**
 * Phase 1 notification centre: invitations addressed to you plus what other
 * members did recently. Phase 5 adds a persisted notifications table and push.
 */
export function NotificationCenter() {
  const { user } = useAuth()
  const { active } = useHousehold()
  const { invitations } = useMyInvitations()
  const { entries } = useActivity(active?.id, 12)
  const [seenAt, setSeenAt] = useState(() => {
    const stored = storage.get(STORAGE_KEYS.notificationsSeenAt)
    if (stored) return stored
    // First visit on this device: only count what happens from now on.
    const now = new Date().toISOString()
    storage.set(STORAGE_KEYS.notificationsSeenAt, now)
    return now
  })

  const fromOthers = useMemo(() => entries.filter((e) => e.actor_id !== user?.id), [entries, user?.id])
  const unread = invitations.length + fromOthers.filter((e) => e.created_at > seenAt).length

  function markSeen() {
    const now = new Date().toISOString()
    storage.set(STORAGE_KEYS.notificationsSeenAt, now)
    setSeenAt(now)
  }

  return (
    <DropdownMenu
      width="w-[min(22rem,calc(100vw-2rem))]"
      label="Notifications"
      trigger={({ toggle, open, ...aria }) => (
        <button
          type="button"
          {...aria}
          onClick={() => {
            if (!open) markSeen()
            toggle()
          }}
          className="relative flex size-10 items-center justify-center rounded-control text-ink-soft hover:bg-subtle hover:text-ink"
          aria-label={unread > 0 ? `Notifications, ${unread} new` : 'Notifications'}
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-accent-400 px-1 text-[10px] font-bold leading-4 text-ink ring-2 ring-canvas">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      )}
    >
      <div className="px-2.5 pb-2 pt-1.5">
        <p className="text-card-title">Notifications</p>
      </div>
      {invitations.length > 0 && (
        <div className="mb-2 space-y-1.5 px-1">
          {invitations.map((inv) => (
            <Link
              key={inv.id}
              to="/invitations"
              data-close-menu
              className="flex items-start gap-3 rounded-lg bg-accent-50 px-3 py-2.5 hover:bg-accent-100"
            >
              <Mail className="mt-0.5 size-4 shrink-0 text-accent-700" />
              <span className="text-sm text-ink">
                <span className="font-semibold">{inv.invited_by_name}</span> invited you to join <span className="font-semibold">{inv.household_name}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
      {fromOthers.length === 0 && invitations.length === 0 ? (
        <EmptyState compact icon={<Bell />} title="You're all caught up" description="Updates from your household members will appear here." />
      ) : (
        <ul className="max-h-80 space-y-4 overflow-y-auto px-2.5 py-2">
          {fromOthers.slice(0, 8).map((e) => (
            <ActivityItem key={e.id} entry={e} compact />
          ))}
        </ul>
      )}
    </DropdownMenu>
  )
}
