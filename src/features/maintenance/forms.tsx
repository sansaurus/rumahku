import { useEffect, useState, type FormEvent } from 'react'
import { ClipboardCheck, Wrench } from 'lucide-react'
import { Button, Checkbox, Input, Modal, Select, Textarea } from '@/components/ui'
import { addMonths } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import type { InventoryItem, MaintenanceRecord, MaintenanceSchedule } from '@/types/app'
import type { ScheduleInput, ServiceInput } from './api'
import { SCHEDULE_PRESETS } from './meta'

function FormError({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
      {message}
    </p>
  )
}

export function parseMoney(v: string): number | null | 'invalid' {
  const t = v.trim().replace(/^RM\s*/i, '').replace(/,/g, '')
  if (!t) return null
  // At most two decimals (sen). Checked on the text: 150.2 * 100 is not exactly 15020 in floating point.
  if (!/^\d+(\.\d{1,2})?$|^\.\d{1,2}$/.test(t)) return 'invalid'
  const n = Number(t)
  return Number.isFinite(n) ? n : 'invalid'
}

export function ScheduleForm({
  open,
  schedule,
  items,
  presetItemId,
  today,
  onClose,
  onSubmit,
}: {
  open: boolean
  schedule: MaintenanceSchedule | null
  items: InventoryItem[]
  presetItemId?: string | null
  today: string
  onClose: () => void
  onSubmit: (input: ScheduleInput) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [itemId, setItemId] = useState('')
  const [months, setMonths] = useState('6')
  const [lastDone, setLastDone] = useState('')
  const [nextDue, setNextDue] = useState('')
  const [remind, setRemind] = useState('14')
  const [active, setActive] = useState(true)
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setTitle(schedule?.title ?? '')
    setItemId(schedule?.inventory_item_id ?? presetItemId ?? '')
    setMonths(String(schedule?.interval_months ?? 6))
    setLastDone('')
    setNextDue(schedule?.next_due_date ?? addMonths(today, 6))
    setRemind(String(schedule?.remind_days_before ?? 14))
    setActive(schedule?.is_active ?? true)
    setDescription(schedule?.description ?? '')
    setErrors({})
  }, [open, schedule, presetItemId, today])

  function applyPreset(p: (typeof SCHEDULE_PRESETS)[number]) {
    setTitle(p.title)
    setMonths(String(p.months))
    setNextDue(addMonths(lastDone || today, p.months))
    if (!description) setDescription(p.hint)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const n = Number(months)
    const next = {
      title: title.trim() ? null : 'Name this maintenance task.',
      months: Number.isInteger(n) && n >= 1 && n <= 120 ? null : 'Enter 1 to 120 months.',
      nextDue: nextDue ? null : 'Choose when it is next due.',
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await onSubmit({
        title: title.trim(),
        inventory_item_id: itemId || null,
        interval_months: n,
        next_due_date: nextDue,
        remind_days_before: Number(remind),
        is_active: active,
        description: description.trim() || null,
      })
      onClose()
    } catch (err) {
      setErrors({ ...next, form: getErrorMessage(err, 'Could not save the schedule.') } as typeof next)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={schedule ? 'Edit maintenance schedule' : 'New maintenance schedule'}
      description={schedule ? undefined : 'A repeating service, like aircon servicing every 6 months.'}
      icon={<Wrench />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="schedule-form" loading={saving}>
            {schedule ? 'Save changes' : 'Create schedule'}
          </Button>
        </>
      }
    >
      <form id="schedule-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        {!schedule && (
          <div>
            <p className="text-label text-ink">Quick start</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SCHEDULE_PRESETS.map((p) => (
                <button
                  key={p.title}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-medium text-ink-soft hover:border-sage-300 hover:bg-sage-50 hover:text-sage-900"
                >
                  {p.title} · {p.months} mo
                </button>
              ))}
            </div>
          </div>
        )}
        <Input label="What needs servicing?" placeholder="e.g. Aircon servicing" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={120} data-autofocus={schedule ? true : undefined} />
        <Select
          label="Item"
          hint="Link it to something in your inventory to see its service history there"
          value={itemId}
          onChange={(e) => setItemId(e.target.value)}
          options={[{ value: '', label: 'Not linked to an item' }, ...items.map((i) => ({ value: i.id, label: i.location ? `${i.name} · ${i.location}` : i.name }))]}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Repeat every (months)"
            type="number"
            inputMode="numeric"
            min={1}
            max={120}
            value={months}
            onChange={(e) => {
              setMonths(e.target.value)
              const n = Number(e.target.value)
              if (!schedule && lastDone && n >= 1) setNextDue(addMonths(lastDone, n))
            }}
            error={errors.months}
          />
          {!schedule && (
            <Input
              label="Last serviced"
              type="date"
              hint="Optional — fills in the next date"
              value={lastDone}
              max={today}
              onChange={(e) => {
                setLastDone(e.target.value)
                const n = Number(months)
                if (e.target.value && n >= 1) setNextDue(addMonths(e.target.value, n))
              }}
            />
          )}
          <Input label="Next service due" type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} error={errors.nextDue} />
          <Select
            label="Remind me"
            value={remind}
            onChange={(e) => setRemind(e.target.value)}
            options={[
              { value: '0', label: 'On the day' },
              { value: '3', label: '3 days before' },
              { value: '7', label: '1 week before' },
              { value: '14', label: '2 weeks before' },
              { value: '30', label: '1 month before' },
            ]}
          />
        </div>
        <Textarea label="Notes" hint="Optional" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={2} />
        {schedule && <Checkbox checked={active} onChange={setActive} label="Active" hint="Paused schedules don't send reminders" />}
        <FormError message={(errors as Record<string, string | null>).form} />
      </form>
    </Modal>
  )
}

