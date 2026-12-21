import { cn } from '@/lib/cn'

/** Compact number tile used at the top of module pages. */
export function StatTile({ label, value, tone = 'neutral' }: { label: string; value: string | number; tone?: 'danger' | 'accent' | 'sage' | 'neutral' }) {
  // Show a currency prefix ("RM") small so amounts fit three tiles across a phone.
  const text = String(value)
  const money = /^RM\s/.exec(text)
  const amount = money ? text.slice(money[0].length) : text
  return (
    <div className="min-w-0 rounded-card border border-line bg-surface px-3 py-3 shadow-card sm:px-4">
      <p className="text-meta truncate">{label}</p>
      <p
        className={cn(
          'mt-1 truncate font-bold tabular-nums',
          amount.length > 7 ? 'text-[15px] sm:text-2xl' : amount.length > 4 ? 'text-base sm:text-2xl' : 'text-xl sm:text-2xl',
          tone === 'danger' ? 'text-danger-600' : tone === 'accent' ? 'text-accent-700' : tone === 'sage' ? 'text-sage-800' : 'text-ink',
        )}
        title={text}
      >
        {money && <span className="mr-0.5 text-[11px] font-semibold sm:text-sm">RM</span>}
        {amount}
      </p>
    </div>
  )
}
