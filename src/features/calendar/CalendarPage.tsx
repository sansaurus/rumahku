import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bell, CalendarDays, ChevronLeft, ChevronRight, MapPin, Plus } from 'lucide-react'
import { LiveBadge } from '@/components/layout/LiveBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { AvatarStack, Button, Card, ConfirmDialog, EmptyState, ErrorState, SegmentedControl, Skeleton, useToast } from '@/components/ui'
import { useActiveHousehold } from '@/features/households/household-context'
import { hasId, useLiveQuery } from '@/hooks/useLiveQuery'
import { cn } from '@/lib/cn'
import { formatTime, sameDay, startOfWeek, toISODate } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { displayName } from '@/lib/format'
import type { CalendarEvent } from '@/types/app'
import { createEvent, deleteEvent, fetchEvents, reminderLabel, updateEvent, type EventInput } from './api'
import { EventForm } from './EventForm'

type View = 'month' | 'week' | 'day'
const HOUR_PX = 48
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function addDaysDate(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

function dayStart(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function overlapsDay(e: CalendarEvent, day: Date) {
  const s = dayStart(day)
  const end = addDaysDate(s, 1)
  return new Date(e.starts_at) < end && new Date(e.ends_at) >= s
}

function useEventColor() {
  const { memberByUserId } = useActiveHousehold()
  return useCallback((e: CalendarEvent) => memberByUserId(e.member_ids[0])?.color ?? '#789780', [memberByUserId])
}

export function CalendarPage() {
  const { active } = useActiveHousehold()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<View>(() => (window.matchMedia?.('(max-width: 767px)').matches ? 'day' : 'month'))
  const [cursor, setCursor] = useState(() => dayStart(new Date()))
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CalendarEvent | null>(null)
  const [defaultStart, setDefaultStart] = useState(() => new Date())
  const [deleting, setDeleting] = useState<CalendarEvent | null>(null)
  const [deletingBusy, setDeletingBusy] = useState(false)

  const days = useMemo(() => {
    if (view === 'day') return [cursor]
    if (view === 'week') return Array.from({ length: 7 }, (_, i) => addDaysDate(startOfWeek(cursor), i))
    const first = startOfWeek(new Date(cursor.getFullYear(), cursor.getMonth(), 1))
    return Array.from({ length: 42 }, (_, i) => addDaysDate(first, i))
  }, [view, cursor])
  const rangeStart = days[0]
  const rangeEnd = addDaysDate(days[days.length - 1], 1)

  const fetcher = useCallback(() => fetchEvents(active.id, rangeStart, rangeEnd), [active.id, rangeStart, rangeEnd])
  const { data: events, loading, error, status, reload } = useLiveQuery<CalendarEvent[]>(
    `calendar:${toISODate(rangeStart)}:${days.length}`,
    active.id,
    ['calendar_events'],
    fetcher,
    [],
    hasId,
  )

  const openNew = useCallback((start?: Date) => {
    const s = start ?? (() => {
      const d = new Date()
      d.setMinutes(0, 0, 0)
      d.setHours(d.getHours() + 1)
      return d
    })()
    setEditing(null)
    setDefaultStart(s)
    setFormOpen(true)
  }, [])

  useEffect(() => {
    if (params.get('new') === '1') {
      openNew()
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams, openNew])

  function move(dir: -1 | 1) {
    setCursor((c) => {
      if (view === 'day') return addDaysDate(c, dir)
      if (view === 'week') return addDaysDate(c, 7 * dir)
      return new Date(c.getFullYear(), c.getMonth() + dir, 1)
    })
  }

  const title =
    view === 'month'
      ? cursor.toLocaleDateString('en-MY', { month: 'long', year: 'numeric' })
      : view === 'week'
        ? `${days[0].toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })}`
        : cursor.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  async function save(input: EventInput) {
    if (editing) {
      await updateEvent(editing.id, input)
      toast.success('Event updated')
    } else {
      await createEvent(active.id, input)
      toast.success(`${input.title} added to the calendar`)
    }
    await reload()
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeletingBusy(true)
    try {
      await deleteEvent(deleting.id)
      toast.success('Event deleted')
      setDeleting(null)
      setFormOpen(false)
      await reload()
    } catch (e) {
      toast.error('Could not delete the event', getErrorMessage(e))
    } finally {
      setDeletingBusy(false)
    }
  }

  const openEvent = (e: CalendarEvent) => {
    setEditing(e)
    setFormOpen(true)
  }

  return (
    <>
      <PageHeader
        title="Calendar"
        subtitle="Family appointments, school events and important dates — in one shared calendar."
        eyebrow={<LiveBadge status={status} />}
        actions={
          <Button leftIcon={<Plus className="size-4" />} onClick={() => openNew()}>
            New event
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCursor(dayStart(new Date()))}>
              Today
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Previous" onClick={() => move(-1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Next" onClick={() => move(1)}>
              <ChevronRight className="size-4" />
            </Button>
            <h2 className="text-section-title ml-1 truncate" aria-live="polite">
              {title}
            </h2>
          </div>
          <SegmentedControl
            label="Calendar view"
            value={view}
            onChange={setView}
            options={[
              { value: 'month', label: 'Month' },
              { value: 'week', label: 'Week' },
              { value: 'day', label: 'Day' },
            ]}
          />
        </div>

        {error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : loading && events.length === 0 ? (
          <div className="p-5">
            <Skeleton className="h-96 w-full" />
          </div>
        ) : view === 'month' ? (
          <MonthGrid
            days={days}
            month={cursor.getMonth()}
            events={events}
            onDay={(d) => {
              setCursor(d)
              setView('day')
            }}
            onAdd={(d) => openNew(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9))}
            onEvent={openEvent}
          />
        ) : (
          <>
            <div className={cn(view === 'week' && 'hidden md:block')}>
              <TimeGrid days={days} events={events} onSlot={openNew} onEvent={openEvent} />
            </div>
            {view === 'week' && (
              <div className="md:hidden">
                <Agenda days={days} events={events} onEvent={openEvent} />
              </div>
            )}
          </>
        )}
      </Card>

      <EventForm
        open={formOpen}
        event={editing}
        defaultStart={defaultStart}
        onClose={() => setFormOpen(false)}
        onSubmit={save}
        onDelete={() => editing && setDeleting(editing)}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete event?"
        description={deleting ? `"${deleting.title}" will be removed from everyone's calendar.` : ''}
        confirmLabel="Delete"
        loading={deletingBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}

function EventChip({ e, onClick, showTime = true }: { e: CalendarEvent; onClick: () => void; showTime?: boolean }) {
  const color = useEventColor()(e)
  return (
    <button
      type="button"
      onClick={(ev) => {
        ev.stopPropagation()
        onClick()
      }}
      className="flex w-full min-w-0 items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium leading-4 text-ink hover:brightness-95"
      style={{ backgroundColor: `${color}22`, boxShadow: `inset 2px 0 0 ${color}` }}
      title={e.title}
    >
      {showTime && !e.all_day && <span className="shrink-0 text-ink-soft tabular-nums">{formatTime(e.starts_at).replace(/\s/g, '')}</span>}
      <span className="truncate">{e.title}</span>
    </button>
  )
}

function MonthGrid({
  days,
  month,
  events,
  onDay,
  onAdd,
  onEvent,
}: {
  days: Date[]
  month: number
  events: CalendarEvent[]
  onDay: (d: Date) => void
  onAdd: (d: Date) => void
  onEvent: (e: CalendarEvent) => void
}) {
  const today = new Date()
  return (
    <div>
      <div className="grid grid-cols-7 border-b border-line bg-subtle/60">
        {WEEKDAYS.map((w) => (
          <div key={w} className="text-overline px-2 py-2 text-center text-muted">
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const dayEvents = events.filter((e) => overlapsDay(e, d)).sort((a, b) => Number(b.all_day) - Number(a.all_day) || a.starts_at.localeCompare(b.starts_at))
          const inMonth = d.getMonth() === month
          const isToday = sameDay(d, today)
          return (
            <div
              key={d.toISOString()}
              role="button"
              tabIndex={0}
              aria-label={`${d.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long' })}, ${dayEvents.length} events. Add event`}
              onClick={() => onAdd(d)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onAdd(d)
              }}
              className={cn(
                'group min-h-[84px] cursor-pointer border-b border-r border-line p-1 transition-colors hover:bg-sage-50/50 sm:min-h-[112px] sm:p-1.5 [&:nth-child(7n)]:border-r-0',
                !inMonth && 'bg-subtle/40',
              )}
            >
              <div className="mb-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDay(d)
                  }}
                  className={cn(
                    'flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums hover:bg-sage-100',
                    isToday ? 'bg-sage-800 text-white hover:bg-sage-900' : inMonth ? 'text-ink' : 'text-muted',
                  )}
                  aria-label={`Open ${d.toDateString()}`}
                >
                  {d.getDate()}
                </button>
                <Plus className="size-3.5 text-muted opacity-0 group-hover:opacity-100" aria-hidden />
              </div>
              <div className="hidden space-y-0.5 sm:block">
                {dayEvents.slice(0, 3).map((e) => (
                  <EventChip key={e.id} e={e} onClick={() => onEvent(e)} />
                ))}
                {dayEvents.length > 3 && (
                  <button
                    type="button"
                    className="px-1.5 text-[11px] font-semibold text-sage-700 hover:underline"
                    onClick={(ev) => {
                      ev.stopPropagation()
                      onDay(d)
                    }}
                  >
                    +{dayEvents.length - 3} more
                  </button>
                )}
              </div>
              {dayEvents.length > 0 && (
                <div className="flex flex-wrap gap-0.5 px-1 sm:hidden" aria-hidden>
                  {dayEvents.slice(0, 4).map((e) => (
                    <DotFor key={e.id} e={e} />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function DotFor({ e }: { e: CalendarEvent }) {
  const color = useEventColor()(e)
  return <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} />
}

interface Placed {
  e: CalendarEvent
  top: number
  height: number
  col: number
  cols: number
}

function layoutDay(day: Date, events: CalendarEvent[]): Placed[] {
  const s = dayStart(day).getTime()
  const end = s + 86_400_000
  const timed = events
    .filter((e) => !e.all_day && overlapsDay(e, day))
    .map((e) => {
      const a = Math.max(new Date(e.starts_at).getTime(), s)
      const b = Math.min(Math.max(new Date(e.ends_at).getTime(), a + 20 * 60_000), end)
      return { e, a, b }
    })
    .sort((x, y) => x.a - y.a || y.b - x.b)
  const placed: Placed[] = []
  let cluster: Array<{ p: Placed; b: number }> = []
  let clusterEnd = -1
  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.p.col + 1))
    for (const c of cluster) c.p.cols = cols
    cluster = []
  }
  for (const t of timed) {
    if (t.a >= clusterEnd) flush()
    const used = new Set(cluster.filter((c) => c.b > t.a).map((c) => c.p.col))
    let col = 0
    while (used.has(col)) col++
    const p: Placed = { e: t.e, top: ((t.a - s) / 3_600_000) * HOUR_PX, height: Math.max(((t.b - t.a) / 3_600_000) * HOUR_PX, 20), col, cols: 1 }
    placed.push(p)
    cluster.push({ p, b: t.b })
    clusterEnd = Math.max(clusterEnd, t.b)
  }
  flush()
  return placed
}

function TimeGrid({ days, events, onSlot, onEvent }: { days: Date[]; events: CalendarEvent[]; onSlot: (d: Date) => void; onEvent: (e: CalendarEvent) => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const color = useEventColor()
  const { memberByUserId } = useActiveHousehold()
  const now = new Date()
  // Open at 7am, or earlier if an event in view starts before then.
  const rangeStart = days[0].getTime()
  const firstHour = events
    .filter((e) => !e.all_day)
    .reduce((h, e) => {
      const start = new Date(e.starts_at)
      return start.getTime() < rangeStart ? 0 : Math.min(h, start.getHours())
    }, 7)
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, firstHour - 0.5) * HOUR_PX
  }, [days.length, rangeStart, firstHour])
  const allDay = days.map((d) => events.filter((e) => e.all_day && overlapsDay(e, d)))
  const hasAllDay = allDay.some((a) => a.length > 0)
  const cols = `3.5rem repeat(${days.length}, minmax(0, 1fr))`
  return (
    <div>
      {days.length > 1 && (
        <div className="grid border-b border-line bg-subtle/60" style={{ gridTemplateColumns: cols }}>
          <div />
          {days.map((d) => (
            <div key={d.toISOString()} className={cn('px-2 py-2 text-center text-xs font-semibold', sameDay(d, now) ? 'text-sage-800' : 'text-ink-soft')}>
              {d.toLocaleDateString('en-MY', { weekday: 'short' })} <span className={cn('ml-0.5 inline-flex size-6 items-center justify-center rounded-full tabular-nums', sameDay(d, now) && 'bg-sage-800 text-white')}>{d.getDate()}</span>
            </div>
          ))}
        </div>
      )}
      {hasAllDay && (
        <div className="grid border-b border-line" style={{ gridTemplateColumns: cols }}>
          <div className="text-meta px-2 py-2 text-right">All day</div>
          {allDay.map((list, i) => (
            <div key={i} className="space-y-0.5 border-l border-line p-1">
              {list.map((e) => (
                <EventChip key={e.id} e={e} onClick={() => onEvent(e)} showTime={false} />
              ))}
            </div>
          ))}
        </div>
      )}
      <div ref={scroller} className="max-h-[60vh] overflow-y-auto">
        <div className="relative grid" style={{ gridTemplateColumns: cols, height: 24 * HOUR_PX }}>
          <div className="relative">
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} className="text-meta absolute right-2 -translate-y-1/2 tabular-nums" style={{ top: h * HOUR_PX }}>
                {h === 0 ? '' : new Date(2000, 0, 1, h).toLocaleTimeString('en-MY', { hour: 'numeric' })}
              </div>
            ))}
          </div>
          {days.map((d) => (
            <div key={d.toISOString()} className="relative border-l border-line">
              {Array.from({ length: 24 }, (_, h) => (
                <button
                  key={h}
                  type="button"
                  aria-label={`Add event ${d.toDateString()} ${h}:00`}
                  onClick={() => onSlot(new Date(d.getFullYear(), d.getMonth(), d.getDate(), h))}
                  className="absolute inset-x-0 border-t border-line/70 hover:bg-sage-50/60"
                  style={{ top: h * HOUR_PX, height: HOUR_PX }}
                />
              ))}
              {sameDay(d, now) && (
                <div className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-accent-600" style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR_PX }}>
                  <span className="absolute -left-1 -top-1 size-2.5 rounded-full bg-accent-600" />
                </div>
              )}
              {layoutDay(d, events).map((p) => {
                const c = color(p.e)
                const people = p.e.member_ids.map((id) => memberByUserId(id)).filter(Boolean)
                return (
                  <button
                    key={p.e.id}
                    type="button"
                    onClick={() => onEvent(p.e)}
                    className="absolute z-[5] overflow-hidden rounded-lg px-2 py-1 text-left text-xs shadow-card hover:brightness-95"
                    style={{
                      top: p.top + 1,
                      height: p.height - 2,
                      left: `calc(${(p.col / p.cols) * 100}% + 2px)`,
                      width: `calc(${100 / p.cols}% - 4px)`,
                      backgroundColor: `${c}26`,
                      boxShadow: `inset 3px 0 0 ${c}`,
                    }}
                  >
                    <p className="truncate font-semibold text-ink">{p.e.title}</p>
                    {p.height > 34 && (
                      <p className="truncate text-ink-soft">
                        {formatTime(p.e.starts_at)} – {formatTime(p.e.ends_at)}
                      </p>
                    )}
                    {p.height > 56 && people.length > 0 && (
                      <p className="truncate text-ink-soft">{people.map((m) => displayName(m!.profile)).join(', ')}</p>
                    )}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Agenda({ days, events, onEvent }: { days: Date[]; events: CalendarEvent[]; onEvent: (e: CalendarEvent) => void }) {
  const { memberByUserId } = useActiveHousehold()
  const color = useEventColor()
  const any = days.some((d) => events.some((e) => overlapsDay(e, d)))
  if (!any) return <EmptyState icon={<CalendarDays />} title="Nothing planned this week" description="Tap New event to add an appointment or activity." />
  return (
    <ul className="divide-y divide-line">
      {days.map((d) => {
        const list = events.filter((e) => overlapsDay(e, d))
        if (list.length === 0) return null
        return (
          <li key={d.toISOString()} className="px-4 py-3">
            <p className="text-overline mb-2 text-muted">{d.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
            <div className="space-y-2">
              {list.map((e) => (
                <button key={e.id} type="button" onClick={() => onEvent(e)} className="flex w-full items-start gap-3 rounded-lg p-2 text-left hover:bg-subtle">
                  <span className="mt-1 h-9 w-1 shrink-0 rounded-full" style={{ backgroundColor: color(e) }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{e.title}</span>
                    <span className="text-meta flex flex-wrap items-center gap-x-2">
                      {e.all_day ? 'All day' : `${formatTime(e.starts_at)} – ${formatTime(e.ends_at)}`}
                      {e.location && (
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="size-3" />
                          {e.location}
                        </span>
                      )}
                      {e.reminder_minutes !== null && (
                        <span className="inline-flex items-center gap-0.5" title={reminderLabel(e.reminder_minutes) ?? ''}>
                          <Bell className="size-3" />
                        </span>
                      )}
                    </span>
                  </span>
                  <AvatarStack
                    size="xs"
                    people={e.member_ids
                      .map((id) => memberByUserId(id))
                      .filter((m): m is NonNullable<typeof m> => !!m)
                      .map((m) => ({ id: m.user_id, name: displayName(m.profile), color: m.color }))}
                  />
                </button>
              ))}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
