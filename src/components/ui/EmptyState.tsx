import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
  className?: string
  compact?: boolean
  /** Render the title as a heading (e.g. h1 on full-page states). */
  titleAs?: 'p' | 'h1' | 'h2' | 'h3'
}

export function EmptyState({ icon, title, description, action, className, compact, titleAs: Title = 'p' }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'px-4 py-6' : 'px-6 py-12', className)}>
      <span
        className={cn(
          'mb-3 flex items-center justify-center rounded-2xl bg-sage-50 text-sage-600 ring-1 ring-inset ring-sage-100',
          compact ? 'size-10 [&_svg]:size-5' : 'size-14 [&_svg]:size-6',
        )}
      >
        {icon}
      </span>
      <Title className={cn('font-semibold text-ink', compact ? 'text-sm' : 'text-[15px]')}>{title}</Title>
      {description && <p className={cn('mt-1 max-w-sm text-ink-soft', compact ? 'text-xs' : 'text-sm')}>{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
