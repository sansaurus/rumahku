import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, Minus, Pencil, Plus, Refrigerator, Search, ShoppingCart, Trash2, X } from 'lucide-react'
import { LiveBadge } from '@/components/layout/LiveBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { ActionsMenu, Button, Card, ConfirmDialog, EmptyState, ErrorState, Select, SkeletonRows, StatTile, useToast } from '@/components/ui'
import { getCategory } from '@/features/groceries/categories'
import { useActiveHousehold } from '@/features/households/household-context'
import { hasId, useLiveQuery } from '@/hooks/useLiveQuery'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { formatQuantity } from '@/lib/format'
import type { PantryItem } from '@/types/app'
import { addPantryItemToShoppingList, createPantryItem, deletePantryItem, fetchPantryItems, updatePantryItem, type PantryStorage } from './api'
import { PantryForm } from './PantryForm'
import { EXPIRY_SOON_DAYS, expiryLabel, expiryState, storageMeta } from './meta'

export function PantryPage() {
  const { active } = useActiveHousehold()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const today = todayISO(active.timezone)
  const fetcher = useCallback(() => fetchPantryItems(active.id), [active.id])
  const { data: items, setData, loading, error, status, reload } = useLiveQuery<PantryItem[]>('pantry', active.id, ['pantry_items'], fetcher, [], hasId)

  const [search, setSearch] = useState('')
  const [storage, setStorage] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<PantryItem | null>(null)
  const [deleting, setDeleting] = useState<PantryItem | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (params.get('new') === '1') {
      setEditing(null)
      setFormOpen(true)
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  const visible = useMemo(() => {
    const t = search.trim().toLowerCase()
    return items.filter((i) => (!storage || i.storage === storage) && (!t || i.name.toLowerCase().includes(t) || (i.notes ?? '').toLowerCase().includes(t)))
  }, [items, search, storage])

  const groups = useMemo(() => {
    const inStock = visible.filter((i) => Number(i.quantity) > 0)
    return [
      { key: 'expired', title: 'Expired', tone: 'danger', items: inStock.filter((i) => expiryState(i, today) === 'expired') },
      { key: 'soon', title: `Expiring within ${EXPIRY_SOON_DAYS} days`, tone: 'accent', items: inStock.filter((i) => expiryState(i, today) === 'soon') },
      { key: 'ok', title: 'In stock', tone: 'muted', items: inStock.filter((i) => ['ok', 'none'].includes(expiryState(i, today))) },
      { key: 'out', title: 'Used up', tone: 'muted', items: visible.filter((i) => Number(i.quantity) <= 0) },
    ].filter((g) => g.items.length > 0)
  }, [visible, today])

  const stats = useMemo(() => {
    const inStock = items.filter((i) => Number(i.quantity) > 0)
    return {
      stock: inStock.length,
      soon: inStock.filter((i) => expiryState(i, today) === 'soon').length,
      expired: inStock.filter((i) => expiryState(i, today) === 'expired').length,
    }
  }, [items, today])

  async function setQuantity(item: PantryItem, quantity: number) {
    const q = Math.max(0, Math.round(quantity * 100) / 100)
    setData((list) => list.map((i) => (i.id === item.id ? { ...i, quantity: q } : i)))
    try {
      await updatePantryItem(item.id, { quantity: q })
      if (q === 0) toast.info(`${item.name} is used up`, 'Add it to the shopping list from its menu.')
    } catch (e) {
      toast.error('Could not update the quantity', getErrorMessage(e))
      reload()
    }
  }

  async function toShoppingList(item: PantryItem) {
    try {
      await addPantryItemToShoppingList(active.id, item)
      toast.success(`${item.name} added to the shopping list`)
    } catch (e) {
      toast.error('Could not add to the shopping list', getErrorMessage(e))
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setBusy(true)
    try {
      await deletePantryItem(deleting.id)
      setData((list) => list.filter((i) => i.id !== deleting.id))
      toast.success(`${deleting.name} removed`)
      setDeleting(null)
    } catch (e) {
      toast.error('Could not remove the item', getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const filtered = !!(search || storage)

  return (
    <>
      <PageHeader
        title="Pantry"
        subtitle="What's in the kitchen, how much is left and what to use first."
        eyebrow={<LiveBadge status={status} />}
        actions={
          <Button
            leftIcon={<Plus className="size-4" />}
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            Add item
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <StatTile label="In stock" value={stats.stock} />
        <StatTile label="Expiring soon" value={stats.soon} tone={stats.soon ? 'accent' : 'neutral'} />
        <StatTile label="Expired" value={stats.expired} tone={stats.expired ? 'danger' : 'neutral'} />
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="relative block">
          <span className="sr-only">Search pantry</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pantry…"
            className="h-11 w-full rounded-control border border-line-strong bg-surface pl-9 pr-3 text-[15px] placeholder:text-muted focus:border-sage-500 focus:outline-none focus:ring-3 focus:ring-sage-500/20 sm:h-10 sm:text-sm"
          />
        </label>
        <Select
          aria-label="Kept in"
          value={storage}
          onChange={(e) => setStorage(e.target.value)}
          options={[{ value: '', label: 'Everywhere' }, ...Object.entries(storageMeta).map(([value, m]) => ({ value, label: m.label }))]}
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <Card className="p-5">
          <SkeletonRows rows={5} />
        </Card>
      ) : groups.length === 0 ? (
        <Card>
          {filtered ? (
            <EmptyState
              icon={<Search />}
              title="Nothing matches"
              description="Try another search or place."
              action={
                <Button
                  variant="secondary"
                  leftIcon={<X className="size-4" />}
                  onClick={() => {
                    setSearch('')
                    setStorage('')
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<Refrigerator />}
              title="Your pantry is empty"
              description="Add what's in your fridge, freezer and cupboards with expiry dates. RumahKu reminds you before things go off."
              action={
                <Button leftIcon={<Plus className="size-4" />} onClick={() => setFormOpen(true)}>
                  Add your first item
                </Button>
              }
            />
          )}
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.key} aria-labelledby={`pantry-${g.key}`}>
              <h2
                id={`pantry-${g.key}`}
                className={cn('text-overline mb-2 flex items-center gap-1.5 px-1', g.tone === 'danger' ? 'text-danger-600' : g.tone === 'accent' ? 'text-accent-700' : 'text-muted')}
              >
                {g.tone !== 'muted' && <AlertTriangle className="size-3.5" />}
                {g.title} · {g.items.length}
              </h2>
              <Card className="divide-y divide-line overflow-hidden">
                {g.items.map((item) => {
                  const cat = getCategory(item.category)
                  const Icon = cat.icon
                  const place = storageMeta[item.storage as PantryStorage] ?? storageMeta.other
                  const state = expiryState(item, today)
                  const qty = Number(item.quantity)
                  const out = qty <= 0
                  return (
                    <div key={item.id} className={cn('flex items-center gap-2.5 px-4 py-3 sm:gap-3 sm:px-5', out && 'bg-subtle/50')}>
                      <span
                        className={cn(
                          'hidden size-10 shrink-0 items-center justify-center rounded-xl sm:flex',
                          out ? 'bg-subtle text-muted' : state === 'expired' ? 'bg-danger-50 text-danger-600' : state === 'soon' ? 'bg-accent-50 text-accent-700' : 'bg-sage-50 text-sage-700',
                        )}
                      >
                        <Icon className="size-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate text-[15px] font-semibold', out ? 'text-ink-soft' : 'text-ink')}>{item.name}</p>
                        <p className="text-meta mt-0.5 truncate">
                          <span>{place.label}</span>
                          {item.expires_on && !out && (
                            <span className={cn(state === 'expired' && 'font-semibold text-danger-600', state === 'soon' && 'font-semibold text-accent-700')}>
                              {' · '}
                              {expiryLabel(item.expires_on, today)}
                            </span>
                          )}
                          {out && ' · Used up'}
                        </p>
                      </div>
                      <div className="flex items-center rounded-control border border-line bg-surface" role="group" aria-label={`Quantity of ${item.name}`}>
                        <button
                          type="button"
                          aria-label={`Use one ${item.name}`}
                          disabled={out}
                          onClick={() => setQuantity(item, qty - 1)}
                          className="flex size-8 items-center justify-center rounded-l-control text-ink-soft hover:bg-subtle disabled:opacity-40 sm:size-9"
                        >
                          <Minus className="size-4" />
                        </button>
                        <span className="min-w-8 px-1 text-center sm:min-w-12 text-sm font-semibold tabular-nums text-ink" aria-live="polite">
                          {formatQuantity(qty, item.unit)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Add one ${item.name}`}
                          onClick={() => setQuantity(item, Math.floor(qty) + 1)}
                          className="flex size-8 items-center justify-center rounded-r-control text-ink-soft hover:bg-subtle sm:size-9"
                        >
                          <Plus className="size-4" />
                        </button>
                      </div>
                      <ActionsMenu
                        label={`Actions for ${item.name}`}
                        items={[
                          { key: 'shop', label: 'Add to shopping list', icon: <ShoppingCart />, onSelect: () => toShoppingList(item) },
                          {
                            key: 'edit',
                            label: 'Edit',
                            icon: <Pencil />,
                            onSelect: () => {
                              setEditing(item)
                              setFormOpen(true)
                            },
                          },
                          { key: 'delete', label: 'Remove', icon: <Trash2 />, tone: 'danger' as const, onSelect: () => setDeleting(item) },
                        ]}
                      />
                    </div>
                  )
                })}
              </Card>
            </section>
          ))}
        </div>
      )}

      <PantryForm
        open={formOpen}
        item={editing}
        today={today}
        onClose={() => setFormOpen(false)}
        onSubmit={async (input) => {
          if (editing) {
            const saved = await updatePantryItem(editing.id, input)
            setData((list) => list.map((i) => (i.id === saved.id ? saved : i)))
            toast.success('Item updated')
          } else {
            const saved = await createPantryItem(active.id, input)
            setData((list) => (list.some((i) => i.id === saved.id) ? list : [...list, saved]))
            toast.success(`${input.name} added to the pantry`)
          }
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Remove from pantry?"
        description={deleting ? `"${deleting.name}" will be removed from the pantry.` : ''}
        confirmLabel="Remove"
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
