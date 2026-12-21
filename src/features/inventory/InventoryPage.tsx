import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MapPin, Package, Plus, Search, X } from 'lucide-react'
import { LiveBadge } from '@/components/layout/LiveBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge, Button, Card, EmptyState, ErrorState, Select, Skeleton, StatTile, useToast } from '@/components/ui'
import { useActiveHousehold } from '@/features/households/household-context'
import { hasId, useLiveQuery } from '@/hooks/useLiveQuery'
import { todayISO } from '@/lib/dates'
import { formatCurrency, pluralise } from '@/lib/format'
import type { InventoryItem } from '@/types/app'
import { fetchInventory, saveInventoryItem, type InventoryCategory } from './api'
import { InventoryForm } from './InventoryForm'
import { ItemPhoto } from './ItemPhoto'
import { inventoryCategories, warrantyState } from './meta'

export function InventoryPage() {
  const { active } = useActiveHousehold()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const today = todayISO(active.timezone)
  const fetcher = useCallback(() => fetchInventory(active.id), [active.id])
  const { data: items, loading, error, status, reload } = useLiveQuery<InventoryItem[]>('inventory', active.id, ['inventory_items'], fetcher, [], hasId)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')
  const [formOpen, setFormOpen] = useState(false)

  useEffect(() => {
    if (params.get('new') === '1') {
      setFormOpen(true)
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  const locations = useMemo(() => [...new Set(items.map((i) => i.location).filter((l): l is string => !!l))].sort(), [items])

  const visible = useMemo(() => {
    const t = search.trim().toLowerCase()
    return items.filter(
      (i) =>
        (!category || i.category === category) &&
        (!location || i.location === location) &&
        (!t || [i.name, i.brand, i.model, i.serial_number, i.location, i.notes].some((v) => v?.toLowerCase().includes(t))),
    )
  }, [items, search, category, location])

  const stats = useMemo(
    () => ({
      value: items.reduce((s, i) => s + Number(i.purchase_price ?? 0), 0),
      ending: items.filter((i) => warrantyState(i.warranty_expires_on, today)?.tone === 'accent').length,
    }),
    [items, today],
  )

  const filtered = !!(search || category || location)

  return (
    <>
      <PageHeader
        title="Inventory"
        subtitle="Everything you own in one place — with photos, receipts, warranties and service history."
        eyebrow={<LiveBadge status={status} />}
        actions={
          <Button leftIcon={<Plus className="size-4" />} onClick={() => setFormOpen(true)}>
            Add item
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <StatTile label="Items" value={items.length} />
        <StatTile label="Total value" value={formatCurrency(stats.value)} />
        <StatTile label="Warranties ending soon" value={stats.ending} tone={stats.ending ? 'accent' : 'neutral'} />
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <label className="relative block">
          <span className="sr-only">Search inventory</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, brand, model…"
            className="h-11 w-full rounded-control border border-line-strong bg-surface pl-9 pr-3 text-[15px] placeholder:text-muted focus:border-sage-500 focus:outline-none focus:ring-3 focus:ring-sage-500/20 sm:h-10 sm:text-sm"
          />
        </label>
        <Select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={[{ value: '', label: 'All categories' }, ...Object.entries(inventoryCategories).map(([value, m]) => ({ value, label: m.label }))]}
        />
        <Select aria-label="Location" value={location} onChange={(e) => setLocation(e.target.value)} options={[{ value: '', label: 'All locations' }, ...locations.map((l) => ({ value: l, label: l }))]} />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-60" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card>
          {filtered ? (
            <EmptyState
              icon={<Search />}
              title="No matching items"
              description="Try another search or filter."
              action={
                <Button
                  variant="secondary"
                  leftIcon={<X className="size-4" />}
                  onClick={() => {
                    setSearch('')
                    setCategory('')
                    setLocation('')
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<Package />}
              title="Your inventory is empty"
              description="Add appliances, electronics and furniture with their receipts and warranty dates — handy for claims, insurance and servicing."
              action={
                <Button leftIcon={<Plus className="size-4" />} onClick={() => setFormOpen(true)}>
                  Add your first item
                </Button>
              }
            />
          )}
        </Card>
      ) : (
        <>
          {filtered && <p className="text-meta mb-3">{pluralise(visible.length, 'item')}</p>}
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((i) => {
              const w = warrantyState(i.warranty_expires_on, today)
              return (
                <li key={i.id}>
                  <Link
                    to={`/inventory/${i.id}`}
                    className="group block overflow-hidden rounded-card border border-line bg-surface shadow-card transition-shadow hover:shadow-pop focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sage-500/30"
                  >
                    <ItemPhoto item={i} className="aspect-[4/3] w-full" iconClassName="size-10" />
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-card-title truncate group-hover:text-sage-800">{i.name}</p>
                        {i.purchase_price != null && <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">{formatCurrency(Number(i.purchase_price))}</p>}
                      </div>
                      <p className="text-meta mt-0.5 truncate">
                        {[inventoryCategories[i.category as InventoryCategory]?.label, [i.brand, i.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {i.location && (
                          <Badge tone="neutral">
                            <MapPin className="size-3" />
                            {i.location}
                          </Badge>
                        )}
                        {w && <Badge tone={w.tone}>{w.label}</Badge>}
                      </div>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <InventoryForm
        open={formOpen}
        item={null}
        onClose={() => setFormOpen(false)}
        onSubmit={async (input, photo) => {
          await saveInventoryItem(active.id, null, input, photo)
          toast.success(`${input.name} added`)
          await reload()
        }}
      />
    </>
  )
}
