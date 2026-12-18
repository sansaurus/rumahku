import { Avatar } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useHousehold } from '@/features/households/household-context'
import { cn } from '@/lib/cn'
import { displayName, formatDateTime, formatRelative } from '@/lib/format'
import type { ActivityLog } from '@/types/app'
import { describeActivity } from './describe'

const toneClass = {
  sage: 'bg-sage-100 text-sage-800',
  accent: 'bg-accent-100 text-accent-700',
  neutral: 'bg-subtle text-ink-soft',
  danger: 'bg-danger-50 text-danger-500',
}

export function ActivityItem({ entry, compact }: { entry: ActivityLog; compact?: boolean }) {
  const { user } = useAuth()
  const { memberByUserId } = useHousehold()
  const member = memberByUserId(entry.actor_id)
  const metaName = (entry.metadata as { actor_name?: string } | null)?.actor_name
  const actorName = entry.actor_id && entry.actor_id === user?.id ? 'You' : member ? displayName(member.profile) : metaName || 'Someone'
  const d = describeActivity(entry)
  const Icon = d.icon

  return (
    <li className="flex items-start gap-3">
      <div className="relative shrink-0">
        <Avatar name={member ? displayName(member.profile) : actorName} color={member?.color ?? '#B8BEB9'} size={compact ? 'sm' : 'md'} />
        <span className={cn('absolute -bottom-1 -right-1 flex size-[18px] items-center justify-center rounded-full ring-2 ring-surface', toneClass[d.tone])}>
          <Icon className="size-2.5" strokeWidth={2.5} />
        </span>
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm leading-snug text-ink-soft">
          {!d.standalone && <span className="font-semibold text-ink">{actorName} </span>}
          {d.text}
        </p>
        <time dateTime={entry.created_at} title={formatDateTime(entry.created_at)} className="text-meta mt-0.5 block">
          {formatRelative(entry.created_at)}
        </time>
      </div>
    </li>
  )
}
