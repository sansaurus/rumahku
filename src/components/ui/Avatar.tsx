import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'

const sizes = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-14 text-lg',
}

interface AvatarProps {
  name: string
  color?: string | null
  src?: string | null
  size?: keyof typeof sizes
  className?: string
}

export function Avatar({ name, color, src, size = 'sm', className }: AvatarProps) {
  const bg = color ?? '#789780'
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-white ring-2 ring-surface',
        sizes[size],
        className,
      )}
      style={{ backgroundColor: bg }}
      title={name}
      aria-hidden={src ? undefined : true}
    >
      {src ? <img src={src} alt={name} className="size-full object-cover" /> : initials(name)}
    </span>
  )
}

export function AvatarStack({ people, max = 4, size = 'sm' }: { people: Array<{ id: string; name: string; color?: string | null }>; max?: number; size?: keyof typeof sizes }) {
  const shown = people.slice(0, max)
  const extra = people.length - shown.length
  return (
    <div className="flex -space-x-2">
      {shown.map((p) => (
        <Avatar key={p.id} name={p.name} color={p.color} size={size} />
      ))}
      {extra > 0 && (
        <span className={cn('inline-flex items-center justify-center rounded-full bg-subtle font-semibold text-ink-soft ring-2 ring-surface', sizes[size])}>
          +{extra}
        </span>
      )}
    </div>
  )
}
