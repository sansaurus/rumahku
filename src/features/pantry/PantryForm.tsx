import { useEffect, useId, useState, type FormEvent } from 'react'
import { Refrigerator } from 'lucide-react'
import { Button, FieldWrapper, Input, Modal, Select, Textarea } from '@/components/ui'
import { categoryMeta, COMMON_UNITS, GROCERY_CATEGORIES, type GroceryCategory } from '@/features/groceries/categories'
import { guessCategory } from '@/features/groceries/guessCategory'
import { cn } from '@/lib/cn'
import { addDays, addMonths } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import type { PantryItem } from '@/types/app'
import type { PantryInput, PantryStorage } from './api'
import { storageMeta } from './meta'

const categoryOptions = GROCERY_CATEGORIES.map((c) => ({ value: c, label: categoryMeta[c].label }))

/** Where an item is usually kept, from its category. */
function guessStorage(category: GroceryCategory): PantryStorage {
  if (category === 'frozen') return 'freezer'
  if (category === 'dairy_eggs' || category === 'meat_seafood' || category === 'produce') return 'fridge'
  if (category === 'household' || category === 'personal_care') return 'cabinet'
  return 'pantry'
}

export function PantryForm({
  open,
  item,
  today,
  onClose,
  onSubmit,
}: {
  open: boolean
  item: PantryItem | null
  today: string
  onClose: () => void
  onSubmit: (input: PantryInput) => Promise<void>
}) {
  const unitsId = useId()
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState('')
  const [category, setCategory] = useState<GroceryCategory>('other')
  const [storage, setStorage] = useState<PantryStorage>('pantry')
  const [touched, setTouched] = useState({ category: false, storage: false })
  const [expires, setExpires] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(item?.name ?? '')
    setQuantity(item ? String(item.quantity) : '1')
    setUnit(item?.unit ?? '')
    setCategory((item?.category as GroceryCategory) ?? 'other')
    setStorage((item?.storage as PantryStorage) ?? 'pantry')
    setTouched({ category: Boolean(item), storage: Boolean(item) })
    setExpires(item?.expires_on ?? '')
    setNotes(item?.notes ?? '')
    setErrors({})
  }, [open, item])

  function onName(v: string) {
    setName(v)
    if (touched.category) return
    const c = guessCategory(v)
    setCategory(c)
    if (!touched.storage) setStorage(guessStorage(c))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const q = Number(quantity)
    const next = {
      name: name.trim() ? null : 'Enter an item name.',
      quantity: quantity === '' || Number.isNaN(q) || q < 0 ? 'Enter a quantity (0 or more).' : q >= 100000 ? 'That quantity is too large.' : null,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await onSubmit({
        name: name.trim(),
        quantity: Math.round(q * 100) / 100,
        unit: unit.trim() || null,
        category,
        storage,
        expires_on: expires || null,
        notes: notes.trim() || null,
      })
      onClose()
    } catch (err) {
      setErrors({ form: getErrorMessage(err, 'Could not save the item.') })
    } finally {
      setSaving(false)
    }
  }

  const quick = [
    { label: '3 days', value: addDays(today, 3) },
    { label: '1 week', value: addDays(today, 7) },
    { label: '1 month', value: addMonths(today, 1) },
    { label: '6 months', value: addMonths(today, 6) },
  ]

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={item ? 'Edit pantry item' : 'Add to pantry'}
      icon={<Refrigerator />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="pantry-form" loading={saving}>
            {item ? 'Save changes' : 'Add item'}
          </Button>
        </>
      }
    >
      <form id="pantry-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Input label="Item name" required placeholder="e.g. Eggs" value={name} onChange={(e) => onName(e.target.value)} error={errors.name} maxLength={120} autoComplete="off" data-autofocus />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Quantity" type="number" inputMode="decimal" min="0" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} error={errors.quantity} />
          <FieldWrapper label="Unit" hint="Optional">
            {({ id, describedBy }) => (
              <>
                <input
                  id={id}
                  list={unitsId}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="pcs, kg, pack…"
                  maxLength={20}
                  aria-describedby={describedBy}
                  className="h-11 w-full rounded-control border border-line-strong bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted hover:border-sage-300 focus:border-sage-500 focus:outline-none focus:ring-3 focus:ring-sage-500/20 sm:h-10 sm:text-sm"
                />
                <datalist id={unitsId}>
                  {COMMON_UNITS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </>
            )}
          </FieldWrapper>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Category"
            options={categoryOptions}
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as GroceryCategory)
              setTouched((t) => ({ ...t, category: true }))
            }}
          />
          <Select
            label="Kept in"
            options={Object.entries(storageMeta).map(([value, m]) => ({ value, label: m.label }))}
            value={storage}
            onChange={(e) => {
              setStorage(e.target.value as PantryStorage)
              setTouched((t) => ({ ...t, storage: true }))
            }}
          />
        </div>
        <div>
          <Input label="Expiry date" hint="Optional — you'll be reminded before it expires." type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quick.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => setExpires(q.value)}
                className={cn(
                  'h-8 rounded-full border px-3 text-xs font-semibold transition-colors',
                  expires === q.value ? 'border-sage-700 bg-sage-50 text-sage-800' : 'border-line-strong text-ink-soft hover:bg-subtle',
                )}
              >
                +{q.label}
              </button>
            ))}
            {expires && (
              <button type="button" onClick={() => setExpires('')} className="h-8 rounded-full px-3 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink">
                No expiry
              </button>
            )}
          </div>
        </div>
        <Textarea label="Notes" hint="Optional" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} rows={2} />
        {errors.form && (
          <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
            {errors.form}
          </p>
        )}
      </form>
    </Modal>
  )
}
