import { useState } from 'react'
import { ConfirmDialog, useToast } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'
import { relativeDay } from '@/lib/dates'
import type { InventoryItem, MaintenanceRecord, MaintenanceSchedule } from '@/types/app'
import { createSchedule, deleteRecord, deleteSchedule, logService, updateRecord, updateSchedule } from './api'
import { ScheduleForm, ServiceForm } from './forms'
import { addMonths } from '@/lib/dates'

/** All maintenance modals (schedule, log service, edit/delete) in one place. */
export function useMaintenanceDialogs({
  householdId,
  items,
  today,
  presetItemId,
  reload,
}: {
  householdId: string
  items: InventoryItem[]
  today: string
  presetItemId?: string | null
  reload: () => Promise<void> | void
}) {
  const toast = useToast()
  const [scheduleForm, setScheduleForm] = useState<{ open: boolean; schedule: MaintenanceSchedule | null }>({ open: false, schedule: null })
  const [serviceForm, setServiceForm] = useState<{ open: boolean; schedule: MaintenanceSchedule | null; record: MaintenanceRecord | null }>({
    open: false,
    schedule: null,
    record: null,
  })
  const [confirm, setConfirm] = useState<{ kind: 'schedule'; row: MaintenanceSchedule } | { kind: 'record'; row: MaintenanceRecord } | null>(null)
  const [busy, setBusy] = useState(false)

  async function runDelete() {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm.kind === 'schedule') await deleteSchedule(confirm.row.id)
      else await deleteRecord(confirm.row.id)
      toast.success(confirm.kind === 'schedule' ? 'Schedule deleted' : 'Service record deleted')
      setConfirm(null)
      await reload()
    } catch (e) {
      toast.error('Could not delete', getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const dialogs = (
    <>
      <ScheduleForm
        open={scheduleForm.open}
        schedule={scheduleForm.schedule}
        items={items}
        presetItemId={presetItemId}
        today={today}
        onClose={() => setScheduleForm((s) => ({ ...s, open: false }))}
        onSubmit={async (input) => {
          if (scheduleForm.schedule) {
            await updateSchedule(scheduleForm.schedule.id, input)
            toast.success('Schedule updated')
          } else {
            await createSchedule(householdId, input)
            toast.success(`${input.title} scheduled`, `Next due ${relativeDay(input.next_due_date, today).toLowerCase()}.`)
          }
          await reload()
        }}
      />
      <ServiceForm
        open={serviceForm.open}
        schedule={serviceForm.schedule}
        record={serviceForm.record}
        itemId={presetItemId}
        today={today}
        onClose={() => setServiceForm((s) => ({ ...s, open: false }))}
        onSubmit={async (input) => {
          if (serviceForm.record) {
            const { schedule_id: _s, inventory_item_id: _i, ...rest } = input
            void _s
            void _i
            await updateRecord(serviceForm.record.id, rest)
            toast.success('Service record updated')
          } else {
            await logService(householdId, input)
            const s = serviceForm.schedule
            toast.success('Service logged', s ? `Next ${s.title.toLowerCase()} due ${relativeDay(addMonths(input.service_date, s.interval_months), today).toLowerCase()}.` : undefined)
          }
          await reload()
        }}
      />
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.kind === 'schedule' ? 'Delete schedule?' : 'Delete service record?'}
        description={
          confirm?.kind === 'schedule'
            ? `"${confirm.row.title}" will stop repeating. Past service records are kept.`
            : 'This service record will be removed from the history.'
        }
        confirmLabel="Delete"
        loading={busy}
        onConfirm={runDelete}
        onCancel={() => setConfirm(null)}
      />
    </>
  )

  return {
    dialogs,
    newSchedule: () => setScheduleForm({ open: true, schedule: null }),
    editSchedule: (s: MaintenanceSchedule) => setScheduleForm({ open: true, schedule: s }),
    deleteSchedule: (s: MaintenanceSchedule) => setConfirm({ kind: 'schedule', row: s }),
    logFor: (s: MaintenanceSchedule | null) => setServiceForm({ open: true, schedule: s, record: null }),
    editRecord: (r: MaintenanceRecord) => setServiceForm({ open: true, schedule: null, record: r }),
    deleteRecord: (r: MaintenanceRecord) => setConfirm({ kind: 'record', row: r }),
  }
}
