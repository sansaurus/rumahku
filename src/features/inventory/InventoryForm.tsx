import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Camera, Package, X } from 'lucide-react'
import { Button, Input, Modal, Select, Textarea } from '@/components/ui'
import { parseMoney } from '@/features/maintenance/forms'
import { getErrorMessage } from '@/lib/errors'
import { IMAGE_TYPES, useSignedUrl, validateFile } from '@/lib/files'
import type { InventoryItem } from '@/types/app'
import type { InventoryCategory, InventoryInput } from './api'
import { inventoryCategories, SUGGESTED_LOCATIONS } from './meta'

interface Props {
  open: boolean
  item: InventoryItem | null
  onClose: () => void
  /** photo: a new file to upload, or null to remove the current photo, undefined to keep it. */
  onSubmit: (input: InventoryInput, photo: File | null | undefined) => Promise<void>
}

export function InventoryForm({ open, item, onClose, onSubmit }: Props) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState<InventoryCategory>('appliance')
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [serial, setSerial] = useState('')
  const [location, setLocation] = useState('')
  const [purchaseDate, setPurchaseDate] = useState('')
  const [price, setPrice] = useState('')
  const [warranty, setWarranty] = useState('')
  const [notes, setNotes] = useState('')
  const [photo, setPhoto] = useState<File | null | undefined>(undefined)
  const [preview, setPreview] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const currentUrl = useSignedUrl(open && photo === undefined ? item?.photo_path : null)

  useEffect(() => {
    if (!open) return
    setName(item?.name ?? '')
    setCategory((item?.category as InventoryCategory) ?? 'appliance')
    setBrand(item?.brand ?? '')
    setModel(item?.model ?? '')
    setSerial(item?.serial_number ?? '')
    setLocation(item?.location ?? '')
    setPurchaseDate(item?.purchase_date ?? '')
    setPrice(item?.purchase_price != null ? String(item.purchase_price) : '')
    setWarranty(item?.warranty_expires_on ?? '')
    setNotes(item?.notes ?? '')
    setPhoto(undefined)
    setErrors({})
  }, [open, item])

  useEffect(() => {
    if (!photo) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function pick(file: File | undefined) {
    if (!file) return
    const problem = validateFile(file, IMAGE_TYPES)
    setErrors((e) => ({ ...e, photo: problem }))
    if (!problem) setPhoto(file)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const money = parseMoney(price)
    const next = {
      name: name.trim() ? null : 'Name the item.',
      price: money === 'invalid' ? 'Enter an amount like 1899 or 1899.00.' : null,
    }
    setErrors((e2) => ({ ...e2, ...next }))
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await onSubmit(
        {
          name: name.trim(),
          category,
          brand: brand.trim() || null,
          model: model.trim() || null,
          serial_number: serial.trim() || null,
          location: location.trim() || null,
          purchase_date: purchaseDate || null,
          purchase_price: money === 'invalid' ? null : money,
          warranty_expires_on: warranty || null,
          notes: notes.trim() || null,
        },
        photo,
      )
      onClose()
    } catch (err) {
      setErrors((e2) => ({ ...e2, form: getErrorMessage(err, 'Could not save the item.') }))
    } finally {
      setSaving(false)
    }
  }

  const shown = preview ?? (photo === null ? null : currentUrl)

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      size="lg"
      title={item ? 'Edit item' : 'Add item'}
      icon={<Package />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="inventory-form" loading={saving}>
            {item ? 'Save changes' : 'Add item'}
          </Button>
        </>
      }
    >
      <form id="inventory-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <div className="flex items-start gap-4">
          <div className="relative">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex size-24 items-center justify-center overflow-hidden rounded-xl border border-dashed border-line-strong bg-subtle text-muted hover:border-sage-400 hover:text-sage-700"
              aria-label={shown ? 'Change photo' : 'Add photo'}
            >
              {shown ? <img src={shown} alt="" className="size-full object-cover" /> : <Camera className="size-6" />}
            </button>
            {shown && (
              <button
                type="button"
                onClick={() => setPhoto(null)}
                className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-ink text-white shadow"
                aria-label="Remove photo"
              >
                <X className="size-3.5" />
              </button>
            )}
            <input ref={fileInput} type="file" accept={IMAGE_TYPES.join(',')} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} aria-label="Item photo" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <Input label="Item" placeholder="e.g. Bedroom aircon" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} maxLength={120} data-autofocus />
            {errors.photo ? <p className="text-xs font-medium text-danger-500">{errors.photo}</p> : <p className="text-meta">Photo is optional (JPG, PNG, WebP, up to 10 MB).</p>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as InventoryCategory)}
            options={Object.entries(inventoryCategories).map(([value, m]) => ({ value, label: m.label }))}
          />
          <Input label="Location" placeholder="e.g. Master bedroom" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={60} list="inventory-locations" />
          <datalist id="inventory-locations">
            {SUGGESTED_LOCATIONS.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
          <Input label="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={80} />
          <Input label="Model" value={model} onChange={(e) => setModel(e.target.value)} maxLength={80} />
          <Input label="Purchase date" type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
          <Input label="Price (RM)" inputMode="decimal" placeholder="0.00" value={price} onChange={(e) => setPrice(e.target.value)} error={errors.price} />
          <Input label="Warranty until" type="date" value={warranty} onChange={(e) => setWarranty(e.target.value)} />
          <Input label="Serial number" value={serial} onChange={(e) => setSerial(e.target.value)} maxLength={80} />
        </div>
        <Textarea label="Notes" hint="Optional" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={2} />
        {errors.form && (
          <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
            {errors.form}
          </p>
        )}
      </form>
    </Modal>
  )
}
