import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, ListChecks, MapPin, Plus, Receipt, Refrigerator, Wrench } from 'lucide-react'
import { AvatarStack, Badge, Card, CardBody, CardHeader, CheckCircle, EmptyState, SkeletonRows, useToast } from '@/components/ui'
import type { BillCategory } from '@/features/bills/api'
import { billCategories } from '@/features/bills/meta'
import { completeChore } from '@/features/chores/api'
import { priorityMeta } from '@/features/chores/meta'
import type { ChorePriority } from '@/features/chores/api'
import { MemberLabel, useMemberInfo } from '@/features/households/members-ui'
import { dueBadge, dueState } from '@/features/maintenance/meta'
import { expiryLabel, expiryState } from '@/features/pantry/meta'
import { cn } from '@/lib/cn'
import { formatISODate, formatTime, relativeDay, toISODate } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { formatCurrency, formatQuantity } from '@/lib/format'
import type { Digest } from './useHouseholdDigest'

function ViewAll({ to, label = 'View all' }: { to: string; label?: string }) {
  return (
    <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-sage-700 hover:text-sage-900">
      {label} <ArrowRight className="size-3.5" />
    </Link>
  )
}

function AddLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-sm font-semibold text-sage-700 hover:text-sage-900">
      <Plus className="size-3.5" /> {children}
    </Link>
  )
}

interface SectionProps {
  digest: Digest
  loading: boolean
  today: string
  userId?: string
  onChanged?: () => void
}

