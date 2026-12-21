import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowRight, HandCoins, Wallet } from 'lucide-react'
import { Avatar, Button, Input, Modal, SegmentedControl, Select, Textarea } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useActiveHousehold } from '@/features/households/household-context'
import { MemberSelect } from '@/features/households/members-ui'
import { parseMoney } from '@/features/maintenance/forms'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { displayName, formatCurrency } from '@/lib/format'
import { equalShares, type ExpenseCategory, type ExpenseInput, type ExpenseWithShares } from './api'
import { expenseCategories } from './meta'

function FormError({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
      {message}
    </p>
  )
}

export function ExpenseForm({
  open,
  expense,
  today,
  onClose,
  onSubmit,
}: {
  open: boolean
  expense: ExpenseWithShares | null
  today: string
  onClose: () => void
  onSubmit: (input: ExpenseInput) => Promise<void>
}) {
  const { user } = useAuth()
  const { members } = useActiveHousehold()
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [paidBy, setPaidBy] = useState<string | null>(null)
  const [spentOn, setSpentOn] = useState('')
  const [category, setCategory] = useState<ExpenseCategory>('groceries')
  const [notes, setNotes] = useState('')
  const [method, setMethod] = useState<'equal' | 'custom'>('equal')
  const [included, setIncluded] = useState<string[]>([])
  const [custom, setCustom] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setDescription(expense?.description ?? '')
    setAmount(expense ? String(expense.amount) : '')
    setPaidBy(expense?.paid_by ?? user?.id ?? null)
    setSpentOn(expense?.spent_on ?? today)
    setCategory((expense?.category as ExpenseCategory) ?? 'groceries')
    setNotes(expense?.notes ?? '')
    setMethod((expense?.split_method as 'equal' | 'custom') ?? 'equal')
    setIncluded(expense ? expense.expense_shares.map((s) => s.user_id) : members.map((m) => m.user_id))
    setCustom(expense ? Object.fromEntries(expense.expense_shares.map((s) => [s.user_id, String(s.amount)])) : {})
    setErrors({})
  }, [open, expense, user?.id, members, today])

  // Keep the household's order so the "extra sen" rule is predictable.
  const people = useMemo(() => members.filter((m) => included.includes(m.user_id)).map((m) => m.user_id), [members, included])
  const total = parseMoney(amount)
  const totalNum = typeof total === 'number' ? total : 0
  const equal = useMemo(() => equalShares(totalNum, people.length), [totalNum, people.length])
  const customSum = people.reduce((s, id) => s + (Number(custom[id]) || 0), 0)
  const left = Math.round((totalNum - customSum) * 100) / 100

  async function submit(e: FormEvent) {
    e.preventDefault()
    const amounts = people.map((id) => parseMoney(custom[id] ?? ''))
    const next = {
      description: description.trim() ? null : 'What was it for?',
      amount: typeof total === 'number' && total > 0 ? null : 'Enter the amount, e.g. 85.40.',
      paidBy: paidBy ? null : 'Choose who paid.',
      split:
        people.length === 0
          ? 'Choose at least one person.'
          : method === 'custom' && amounts.some((a) => a === 'invalid')
            ? 'Shares must be amounts like 12.50.'
            : method === 'custom' && left !== 0
              ? `The shares must add up to ${formatCurrency(totalNum)} (${left > 0 ? `${formatCurrency(left)} left` : `${formatCurrency(-left)} too much`}).`
              : null,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await onSubmit({
        description: description.trim(),
        amount: totalNum,
        paidBy: paidBy!,
        spentOn: spentOn || today,
        category,
        notes: notes.trim() || null,
        splitMethod: method,
        participants: people,
        customAmounts: method === 'custom' ? amounts.map((a) => (typeof a === 'number' ? a : 0)) : null,
      })
      onClose()
    } catch (err) {
      setErrors({ ...next, form: getErrorMessage(err, 'Could not save the expense.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      size="lg"
      title={expense ? 'Edit expense' : 'Add expense'}
      icon={<Wallet />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="expense-form" loading={saving}>
            {expense ? 'Save changes' : 'Add expense'}
          </Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
          <Input label="Description" placeholder="e.g. Groceries at Mydin" value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} maxLength={120} data-autofocus />
          <Input label="Amount (RM)" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <MemberSelect label="Paid by" value={paidBy} onChange={setPaidBy} error={errors.paidBy} />
          <Input label="Date" type="date" value={spentOn} max={today} onChange={(e) => setSpentOn(e.target.value)} />
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} options={Object.entries(expenseCategories).map(([value, m]) => ({ value, label: m.label }))} />
        </div>

        <div role="group" aria-labelledby="split-label" className="rounded-xl border border-line p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span id="split-label" className="text-label text-ink">Split between</span>
            <SegmentedControl
              label="Split method"
              value={method}
              onChange={setMethod}
              options={[
                { value: 'equal', label: 'Equally' },
                { value: 'custom', label: 'Custom amounts' },
              ]}
            />
          </div>
          <ul className="mt-3 space-y-2">
            {members.map((m) => {
              const on = included.includes(m.user_id)
              const idx = people.indexOf(m.user_id)
              const name = displayName(m.profile)
              return (
                <li key={m.user_id} className="flex items-center gap-3">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      className="size-4 accent-sage-700"
                      checked={on}
                      onChange={(e) => setIncluded((list) => (e.target.checked ? [...list, m.user_id] : list.filter((x) => x !== m.user_id)))}
                    />
                    <Avatar name={name} color={m.color} size="xs" />
                    <span className={cn('truncate text-sm', on ? 'font-medium text-ink' : 'text-muted')}>{m.user_id === user?.id ? `${name} (you)` : name}</span>
                  </label>
                  {on &&
                    (method === 'equal' ? (
                      <span className="text-sm tabular-nums text-ink-soft">{formatCurrency(equal[idx] ?? 0)}</span>
                    ) : (
                      <input
                        aria-label={`Share for ${name}`}
                        inputMode="decimal"
                        placeholder="0.00"
                        value={custom[m.user_id] ?? ''}
                        onChange={(e) => setCustom((c) => ({ ...c, [m.user_id]: e.target.value }))}
                        className="h-9 w-28 rounded-control border border-line-strong bg-surface px-2.5 text-right text-sm tabular-nums focus:border-sage-500 focus:outline-none focus:ring-3 focus:ring-sage-500/20"
                      />
                    ))}
                </li>
              )
            })}
          </ul>
          {method === 'custom' && totalNum > 0 && (
            <p className={cn('mt-3 text-right text-xs font-semibold', left === 0 ? 'text-sage-700' : 'text-accent-700')}>
              {left === 0 ? 'Shares add up ✓' : left > 0 ? `${formatCurrency(left)} left to assign` : `${formatCurrency(-left)} over the total`}
            </p>
          )}
          {errors.split && <p className="mt-2 text-xs font-medium text-danger-500">{errors.split}</p>}
        </div>

        <Textarea label="Notes" hint="Optional" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={2} />
        <FormError message={errors.form} />
      </form>
    </Modal>
  )
}

export function SettleForm({
  open,
  preset,
  today,
  onClose,
  onSubmit,
}: {
  open: boolean
  preset: { from: string; to: string; amount: number } | null
  today: string
  onClose: () => void
  onSubmit: (s: { from: string; to: string; amount: number; settledOn: string; note: string | null }) => Promise<void>
}) {
  const { user } = useAuth()
  const { members } = useActiveHousehold()
  const [from, setFrom] = useState<string | null>(null)
  const [to, setTo] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setFrom(preset?.from ?? user?.id ?? null)
    setTo(preset?.to ?? members.find((m) => m.user_id !== user?.id)?.user_id ?? null)
    setAmount(preset ? preset.amount.toFixed(2) : '')
    setDate(today)
    setNote('')
    setErrors({})
  }, [open, preset, user?.id, members, today])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const money = parseMoney(amount)
    const next = {
      people: !from || !to ? 'Choose both people.' : from === to ? 'Choose two different people.' : null,
      amount: typeof money === 'number' && money > 0 ? null : 'Enter the amount repaid.',
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await onSubmit({ from: from!, to: to!, amount: money as number, settledOn: date || today, note: note.trim() || null })
      onClose()
    } catch (err) {
      setErrors({ ...next, form: getErrorMessage(err, 'Could not record the repayment.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title="Record a repayment"
      description="When someone pays another person back — by cash or transfer."
      icon={<HandCoins />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="settle-form" loading={saving}>
            Record repayment
          </Button>
        </>
      }
    >
      <form id="settle-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
          <MemberSelect label="Who paid" value={from} onChange={setFrom} />
          <ArrowRight className="mx-auto mb-3 hidden size-4 text-muted sm:block" aria-hidden />
          <MemberSelect label="Paid to" value={to} onChange={setTo} />
        </div>
        {errors.people && <p className="text-xs font-medium text-danger-500">{errors.people}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Amount (RM)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} data-autofocus />
          <Input label="Date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </div>
        <Input label="Note" hint="Optional, e.g. DuitNow transfer" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
        <FormError message={errors.form} />
      </form>
    </Modal>
  )
}
