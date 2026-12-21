import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CalendarDays, ListChecks, Mail, Receipt, Refrigerator, Wrench } from 'lucide-react'
import { DropdownMenu, EmptyState } from '@/components/ui'
import { ActivityItem } from '@/features/activity/ActivityItem'
import { useActivity } from '@/features/activity/useActivity'
import { useAuth } from '@/features/auth/auth-context'
import { buildReminders, useHouseholdDigest, type Reminder } from '@/features/dashboard/useHouseholdDigest'
import { useHousehold } from '@/features/households/household-context'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/dates'
import { useMyInvitations } from '@/features/invitations/useMyInvitations'
import { storage, STORAGE_KEYS } from '@/lib/storage'

const reminderIcons: Record<Reminder['kind'], typeof Bell> = {
  event: CalendarDays,
  chore: ListChecks,
  bill: Receipt,
  maintenance: Wrench,
  pantry: Refrigerator,
}

function readSeenReminders(): Set<string> {
  try {
    return new Set(JSON.parse(storage.get(STORAGE_KEYS.remindersSeen) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

/**
 * In-app notification centre: invitations addressed to you, reminders
 * (events, your chores, bills, maintenance, expiring food) and what other
 * members did recently. Push notifications are not implemented yet.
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

  const today = todayISO(active?.timezone)
  const digest = useHouseholdDigest('notifications', active?.id, today)
  const reminders = useMemo(() => buildReminders(digest.data, today, user?.id), [digest.data, today, user?.id])
  const [seenReminders, setSeenReminders] = useState(readSeenReminders)

  const fromOthers = useMemo(() => entries.filter((e) => e.actor_id !== user?.id), [entries, user?.id])
  const unread = invitations.length + reminders.filter((r) => !seenReminders.has(r.key)).length + fromOthers.filter((e) => e.created_at > seenAt).length

  function markSeen() {
    const now = new Date().toISOString()
    storage.set(STORAGE_KEYS.notificationsSeenAt, now)
    setSeenAt(now)
    const keys = reminders.map((r) => r.key)
    storage.set(STORAGE_KEYS.remindersSeen, JSON.stringify(keys))
    setSeenReminders(new Set(keys))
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
      {reminders.length > 0 && (
        <div className="mb-2 px-1">
          <p className="text-overline mb-1 px-2 text-muted">Reminders</p>
          <ul className="space-y-0.5">
            {reminders.slice(0, 6).map((r) => {
              const Icon = reminderIcons[r.kind]
              return (
                <li key={r.key}>
                  <Link to={r.to} data-close-menu className="flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-subtle">
                    <span className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg', r.urgent ? 'bg-danger-50 text-danger-600' : 'bg-accent-50 text-accent-700')}>
                      <Icon className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{r.title}</span>
                      <span className={cn('block text-xs', r.urgent ? 'font-medium text-danger-600' : 'text-ink-soft')}>{r.detail}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          {reminders.length > 6 && <p className="text-meta px-2 pt-1">+{reminders.length - 6} more</p>}
        </div>
      )}
      {fromOthers.length === 0 && invitations.length === 0 && reminders.length === 0 ? (
        <EmptyState compact icon={<Bell />} title="You're all caught up" description="Updates from your household members will appear here." />
      ) : fromOthers.length === 0 ? null : (
        <ul className="max-h-80 space-y-4 overflow-y-auto border-t border-line px-2.5 pb-2 pt-3">
          {fromOthers.slice(0, 8).map((e) => (
            <ActivityItem key={e.id} entry={e} compact />
          ))}
        </ul>
      )}
    </DropdownMenu>
  )
}
