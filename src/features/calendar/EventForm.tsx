import { useEffect, useState, type FormEvent } from 'react'
import { CalendarDays, Trash2 } from 'lucide-react'
import { Button, Checkbox, Input, Modal, Select, Textarea } from '@/components/ui'
import { useActiveHousehold } from '@/features/households/household-context'
import { MemberChips } from '@/features/households/members-ui'
import { parseISODate, toISODate } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import type { CalendarEvent } from '@/types/app'
import { reminderOptions, type EventInput } from './api'

interface Props {
  open: boolean
  event: CalendarEvent | null
  /** Suggested start for a new event. */
  defaultStart: Date
  onClose: () => void
  onSubmit: (input: EventInput) => Promise<void>
  onDelete?: () => void
}

function hhmm(d: Date) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function combine(date: string, time: string): Date {
  const d = parseISODate(date)
  const [h, m] = time.split(':').map(Number)
  d.setHours(h || 0, m || 0, 0, 0)
  return d
}

export function EventForm({ open, event, defaultStart, onClose, onSubmit, onDelete }: Props) {
  const { members } = useActiveHousehold()
  const [title, setTitle] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [startDate, setStartDate] = useState('')
  const [startTime, setStartTime] = useState('09:00')
  const [endDate, setEndDate] = useState('')
  const [endTime, setEndTime] = useState('10:00')
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [reminder, setReminder] = useState('')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    const s = event ? new Date(event.starts_at) : defaultStart
    const e = event ? new Date(event.ends_at) : new Date(defaultStart.getTime() + 60 * 60_000)
    setTitle(event?.title ?? '')
    setAllDay(event?.all_day ?? false)
    setStartDate(toISODate(s))
    setStartTime(hhmm(s))
    setEndDate(toISODate(e))
    setEndTime(hhmm(e))
    setMemberIds(event?.member_ids ?? [])
    setReminder(event ? (event.reminder_minutes === null ? '' : String(event.reminder_minutes)) : '60')
    setLocation(event?.location ?? '')
    setDescription(event?.description ?? '')
    setErrors({})
  }, [open, event, defaultStart])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const start = allDay ? combine(startDate, '00:00') : combine(startDate, startTime)
    const end = allDay ? combine(endDate || startDate, '23:59') : combine(endDate || startDate, endTime)
    const next: Record<string, string | null> = {
      title: title.trim() ? null : 'Give the event a name.',
      start: startDate ? null : 'Choose a date.',
      end: end < start ? 'The end must be after the start.' : null,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSaving(true)
    try {
      const current = new Set(members.map((m) => m.user_id))
      await onSubmit({
        title: title.trim(),
        description: description.trim() || null,
        location: location.trim() || null,
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        all_day: allDay,
        member_ids: memberIds.filter((id) => current.has(id)),
        reminder_minutes: reminder === '' ? null : Number(reminder),
      })
      onClose()
    } catch (err) {
      setErrors({ form: getErrorMessage(err, 'Could not save the event.') })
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
      title={event ? 'Edit event' : 'New event'}
      icon={<CalendarDays />}
      footer={
        <>
          {event && onDelete && (
            <Button variant="ghost" className="mr-auto text-danger-600" leftIcon={<Trash2 className="size-4" />} onClick={onDelete} disabled={saving}>
              Delete
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="event-form" loading={saving}>
            {event ? 'Save changes' : 'Add event'}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Input label="Event" placeholder="e.g. Dentist appointment" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={120} required data-autofocus />
        <Checkbox checked={allDay} onChange={setAllDay} label="All day" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Input
            label="Starts"
            type="date"
            value={startDate}
            onChange={(e) => {
              const v = e.target.value
              if (endDate && v && endDate < v) setEndDate(v)
              if (!endDate || endDate === startDate) setEndDate(v)
              setStartDate(v)
            }}
            error={errors.start}
            wrapperClassName={allDay ? 'col-span-1 sm:col-span-2' : undefined}
          />
          {!allDay && <Input label="Time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />}
          <Input label="Ends" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} error={errors.end} wrapperClassName={allDay ? 'col-span-1 sm:col-span-2' : undefined} />
          {!allDay && <Input label="Time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />}
        </div>
        <MemberChips label="Who is it for?" value={memberIds} onChange={setMemberIds} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Reminder" value={reminder} onChange={(e) => setReminder(e.target.value)} options={reminderOptions} hint="Shown in the bell for everyone" />
          <Input label="Location" hint="Optional" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={200} />
        </div>
        <Textarea label="Description" hint="Optional" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={2} />
        {errors.form && (
          <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
            {errors.form}
          </p>
        )}
      </form>
    </Modal>
  )
}