export function ServiceForm({
  open,
  schedule,
  itemId,
  record,
  today,
  onClose,
  onSubmit,
}: {
  open: boolean
  schedule: MaintenanceSchedule | null
  itemId?: string | null
  record?: MaintenanceRecord | null
  today: string
  onClose: () => void
  onSubmit: (input: ServiceInput) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [cost, setCost] = useState('')
  const [techName, setTechName] = useState('')
  const [techContact, setTechContact] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setTitle(record?.title ?? schedule?.title ?? '')
    setDate(record?.service_date ?? today)
    setCost(record?.cost != null ? String(record.cost) : '')
    setTechName(record?.technician_name ?? '')
    setTechContact(record?.technician_contact ?? '')
    setDescription(record?.description ?? '')
    setErrors({})
  }, [open, schedule, record, today])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const money = parseMoney(cost)
    const next = {
      title: title.trim() ? null : 'What was done?',
      date: date ? null : 'Choose the service date.',
      cost: money === 'invalid' ? 'Enter an amount like 150 or 150.50.' : null,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await onSubmit({
        schedule_id: record ? record.schedule_id : (schedule?.id ?? null),
        inventory_item_id: record ? record.inventory_item_id : (schedule?.inventory_item_id ?? itemId ?? null),
        title: title.trim(),
        service_date: date,
        cost: money === 'invalid' ? null : money,
        technician_name: techName.trim() || null,
        technician_contact: techContact.trim() || null,
        description: description.trim() || null,
      })
      onClose()
    } catch (err) {
      setErrors({ ...next, form: getErrorMessage(err, 'Could not save the service record.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={record ? 'Edit service record' : 'Log a service'}
      description={!record && schedule ? `The next "${schedule.title}" will be scheduled automatically.` : undefined}
      icon={<ClipboardCheck />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="service-form" loading={saving}>
            {record ? 'Save changes' : 'Save service'}
          </Button>
        </>
      }
    >
      <form id="service-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Input label="Service" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={120} placeholder="e.g. Aircon chemical wash" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} error={errors.date} />
          <Input label="Cost (RM)" inputMode="decimal" placeholder="0.00" value={cost} onChange={(e) => setCost(e.target.value)} error={errors.cost} hint="Optional" />
          <Input label="Technician / company" value={techName} onChange={(e) => setTechName(e.target.value)} maxLength={100} hint="Optional" />
          <Input label="Phone or e-mail" value={techContact} onChange={(e) => setTechContact(e.target.value)} maxLength={100} hint="Optional" inputMode="tel" />
        </div>
        <Textarea label="What was done" hint="Optional" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={3} />
        <FormError message={errors.form} />
      </form>
    </Modal>
  )
}
