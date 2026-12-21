import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'

interface StatCardProps {
  label: string
  icon: ReactNode
  value?: ReactNode
  detail?: ReactNode
  to: string
  /** Colours the value, e.g. danger when something is overdue. */
  valueTone?: 'danger' | 'accent'
  accent?: 'sage' | 'accent'
  loading?: boolean
}

export function StatCard({ label, icon, value, detail, to, valueTone, accent = 'sage', loading }: StatCardProps) {
  return (
    <Link
      to={to}
      className="group flex flex-col rounded-card border border-line bg-surface p-4 shadow-card transition-colors hover:border-sage-200 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-label text-ink-soft">{label}</span>
        <span
          className={cn(
            'flex size-8 items-center justify-center rounded-lg [&_svg]:size-4',
            accent === 'accent' ? 'bg-accent-50 text-accent-700' : 'bg-sage-50 text-sage-700',
          )}
        >
          {icon}
        </span>
      </div>
      <>
          <p className={cn('mt-3 text-2xl font-semibold tabular-nums tracking-tight', valueTone === 'danger' ? 'text-danger-600' : valueTone === 'accent' ? 'text-accent-700' : 'text-ink', loading && 'animate-pulse text-line-strong')}>{loading ? '··' : value}</p>
          {detail && <p className="text-meta mt-1">{detail}</p>}
      </>
    </Link>
  )
}
