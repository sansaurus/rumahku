import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type BadgeTone = 'neutral' | 'sage' | 'accent' | 'danger' | 'info' | 'dark'

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-subtle text-ink-soft ring-line',
  sage: 'bg-sage-50 text-sage-800 ring-sage-200',
  accent: 'bg-accent-50 text-accent-700 ring-accent-200',
  danger: 'bg-danger-50 text-danger-600 ring-danger-500/25',
  info: 'bg-info-50 text-info-500 ring-info-500/25',
  dark: 'bg-sage-800 text-white ring-sage-800',
}

export function Badge({ tone = 'neutral', children, className, dot }: { tone?: BadgeTone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ring-1 ring-inset',
        tones[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  )
}