export function TodaysChoresCard({ digest, loading, today, userId, onChanged }: SectionProps) {
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const due = digest.chores
    .filter((c) => c.due_date && c.due_date <= today)
    .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? '') || priorityMeta[b.priority as ChorePriority].rank - priorityMeta[a.priority as ChorePriority].rank)
  const shown = due.slice(0, 6)
  return (
    <Card>
      <CardHeader icon={<ListChecks />} title="Today's chores" description={due.length ? `${due.length} to do${due.some((c) => c.due_date! < today) ? ' · includes overdue' : ''}` : undefined} action={<ViewAll to="/chores" />} />
      <CardBody>
        {loading ? (
          <SkeletonRows rows={3} />
        ) : due.length === 0 ? (
          <EmptyState compact icon={<ListChecks />} title="Nothing due today" description="Enjoy the break — or plan ahead." action={<AddLink to="/chores?new=1">Add chore</AddLink>} />
        ) : (
          <ul className="-mx-2 divide-y divide-line">
            {shown.map((c) => {
              const overdue = c.due_date! < today
              return (
                <li key={c.id} className="flex items-center gap-3 px-2 py-2.5">
                  <CheckCircle
                    checked={busy === c.id}
                    label={`Mark ${c.title} as done`}
                    onChange={async () => {
                      setBusy(c.id)
                      try {
                        await completeChore(c.id)
                        toast.success(`${c.title} done`, 'Nice work!')
                        onChanged?.()
                      } catch (e) {
                        toast.error('Could not complete the chore', getErrorMessage(e))
                      } finally {
                        setBusy(null)
                      }
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{c.title}</p>
                    <p className={cn('text-meta truncate', overdue && 'font-semibold text-danger-600')}>{overdue ? `Overdue · ${relativeDay(c.due_date!, today).toLowerCase()}` : 'Due today'}</p>
                  </div>
                  {c.assigned_to ? <MemberLabel userId={c.assigned_to} you={userId} className="max-w-28" /> : <span className="text-meta">Anyone</span>}
                </li>
              )
            })}
          </ul>
        )}
        {due.length > shown.length && <p className="text-meta mt-2">+{due.length - shown.length} more on the chores page</p>}
      </CardBody>
    </Card>
  )
}

export function UpcomingEventsCard({ digest, loading, today }: SectionProps) {
  const info = useMemberInfo()
  const now = new Date()
  const events = digest.events.filter((e) => new Date(e.ends_at) >= now).slice(0, 5)
  return (
    <Card>
      <CardHeader icon={<CalendarDays />} title="Upcoming events" description="Next two weeks" action={<ViewAll to="/calendar" />} />
      <CardBody>
        {loading ? (
          <SkeletonRows rows={3} />
        ) : events.length === 0 ? (
          <EmptyState compact icon={<CalendarDays />} title="No upcoming events" description="Appointments, school events and family plans show up here." action={<AddLink to="/calendar?new=1">Add event</AddLink>} />
        ) : (
          <ul className="space-y-3">
            {events.map((e) => {
              const start = new Date(e.starts_at)
              const day = toISODate(start)
              const people = (e.member_ids ?? []).map((id) => ({ id, ...info(id) }))
              const isToday = day === today || start < now
              return (
                <li key={e.id} className="flex items-center gap-3">
                  <div className={cn('flex w-11 shrink-0 flex-col items-center rounded-lg py-1', isToday ? 'bg-sage-800 text-white' : 'bg-subtle text-ink')}>
                    <span className={cn('text-[10px] font-semibold uppercase', isToday ? 'text-sage-100' : 'text-muted')}>{formatISODate(day, { month: 'short' })}</span>
                    <span className="text-base font-bold leading-tight">{start.getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{e.title}</p>
                    <p className="text-meta flex items-center gap-1.5 truncate">
                      {relativeDay(day, today)} · {e.all_day ? 'All day' : formatTime(start)}
                      {e.location && (
                        <>
                          <MapPin className="size-3 shrink-0" />
                          <span className="truncate">{e.location}</span>
                        </>
                      )}
                    </p>
                  </div>
                  {people.length > 0 && <AvatarStack people={people} size="xs" max={3} />}
                </li>
              )
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}

export function MaintenanceCard({ digest, loading, today }: SectionProps) {
  const items = digest.schedules
    .slice()
    .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date))
    .slice(0, 4)
  return (
    <Card>
      <CardHeader icon={<Wrench />} title="Maintenance reminders" action={<ViewAll to="/maintenance" />} />
      <CardBody>
        {loading ? (
          <SkeletonRows rows={2} />
        ) : items.length === 0 ? (
          <EmptyState compact icon={<Wrench />} title="Nothing scheduled" description="Track aircon servicing, water filters and more." action={<AddLink to="/maintenance?new=1">Add schedule</AddLink>} />
        ) : (
          <ul className="space-y-3">
            {items.map((s) => {
              const st = dueState(s, today)
              return (
                <li key={s.id} className="flex items-center gap-3">
                  <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', st === 'overdue' ? 'bg-danger-50 text-danger-600' : st === 'soon' ? 'bg-accent-50 text-accent-700' : 'bg-sage-50 text-sage-700')}>
                    <Wrench className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{s.title}</p>
                    <p className="text-meta">Due {relativeDay(s.next_due_date, today).toLowerCase()}</p>
                  </div>
                  {st !== 'ok' && <Badge tone={dueBadge[st].tone}>{dueBadge[st].label}</Badge>}
                </li>
              )
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}

export function BillsDueCard({ digest, loading, today }: SectionProps) {
  const bills = digest.bills
    .slice()
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 4)
  return (
    <Card>
      <CardHeader icon={<Receipt />} title="Bills due" action={<ViewAll to="/bills" />} />
      <CardBody>
        {loading ? (
          <SkeletonRows rows={2} />
        ) : bills.length === 0 ? (
          <EmptyState compact icon={<Receipt />} title="No bills waiting" description="Add TNB, water, internet or rent to never miss a due date." action={<AddLink to="/bills?new=1">Add bill</AddLink>} />
        ) : (
          <ul className="space-y-3">
            {bills.map((b) => {
              const cat = billCategories[b.category as BillCategory] ?? billCategories.other
              const Icon = cat.icon
              const overdue = b.due_date < today
              return (
                <li key={b.id} className="flex items-center gap-3">
                  <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', cat.color)}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{b.name}</p>
                    <p className={cn('text-meta', overdue && 'font-semibold text-danger-600')}>{overdue ? 'Overdue' : `Due ${relativeDay(b.due_date, today).toLowerCase()}`}</p>
                  </div>
                  <span className="text-sm font-bold tabular-nums text-ink">{formatCurrency(Number(b.amount))}</span>
                </li>
              )
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}

export function PantryExpiringCard({ digest, loading, today }: SectionProps) {
  const items = digest.pantry.filter((p) => ['expired', 'soon'].includes(expiryState(p, today))).slice(0, 5)
  return (
    <Card>
      <CardHeader icon={<Refrigerator />} title="Use these first" description="Pantry items expiring soon" action={<ViewAll to="/pantry" />} />
      <CardBody>
        {loading ? (
          <SkeletonRows rows={2} />
        ) : items.length === 0 ? (
          <EmptyState compact icon={<Refrigerator />} title="Nothing expiring" description="Add pantry items with expiry dates to get reminders." action={<AddLink to="/pantry?new=1">Add pantry item</AddLink>} />
        ) : (
          <ul className="space-y-2.5">
            {items.map((p) => {
              const expired = expiryState(p, today) === 'expired'
              return (
                <li key={p.id} className="flex items-center gap-3">
                  <span className={cn('size-2 shrink-0 rounded-full', expired ? 'bg-danger-500' : 'bg-accent-400')} aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                    {p.name} <span className="font-normal text-muted">· {formatQuantity(Number(p.quantity), p.unit)}</span>
                  </span>
                  <span className={cn('text-xs font-semibold', expired ? 'text-danger-600' : 'text-accent-700')}>{expiryLabel(p.expires_on!, today)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}
