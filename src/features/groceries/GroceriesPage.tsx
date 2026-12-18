import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, ShoppingBasket, ShoppingCart, Sparkles, Trash2, X } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, SegmentedControl, SkeletonRows, useToast } from '@/components/ui'
import { useActiveHousehold } from '@/features/households/household-context'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { pluralise } from '@/lib/format'
import type { GroceryItem } from '@/types/app'
import type { GroceryItemInput } from './api'
import { categoryMeta, GROCERY_CATEGORIES, type GroceryCategory } from './categories'
import { GroceryItemForm } from './GroceryItemForm'
import { GroceryItemRow } from './GroceryItemRow'
import { QuickAddBar } from './QuickAddBar'
import { ShoppingMode } from './ShoppingMode'
import { useGroceryItems, type RealtimeStatus } from './useGroceryItems'

type Filter = 'to_buy' | 'purchased' | 'all'

function LiveIndicator({ status }: { status: RealtimeStatus }) {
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

export function GroceriesPage() {
  const { active } = useActiveHousehold()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const { items, loading, error, realtime, reload, add, update, setPurchased, remove, clearPurchased } = useGroceryItems(active.id)

  const [filter, setFilter] = useState<Filter>('to_buy')
  const [search, setSearch] = useState(params.get('q') ?? '')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<GroceryItem | null>(null)
  const [draftName, setDraftName] = useState('')
  const [deleting, setDeleting] = useState<GroceryItem | null>(null)
  const [deletingBusy, setDeletingBusy] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [shopping, setShopping] = useState<string[] | null>(null)

  // Deep links: /groceries?new=1 opens the form, ?q= pre-fills search.
  useEffect(() => {
    if (params.get('new') === '1') {
      setEditing(null)
      setDraftName('')
      setFormOpen(true)
      params.delete('new')
      setParams(params, { replace: true })
    }
    const q = params.get('q')
    if (q !== null) {
      setSearch(q)
      setFilter('all')
    }
  }, [params, setParams])

  const counts = useMemo(() => {
    const purchased = items.filter((i) => i.is_purchased).length
    return { to_buy: items.length - purchased, purchased, all: items.length }
  }, [items])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return items
      .filter((i) => (filter === 'all' ? true : filter === 'purchased' ? i.is_purchased : !i.is_purchased))
      .filter((i) => !term || i.name.toLowerCase().includes(term) || i.notes?.toLowerCase().includes(term) || categoryMeta[i.category as GroceryCategory]?.label.toLowerCase().includes(term))
  }, [items, filter, search])

  const grouped = useMemo(() => {
    if (filter === 'purchased') return null
    const map = new Map<GroceryCategory, GroceryItem[]>()
    for (const i of visible) map.set(i.category as GroceryCategory, [...(map.get(i.category as GroceryCategory) ?? []), i])
    return GROCERY_CATEGORIES.filter((c) => map.has(c)).map((c) => ({
      category: c,
      items: map.get(c)!.sort((a, b) => Number(a.is_purchased) - Number(b.is_purchased) || b.created_at.localeCompare(a.created_at)),
    }))
  }, [visible, filter])

  async function handleToggle(item: GroceryItem, purchased: boolean) {
    try {
      await setPurchased(item, purchased)
    } catch (e) {
      toast.error('Could not update the item', getErrorMessage(e))
    }
  }

  async function handleSubmit(input: GroceryItemInput) {
    if (editing) {
      await update(editing.id, input)
      toast.success('Item updated')
    } else {
      await add(input)
      toast.success(`${input.name} added`)
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeletingBusy(true)
    try {
      await remove(deleting)
      toast.success(`${deleting.name} removed`)
      setDeleting(null)
    } catch (e) {
      toast.error('Could not delete the item', getErrorMessage(e))
    } finally {
      setDeletingBusy(false)
    }
  }

  async function confirmClear() {
    setClearing(true)
    try {
      const n = await clearPurchased()
      toast.success(`Cleared ${pluralise(n, 'purchased item')}`)
      setClearOpen(false)
    } catch (e) {
      toast.error('Could not clear purchased items', getErrorMessage(e))
    } finally {
      setClearing(false)
    }
  }

  const closeShopping = useCallback(() => setShopping(null), [])
  const openAdd = (name = '') => {
    setEditing(null)
    setDraftName(name)
    setFormOpen(true)
  }
  const rowProps = { onToggle: handleToggle, onEdit: (i: GroceryItem) => (setEditing(i), setFormOpen(true)), onDelete: setDeleting }

  return (
    <>
      <PageHeader
        title="Groceries"
        subtitle={`A shared shopping list for ${active.name}. Changes sync instantly for everyone.`}
        eyebrow={<LiveIndicator status={realtime} />}
        actions={
          <>
            <Button
              variant="secondary"
              leftIcon={<ShoppingCart className="size-4" />}
              onClick={() => setShopping(items.filter((i) => !i.is_purchased).map((i) => i.id))}
              disabled={counts.to_buy === 0}
            >
              Shopping mode
            </Button>
            <Button leftIcon={<Plus className="size-4" />} onClick={() => openAdd()}>
              Add item
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <QuickAddBar onAdd={add} onMore={openAdd} />

        <div className="flex flex-col gap-3 border-b border-line px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <SegmentedControl
            label="Filter items"
            value={filter}
            onChange={setFilter}
            className="w-full sm:w-auto"
            options={[
              { value: 'to_buy', label: 'To buy', count: counts.to_buy },
              { value: 'purchased', label: 'Purchased', count: counts.purchased },
              { value: 'all', label: 'All', count: counts.all },
            ]}
          />
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items"
                aria-label="Search grocery items"
                className="h-10 w-full rounded-control border border-line-strong bg-surface pl-9 pr-9 text-sm placeholder:text-muted focus:border-sage-500 focus:outline-none focus:ring-3 focus:ring-sage-500/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            {counts.purchased > 0 && (
              <Button variant="ghost" size="sm" className="h-10" leftIcon={<Trash2 className="size-4" />} onClick={() => setClearOpen(true)}>
                <span className="hidden sm:inline">Clear purchased</span>
                <span className="sm:hidden">Clear</span>
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-5">
            <SkeletonRows rows={5} />
          </div>
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<ShoppingBasket />}
            title="Your list is empty"
            description="Add the first item above — everyone in your household will see it instantly."
            action={<Button leftIcon={<Plus className="size-4" />} onClick={() => openAdd()}>Add first item</Button>}
          />
        ) : visible.length === 0 ? (
          search ? (
            <EmptyState icon={<Search />} title={`No items match “${search}”`} description="Try a different word or clear the search." action={<Button variant="secondary" onClick={() => setSearch('')}>Clear search</Button>} />
          ) : filter === 'to_buy' ? (
            <EmptyState icon={<Sparkles />} title="All done!" description="Everything on the list has been bought." />
          ) : (
            <EmptyState icon={<ShoppingCart />} title="Nothing purchased yet" description="Tick items off as you shop and they'll show up here." />
          )
        ) : grouped ? (
          <div>
            {grouped.map((g) => {
              const Icon = categoryMeta[g.category].icon
              return (
                <section key={g.category} aria-label={categoryMeta[g.category].label}>
                  <h3 className="text-overline flex items-center gap-1.5 bg-subtle/60 px-4 py-2 text-muted sm:px-5">
                    <Icon className="size-3.5" aria-hidden /> {categoryMeta[g.category].label}
                    <span className="ml-auto font-semibold tabular-nums">{g.items.length}</span>
                  </h3>
                  <ul className="divide-y divide-line">
                    {g.items.map((item) => (
                      <GroceryItemRow key={item.id} item={item} {...rowProps} />
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {visible
              .slice()
              .sort((a, b) => (b.purchased_at ?? '').localeCompare(a.purchased_at ?? ''))
              .map((item) => (
                <GroceryItemRow key={item.id} item={item} showCategory {...rowProps} />
              ))}
          </ul>
        )}
      </Card>

      <GroceryItemForm open={formOpen} item={editing} initialName={draftName} onClose={() => setFormOpen(false)} onSubmit={handleSubmit} />

      <ConfirmDialog
        open={!!deleting}
        title="Delete this item?"
        description={deleting ? `“${deleting.name}” will be removed from the list for everyone in ${active.name}.` : ''}
        confirmLabel="Delete item"
        loading={deletingBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
      <ConfirmDialog
        open={clearOpen}
        title="Clear purchased items?"
        description={`${pluralise(counts.purchased, 'purchased item')} will be removed from the list for everyone.`}
        confirmLabel="Clear items"
        loading={clearing}
        onConfirm={confirmClear}
        onCancel={() => setClearOpen(false)}
      />
      <ShoppingMode open={shopping !== null} items={items} tripIds={shopping ?? []} onToggle={handleToggle} onClose={closeShopping} />
    </>
  )
}
