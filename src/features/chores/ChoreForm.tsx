import { useEffect, useState, type FormEvent } from 'react'
import { ListChecks } from 'lucide-react'
import { Button, Input, Modal, Select, Textarea } from '@/components/ui'
import { MemberSelect } from '@/features/households/members-ui'
import { getErrorMessage } from '@/lib/errors'
import type { Chore } from '@/types/app'
import type { ChoreInput, ChorePriority, ChoreRecurrence } from './api'
import { recurrenceOptions } from './meta'

interface Props {
  open: boolean
  chore: Chore | null
  defaultDue: string
  onClose: () => void
  onSubmit: (input: ChoreInput) => Promise<void>
}

const unitFor: Record<ChoreRecurrence, string> = { none: '', daily: 'days', weekly: 'weeks', monthly: 'months' }

export function ChoreForm({ open, chore, defaultDue, onClose, onSubmit }: Props) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [assignedTo, setAssignedTo] = useState<string | null>(null)
  const [priority, setPriority] = useState<ChorePriority>('medium')
  const [recurrence, setRecurrence] = useState<ChoreRecurrence>('none')
  const [every, setEvery] = useState('1')
  const [due, setDue] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setTitle(chore?.title ?? '')
    setDescription(chore?.description ?? '')
    setAssignedTo(chore?.assigned_to ?? null)
    setPriority((chore?.priority as ChorePriority) ?? 'medium')
    setRecurrence((chore?.recurrence as ChoreRecurrence) ?? 'none')
    setEvery(String(chore?.recurrence_interval ?? 1))
    setDue(chore ? (chore.due_date ?? '') : defaultDue)
    setErrors({})
  }, [open, chore, defaultDue])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const n = Number(every)
    const next: Record<string, string | null> = {
      title: title.trim() ? null : 'Give the chore a name.',
      due: recurrence !== 'none' && !due ? 'Repeating chores need a first due date.' : null,
      interval: recurrence !== 'none' && (!Number.isInteger(n) || n < 1 || n > 30) ? 'Enter a number from 1 to 30.' : null,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || null,
        assigned_to: assignedTo,
        priority,
        recurrence,
        recurrence_interval: recurrence === 'none' ? 1 : n,
        due_date: due || null,
      })
      onClose()
    } catch (err) {
      setErrors({ form: getErrorMessage(err, 'Could not save the chore.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={chore ? 'Edit chore' : 'Add chore'}
      icon={<ListChecks />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="chore-form" loading={saving}>
            {chore ? 'Save changes' : 'Add chore'}
          </Button>
        </>
      }
    >
      <form id="chore-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Input label="Chore" placeholder="e.g. Take out the rubbish" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={120} required data-autofocus />
        <div className="grid gap-4 sm:grid-cols-2">
          <MemberSelect label="Assigned to" value={assignedTo} onChange={setAssignedTo} allowNone noneLabel="Anyone" />
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as ChorePriority)}
            options={[
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={recurrence === 'none' ? 'Due date' : 'Next due'} type="date" value={due} onChange={(e) => setDue(e.target.value)} error={errors.due} hint={recurrence === 'none' ? 'Optional' : undefined} />
          <Select label="Repeats" value={recurrence} onChange={(e) => setRecurrence(e.target.value as ChoreRecurrence)} options={recurrenceOptions} />
        </div>
        {recurrence !== 'none' && (
          <Input
            label="Repeat every"
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            value={every}
            onChange={(e) => setEvery(e.target.value)}
            error={errors.interval}
            hint={`${unitFor[recurrence]} · when it's done, the next due date is set automatically`}
          />
        )}
        <Textarea label="Notes" hint="Optional" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={2} />
        {errors.form && (
          <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
            {errors.form}
          </p>
        )}
      </form>
    </Modal>
  )
}
