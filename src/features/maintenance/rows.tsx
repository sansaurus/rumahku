import { Link } from 'react-router-dom'
import { CalendarClock, ClipboardCheck, Package, Pencil, Phone, Repeat, Trash2, User, Wrench } from 'lucide-react'
import { ActionsMenu, Badge, Button } from '@/components/ui'
import { MemberLabel } from '@/features/households/members-ui'
import { cn } from '@/lib/cn'
import { formatISODate, relativeDay } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import type { InventoryItem, MaintenanceRecord, MaintenanceSchedule } from '@/types/app'
import { dueBadge, dueState, everyLabel } from './meta'

export function ScheduleRow({
  schedule,
  item,
  today,
  onLog,
  onEdit,
  onDelete,
}: {
  schedule: MaintenanceSchedule
  item?: InventoryItem | null
  today: string
  onLog: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const state = dueState(schedule, today)
  const badge = dueBadge[state]
  return (
    <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl',
            state === 'overdue' ? 'bg-danger-50 text-danger-600' : state === 'soon' ? 'bg-accent-50 text-accent-700' : 'bg-sage-50 text-sage-700',
          )}
        >
          <Wrench className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[15px] font-semibold text-ink">{schedule.title}</p>
            <Badge tone={badge.tone}>{badge.label}</Badge>
          </div>
          <div className="text-meta mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={cn('inline-flex items-center gap-1', state === 'overdue' && 'font-semibold text-danger-600')}>
              <CalendarClock className="size-3.5" />
              Next: {relativeDay(schedule.next_due_date, today)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Repeat className="size-3.5" />
              {everyLabel(schedule.interval_months)}
            </span>
            {item && (
              <Link to={`/inventory/${item.id}`} className="inline-flex items-center gap-1 text-sage-700 hover:underline">
                <Package className="size-3.5" />
                {item.name}
              </Link>
            )}
            {schedule.last_service_date && <span>Last done {formatISODate(schedule.last_service_date)}</span>}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 pl-13 sm:pl-0">
        <Button variant="secondary" size="sm" leftIcon={<ClipboardCheck className="size-4" />} onClick={onLog}>
          Log service
        </Button>
        <ActionsMenu
          label={`Actions for ${schedule.title}`}
          items={[
            { key: 'edit', label: 'Edit schedule', icon: <Pencil />, onSelect: onEdit },
            { key: 'delete', label: 'Delete schedule', icon: <Trash2 />, tone: 'danger', onSelect: onDelete },
          ]}
        />
      </div>
    </div>
  )
}

export function RecordRow({
  record,
  item,
  you,
  onEdit,
  onDelete,
}: {
  record: MaintenanceRecord
  item?: InventoryItem | null
  you?: string | null
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
      <div className="w-14 shrink-0 pt-0.5 text-center">
        <p className="text-lg font-bold leading-6 text-ink tabular-nums">{formatISODate(record.service_date, { day: 'numeric' })}</p>
        <p className="text-meta uppercase">{formatISODate(record.service_date, { month: 'short', year: '2-digit' })}</p>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="text-[15px] font-semibold text-ink">{record.title}</p>
          {record.cost != null && <p className="text-sm font-semibold text-ink tabular-nums">{formatCurrency(Number(record.cost))}</p>}
        </div>
        <div className="text-meta mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          {item && (
            <Link to={`/inventory/${item.id}`} className="inline-flex items-center gap-1 text-sage-700 hover:underline">
              <Package className="size-3.5" />
              {item.name}
            </Link>
          )}
          {record.technician_name && (
            <span className="inline-flex items-center gap-1">
              <User className="size-3.5" />
              {record.technician_name}
            </span>
          )}
          {record.technician_contact && (
            <a href={/^[+\d\s-]+$/.test(record.technician_contact) ? `tel:${record.technician_contact.replace(/\s/g, '')}` : `mailto:${record.technician_contact}`} className="inline-flex items-center gap-1 hover:underline">
              <Phone className="size-3.5" />
              {record.technician_contact}
            </a>
          )}
          <span className="inline-flex items-center gap-1">
            logged by <MemberLabel userId={record.created_by} you={you} />
          </span>
        </div>
        {record.description && <p className="mt-1.5 whitespace-pre-line text-sm text-ink-soft">{record.description}</p>}
      </div>
      <ActionsMenu
        label={`Actions for service on ${formatISODate(record.service_date)}`}
        items={[
          { key: 'edit', label: 'Edit', icon: <Pencil />, onSelect: onEdit },
          { key: 'delete', label: 'Delete', icon: <Trash2 />, tone: 'danger', onSelect: onDelete },
        ]}
      />
    </div>
  )
}
