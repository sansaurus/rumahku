import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ClipboardCheck, History, Plus, Wrench } from 'lucide-react'
import { LiveBadge } from '@/components/layout/LiveBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, Card, EmptyState, ErrorState, SegmentedControl, SkeletonRows, StatTile } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useActiveHousehold } from '@/features/households/household-context'
import { fetchInventory } from '@/features/inventory/api'
import { useLiveQuery } from '@/hooks/useLiveQuery'
import { todayISO } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import type { InventoryItem, MaintenanceRecord, MaintenanceSchedule } from '@/types/app'
import { fetchRecords, fetchSchedules } from './api'
import { dueState } from './meta'
import { RecordRow, ScheduleRow } from './rows'
import { useMaintenanceDialogs } from './useMaintenanceDialogs'

interface Data {
  schedules: MaintenanceSchedule[]
  records: MaintenanceRecord[]
  items: InventoryItem[]
}

export function MaintenancePage() {
  const { active } = useActiveHousehold()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const today = todayISO(active.timezone)
  const [tab, setTab] = useState<'schedule' | 'history'>('schedule')

  const fetcher = useCallback(async (): Promise<Data> => {
    const [schedules, records, items] = await Promise.all([fetchSchedules(active.id), fetchRecords(active.id), fetchInventory(active.id)])
    return { schedules, records, items }
  }, [active.id])
  const { data, loading, error, status, reload } = useLiveQuery<Data>(
    'maintenance',
    active.id,
    ['maintenance_schedules', 'maintenance_records', 'inventory_items'],
    fetcher,
    { schedules: [], records: [], items: [] },
    (d, id) => d.schedules.some((s) => s.id === id) || d.records.some((r) => r.id === id) || d.items.some((i) => i.id === id),
  )
  const dlg = useMaintenanceDialogs({ householdId: active.id, items: data.items, today, reload })
  const itemById = useMemo(() => new Map(data.items.map((i) => [i.id, i])), [data.items])

  useEffect(() => {
    if (params.get('new') === '1') {
      dlg.newSchedule()
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams, dlg])

  const sorted = useMemo(() => {
    const rank = { overdue: 0, soon: 1, ok: 2, paused: 3 }
    return [...data.schedules].sort((a, b) => rank[dueState(a, today)] - rank[dueState(b, today)] || a.next_due_date.localeCompare(b.next_due_date))
  }, [data.schedules, today])

  const stats = useMemo(() => {
    const year = today.slice(0, 4)
    return {
      overdue: data.schedules.filter((s) => dueState(s, today) === 'overdue').length,
      soon: data.schedules.filter((s) => dueState(s, today) === 'soon').length,
      spentYear: data.records.filter((r) => r.service_date.startsWith(year)).reduce((sum, r) => sum + Number(r.cost ?? 0), 0),
    }
  }, [data, today])

  return (
    <>
      <PageHeader
        title="Maintenance"
        subtitle="Keep appliances and the house in good shape: service schedules, reminders and a full service history."
        eyebrow={<LiveBadge status={status} />}
        actions={
          <>
            <Button variant="secondary" leftIcon={<ClipboardCheck className="size-4" />} onClick={() => dlg.logFor(null)}>
              Log service
            </Button>
            <Button leftIcon={<Plus className="size-4" />} onClick={dlg.newSchedule}>
              New schedule
            </Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <StatTile label="Overdue" value={String(stats.overdue)} tone={stats.overdue ? 'danger' : 'neutral'} />
        <StatTile label="Due soon" value={String(stats.soon)} tone={stats.soon ? 'accent' : 'neutral'} />
        <StatTile label={`Spent in ${today.slice(0, 4)}`} value={formatCurrency(stats.spentYear)} tone="neutral" />
      </div>

      <SegmentedControl
        className="mb-4"
        label="Show"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'schedule', label: 'Schedule', count: data.schedules.length },
          { value: 'history', label: 'Service history', count: data.records.length },
        ]}
      />

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <Card className="p-5">
          <SkeletonRows rows={4} />
        </Card>
      ) : tab === 'schedule' ? (
        sorted.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Wrench />}
              title="No maintenance scheduled"
              description="Add repeating services like aircon servicing every 6 months or water filter changes every 3 months. RumahKu reminds you before they're due."
              action={
                <Button leftIcon={<Plus className="size-4" />} onClick={dlg.newSchedule}>
                  Create a schedule
                </Button>
              }
            />
          </Card>
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {sorted.map((s) => (
              <ScheduleRow
                key={s.id}
                schedule={s}
                item={s.inventory_item_id ? itemById.get(s.inventory_item_id) : null}
                today={today}
                onLog={() => dlg.logFor(s)}
                onEdit={() => dlg.editSchedule(s)}
                onDelete={() => dlg.deleteSchedule(s)}
              />
            ))}
          </Card>
        )
      ) : data.records.length === 0 ? (
        <Card>
          <EmptyState icon={<History />} title="No services logged yet" description="Each time something is serviced, log the date, cost and technician here." />
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {data.records.map((r) => (
            <RecordRow
              key={r.id}
              record={r}
              item={r.inventory_item_id ? itemById.get(r.inventory_item_id) : null}
              you={user?.id}
              onEdit={() => dlg.editRecord(r)}
              onDelete={() => dlg.deleteRecord(r)}
            />
          ))}
        </Card>
      )}
      {dlg.dialogs}
    </>
  )
}
