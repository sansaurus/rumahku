import { useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { PartyPopper, X } from 'lucide-react'
import { Button, CheckCircle } from '@/components/ui'
import { cn } from '@/lib/cn'
import { formatQuantity } from '@/lib/format'
import type { GroceryItem } from '@/types/app'
import { categoryMeta, GROCERY_CATEGORIES, type GroceryCategory } from './categories'

interface Props {
  open: boolean
  items: GroceryItem[]
  /** ids that were unpurchased when the shopping trip started */
  tripIds: string[]
  onToggle: (item: GroceryItem, purchased: boolean) => void
  onClose: () => void
}

/** Distraction-free, large-target checklist for use in the shop. */
export function ShoppingMode({ open, items, tripIds, onToggle, onClose }: Props) {
  useEffect(() => {
    if (!open) return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  // Items for this trip: those on the list when the trip started, plus anything added live since.
  const tripItems = useMemo(() => items.filter((i) => tripIds.includes(i.id) || !i.is_purchased), [items, tripIds])
  const done = tripItems.filter((i) => i.is_purchased).length
  const groups = useMemo(() => {
    const map = new Map<GroceryCategory, GroceryItem[]>()
    for (const i of tripItems) {
      const c = (i.category as GroceryCategory) ?? 'other'
      map.set(c, [...(map.get(c) ?? []), i])
    }
    return GROCERY_CATEGORIES.filter((c) => map.has(c)).map((c) => ({
      category: c,
      items: map.get(c)!.sort((a, b) => Number(a.is_purchased) - Number(b.is_purchased) || a.name.localeCompare(b.name)),
    }))
  }, [tripItems])

  if (!open) return null
  const total = tripItems.length
  const pct = total ? Math.round((done / total) * 100) : 0
  const allDone = total > 0 && done === total

  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-canvas" role="dialog" aria-modal="true" aria-label="Shopping mode">
      <header className="border-b border-line bg-surface px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <p className="text-overline text-sage-600">Shopping mode</p>
            <p className="text-section-title">
              {done} of {total} in the basket
            </p>
          </div>
          <Button variant="secondary" size="icon" onClick={onClose} aria-label="Exit shopping mode">
            <X className="size-5" />
          </Button>
        </div>
        <div className="mx-auto mt-3 h-2 max-w-2xl overflow-hidden rounded-full bg-sage-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-sage-600 transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-2xl space-y-6 pb-24">
          {total === 0 && <p className="py-16 text-center text-ink-soft">Nothing on the list. Enjoy the day off!</p>}
          {groups.map((g) => {
            const Icon = categoryMeta[g.category].icon
            return (
              <section key={g.category}>
                <h3 className="text-overline mb-2 flex items-center gap-1.5 text-muted">
                  <Icon className="size-3.5" /> {categoryMeta[g.category].label}
                </h3>
                <ul className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
                  {g.items.map((item) => (
                    <li key={item.id} className="border-b border-line last:border-0">
                      <label className="flex min-h-16 cursor-pointer items-center gap-3 px-4 py-2 active:bg-subtle">
                        <CheckCircle size="lg" checked={item.is_purchased} onChange={(next) => onToggle(item, next)} label={item.name} />
                        <span className="min-w-0 flex-1">
                          <span className={cn('block text-[17px] font-medium', item.is_purchased ? 'text-muted line-through' : 'text-ink')}>{item.name}</span>
                          {item.notes && <span className="block truncate text-sm text-ink-soft">{item.notes}</span>}
                        </span>
                        <span className={cn('shrink-0 rounded-lg px-2.5 py-1 text-sm font-semibold tabular-nums', item.is_purchased ? 'bg-subtle text-muted' : 'bg-sage-50 text-sage-800')}>
                          {formatQuantity(Number(item.quantity), item.unit)}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </div>

      {allDone && (
        <div className="safe-bottom border-t border-line bg-surface px-4 py-4">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <PartyPopper className="size-6 shrink-0 text-accent-600" />
            <p className="flex-1 text-sm font-semibold text-ink">Everything&apos;s in the basket. Nice work!</p>
            <Button onClick={onClose}>Finish</Button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
