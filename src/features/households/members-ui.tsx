import { Check } from 'lucide-react'
import { Avatar, Select } from '@/components/ui'
import { cn } from '@/lib/cn'
import { displayName } from '@/lib/format'
import type { HouseholdMember } from '@/types/app'
import { useActiveHousehold } from './household-context'

/** Display info for a user id: current member, or "Former member". */
export function useMemberInfo() {
  const { memberByUserId } = useActiveHousehold()
  return (userId: string | null | undefined) => {
    const m = memberByUserId(userId)
    return {
      member: m,
      name: m ? displayName(m.profile) : userId ? 'Former member' : 'Unassigned',
      color: m?.color ?? (userId ? '#B9BDB8' : null),
    }
  }
}

/** Small avatar + name. */
export function MemberLabel({ userId, size = 'xs', className, you }: { userId: string | null | undefined; size?: 'xs' | 'sm'; className?: string; you?: string | null }) {
  const info = useMemberInfo()(userId)
  if (!userId) return <span className={cn('text-meta', className)}>Unassigned</span>
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      <Avatar name={info.name} color={info.color} size={size} />
      <span className="truncate text-sm text-ink-soft">{you && userId === you ? 'You' : info.name}</span>
    </span>
  )
}

/** Single-member <select>. */
export function MemberSelect({
  label,
  value,
  onChange,
  allowNone,
  noneLabel = 'Anyone',
  hint,
  error,
}: {
  label: string
  value: string | null
  onChange: (id: string | null) => void
  allowNone?: boolean
  noneLabel?: string
  hint?: string
  error?: string | null
}) {
  const { members } = useActiveHousehold()
  const options = [
    ...(allowNone ? [{ value: '', label: noneLabel }] : []),
    ...members.map((m: HouseholdMember) => ({ value: m.user_id, label: displayName(m.profile) })),
  ]
  return <Select label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} options={options} hint={hint} error={error} />
}

/** Toggle chips for picking several members. */
export function MemberChips({ value, onChange, label }: { value: string[]; onChange: (ids: string[]) => void; label: string }) {
  const { members } = useActiveHousehold()
  return (
    <fieldset>
      <legend className="text-label text-ink">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {members.map((m) => {
          const on = value.includes(m.user_id)
          const name = displayName(m.profile)
          return (
            <button
              key={m.user_id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((v) => v !== m.user_id) : [...value, m.user_id])}
              className={cn(
                'inline-flex h-9 items-center gap-2 rounded-full border pl-1 pr-3 text-sm font-medium transition-colors',
                on ? 'border-sage-700 bg-sage-50 text-sage-900' : 'border-line-strong bg-surface text-ink-soft hover:bg-subtle',
              )}
            >
              <Avatar name={name} color={m.color} size="xs" />
              {name}
              {on && <Check className="size-3.5 text-sage-700" aria-hidden />}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
