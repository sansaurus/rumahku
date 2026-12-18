import { useEffect, useId, useState, type FormEvent } from 'react'
import { ShoppingBasket } from 'lucide-react'
import { Button, FieldWrapper, Input, Modal, Select, Textarea } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'
import type { GroceryItem } from '@/types/app'
import type { GroceryItemInput } from './api'
import { categoryMeta, COMMON_UNITS, GROCERY_CATEGORIES, type GroceryCategory } from './categories'
import { guessCategory } from './guessCategory'

interface Props {
  open: boolean
  item?: GroceryItem | null
  initialName?: string
  onClose: () => void
  onSubmit: (input: GroceryItemInput) => Promise<void>
}

const categoryOptions = GROCERY_CATEGORIES.map((c) => ({ value: c, label: categoryMeta[c].label }))

export function GroceryItemForm({ open, item, initialName, onClose, onSubmit }: Props) {
  const unitsId = useId()
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState('')
  const [category, setCategory] = useState<GroceryCategory>('other')
  const [categoryTouched, setCategoryTouched] = useState(false)
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(item?.name ?? initialName ?? '')
    setQuantity(item ? String(item.quantity) : '1')
    setUnit(item?.unit ?? '')
    setCategory((item?.category as GroceryCategory) ?? (initialName ? guessCategory(initialName) : 'other'))
    setCategoryTouched(Boolean(item))
    setNotes(item?.notes ?? '')
    setErrors({})
    setSaving(false)
  }, [open, item, initialName])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const q = Number(quantity)
    const next = {
      name: !name.trim() ? 'Enter an item name.' : name.trim().length > 120 ? 'Keep the name under 120 characters.' : null,
      quantity: !quantity || Number.isNaN(q) || q <= 0 ? 'Enter a quantity greater than 0.' : q >= 100000 ? 'That quantity is too large.' : null,
      unit: unit.trim().length > 20 ? 'Keep the unit under 20 characters.' : null,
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
        notes: notes.trim() || null,
      })
      onClose()
    } catch (err) {
      setErrors({ form: getErrorMessage(err, 'Could not save the item.') })
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={item ? 'Edit item' : 'Add grocery item'}
      description={item ? 'Changes are shared with your household instantly.' : 'Everyone in your household will see it right away.'}
      icon={<ShoppingBasket />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="grocery-item-form" loading={saving}>
            {item ? 'Save changes' : 'Add item'}
          </Button>
        </>
      }
    >
      <form id="grocery-item-form" onSubmit={handleSubmit} className="space-y-4 pb-2" noValidate>
        <Input
          label="Item name"
          required
          placeholder="e.g. Fresh milk"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            if (!categoryTouched && !item) setCategory(guessCategory(e.target.value))
          }}
          error={errors.name}
          maxLength={120}
          autoComplete="off"
          data-autofocus
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Quantity"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="any"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            error={errors.quantity}
          />
          <FieldWrapper label="Unit" error={errors.unit} hint="Optional">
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
        <Select
          label="Category"
          options={categoryOptions}
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as GroceryCategory)
            setCategoryTouched(true)
          }}
        />
        <Textarea
          label="Notes"
          hint="Optional — brand, size or where to buy."
          placeholder="e.g. Dutch Lady, full cream"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={300}
          rows={2}
        />
        {errors.form && (
          <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
            {errors.form}
          </p>
        )}
      </form>
    </Modal>
  )
}
