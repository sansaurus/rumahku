import { useEffect, useState, type FormEvent } from 'react'
import { CircleDollarSign, Receipt } from 'lucide-react'
import { Button, Checkbox, Input, Modal, Select, Textarea } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useActiveHousehold } from '@/features/households/household-context'
import { MemberChips, MemberSelect } from '@/features/households/members-ui'
import { parseMoney } from '@/features/maintenance/forms'
import { getErrorMessage } from '@/lib/errors'
import { formatCurrency } from '@/lib/format'
import type { Bill } from '@/types/app'
import type { BillCategory, BillInput, BillRecurrence } from './api'
import { billCategories, recurrenceLabels } from './meta'

function FormError({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
      {message}
    </p>
  )
}

export function BillForm({ open, bill, today, onClose, onSubmit }: { open: boolean; bill: Bill | null; today: string; onClose: () => void; onSubmit: (input: BillInput) => Promise<void> }) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState<BillCategory>('electricity')
  const [amount, setAmount] = useState('')
  const [due, setDue] = useState('')
  const [recurrence, setRecurrence] = useState<BillRecurrence>('monthly')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(bill?.name ?? '')
    setCategory((bill?.category as BillCategory) ?? 'electricity')
    setAmount(bill ? String(bill.amount) : '')
    setDue(bill?.due_date ?? today)
    setRecurrence((bill?.recurrence as BillRecurrence) ?? 'monthly')
    setReference(bill?.reference ?? '')
    setNotes(bill?.notes ?? '')
    setErrors({})
  }, [open, bill, today])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const money = parseMoney(amount)
    const next = {
      name: name.trim() ? null : 'Name the bill, e.g. TNB electricity.',
      amount: typeof money === 'number' && money > 0 ? null : 'Enter the amount, e.g. 120.50.',
      due: due ? null : 'Choose the due date.',
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await onSubmit({ name: name.trim(), category, amount: money as number, due_date: due, recurrence, reference: reference.trim() || null, notes: notes.trim() || null })
      onClose()
    } catch (err) {
      setErrors({ ...next, form: getErrorMessage(err, 'Could not save the bill.') } as typeof next)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={bill ? 'Edit bill' : 'Add bill'}
      icon={<Receipt />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="bill-form" loading={saving}>
            {bill ? 'Save changes' : 'Add bill'}
          </Button>
        </>
      }
    >
      <form id="bill-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Input label="Bill" placeholder="e.g. TNB electricity" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} maxLength={120} data-autofocus />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Type"
            value={category}
            onChange={(e) => {
              const c = e.target.value as BillCategory
              setCategory(c)
              if (!name.trim()) setName(billCategories[c].label)
            }}
            options={Object.entries(billCategories).map(([value, m]) => ({ value, label: m.label }))}
          />
          <Input label="Amount (RM)" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} />
          <Input label={bill && bill.recurrence !== 'none' ? 'Next due date' : 'Due date'} type="date" value={due} onChange={(e) => setDue(e.target.value)} error={errors.due} />
          <Select label="Repeats" value={recurrence} onChange={(e) => setRecurrence(e.target.value as BillRecurrence)} options={Object.entries(recurrenceLabels).map(([value, label]) => ({ value, label }))} />
        </div>
        <Input label="Account / reference no." hint="Optional" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} />
        <Textarea label="Notes" hint="Optional" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={2} />
        <FormError message={(errors as Record<string, string | null>).form} />
      </form>
    </Modal>
  )
}

export function PayBillForm({
  bill,
  today,
  onClose,
  onSubmit,
}: {
  bill: Bill | null
  today: string
  onClose: () => void
  onSubmit: (p: { amount: number; paidOn: string; paidBy: string; splitWith: string[] | null }) => Promise<void>
}) {
  const { user } = useAuth()
  const { members } = useActiveHousehold()
  const [amount, setAmount] = useState('')
  const [paidOn, setPaidOn] = useState('')
  const [paidBy, setPaidBy] = useState<string | null>(null)
  const [split, setSplit] = useState(false)
  const [splitWith, setSplitWith] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!bill) return
    setAmount(String(bill.amount))
    setPaidOn(today)
    setPaidBy(user?.id ?? null)
    setSplit(false)
    setSplitWith(members.map((m) => m.user_id))
    setErrors({})
  }, [bill, today, user?.id, members])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const money = parseMoney(amount)
    const next = {
      amount: typeof money === 'number' && money > 0 ? null : 'Enter the amount paid.',
      paidBy: paidBy ? null : 'Choose who paid.',
      split: split && splitWith.length === 0 ? 'Choose who shares the bill.' : null,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await onSubmit({ amount: money as number, paidOn: paidOn || today, paidBy: paidBy!, splitWith: split ? splitWith : null })
      onClose()
    } catch (err) {
      setErrors({ ...next, form: getErrorMessage(err, 'Could not record the payment.') })
    } finally {
      setSaving(false)
    }
  }

  const n = splitWith.length
  const each = typeof parseMoney(amount) === 'number' && n > 0 ? (parseMoney(amount) as number) / n : null

  return (
    <Modal
      open={!!bill}
      onClose={onClose}
      dismissible={!saving}
      title={bill ? `Pay ${bill.name}` : 'Pay bill'}
      description={bill && bill.recurrence !== 'none' ? 'The bill moves to its next due date after this payment.' : undefined}
      icon={<CircleDollarSign />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="pay-bill-form" loading={saving}>
            Mark as paid
          </Button>
        </>
      }
    >
      <form id="pay-bill-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Amount paid (RM)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} data-autofocus />
          <Input label="Paid on" type="date" value={paidOn} max={today} onChange={(e) => setPaidOn(e.target.value)} />
        </div>
        <MemberSelect label="Paid by" value={paidBy} onChange={setPaidBy} error={errors.paidBy} />
        <div className="rounded-xl border border-line p-3">
          <Checkbox checked={split} onChange={setSplit} label="Split this bill with the household" hint="Adds it to Expenses so balances update automatically." />
          {split && (
            <div className="mt-3 border-t border-line pt-3">
              <MemberChips label="Shared between" value={splitWith} onChange={setSplitWith} />
              {errors.split ? (
                <p className="mt-2 text-xs font-medium text-danger-500">{errors.split}</p>
              ) : (
                each !== null && <p className="text-meta mt-2">About {formatCurrency(each)} each</p>
              )}
            </div>
          )}
        </div>
        <FormError message={errors.form} />
      </form>
    </Modal>
  )
}
