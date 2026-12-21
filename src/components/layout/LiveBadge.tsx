import { cn } from '@/lib/cn'
import type { LiveStatus } from '@/hooks/useLiveQuery'

export function LiveBadge({ status }: { status: LiveStatus }) {
  const label = status === 'live' ? 'Live' : status === 'connecting' ? 'Connecting…' : 'Offline'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
        status === 'live' ? 'bg-sage-50 text-sage-800' : status === 'offline' ? 'bg-danger-50 text-danger-600' : 'bg-subtle text-ink-soft',
      )}
      title={status === 'live' ? 'Changes from your household appear instantly' : 'Live updates paused — reconnecting'}
    >
      <span className={cn('size-1.5 rounded-full', status === 'live' ? 'animate-pulse bg-sage-600' : status === 'offline' ? 'bg-danger-500' : 'bg-muted')} />
      {label}
    </span>
  )
}
