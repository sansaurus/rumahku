import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarClock, CheckCircle2, Pencil, Plus, Receipt, Repeat, RotateCcw, Split, Trash2 } from 'lucide-react'
import { LiveBadge } from '@/components/layout/LiveBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { ActionsMenu, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, SegmentedControl, SkeletonRows, StatTile, useToast } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useActiveHousehold } from '@/features/households/household-context'
import { MemberLabel } from '@/features/households/members-ui'
import { useLiveQuery } from '@/hooks/useLiveQuery'
import { cn } from '@/lib/cn'
import { addDays, formatISODate, relativeDay, startOfMonthISO, todayISO } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { formatCurrency } from '@/lib/format'
import type { Bill, BillPayment } from '@/types/app'
import { createBill, deleteBill, fetchBillPayments, fetchBills, payBill, undoBillPayment, updateBill, type BillCategory, type BillRecurrence } from './api'
import { BillForm, PayBillForm } from './forms'
import { billCategories, billState, isPaid, recurrenceLabels } from './meta'

interface Data {
  bills: Bill[]
  payments: BillPayment[]
}

export function BillsPage() {
  const { active } = useActiveHousehold()
  const { user } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const today = todayISO(active.timezone)
  const fetcher = useCallback(async (): Promise<Data> => {
    const [bills, payments] = await Promise.all([fetchBills(active.id), fetchBillPayments(active.id)])
    return { bills, payments }
  }, [active.id])
  const { data, loading, error, status, reload } = useLiveQuery<Data>(
    'bills',
    active.id,
    ['bills', 'bill_payments'],
    fetcher,
    { bills: [], payments: [] },
    (d, id) => d.bills.some((b) => b.id === id) || d.payments.some((p) => p.id === id),
  )

  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Bill | null>(null)
  const [paying, setPaying] = useState<Bill | null>(null)
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'undo'; bill: Bill } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (params.get('new') === '1') {
      setEditing(null)
      setFormOpen(true)
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  const open = useMemo(() => data.bills.filter((b) => !isPaid(b)), [data.bills])
  const groups = useMemo(
    () =>
      [
        { key: 'overdue', title: 'Overdue', items: open.filter((b) => billState(b, today) === 'overdue') },
        { key: 'soon', title: 'Due in the next 7 days', items: open.filter((b) => billState(b, today) === 'soon') },
        { key: 'upcoming', title: 'Coming up', items: open.filter((b) => billState(b, today) === 'upcoming') },
      ].filter((g) => g.items.length > 0),
    [open, today],
  )
  const hasPayment = useMemo(() => new Set(data.payments.map((p) => p.bill_id)), [data.payments])
  // The newest payment of each bill (payments are sorted newest first).
  const latestPayment = useMemo(() => {
    const seen = new Set<string>()
    const ids = new Set<string>()
    for (const p of [...data.payments].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      if (!seen.has(p.bill_id)) ids.add(p.id)
      seen.add(p.bill_id)
    }
    return ids
  }, [data.payments])

  const stats = useMemo(() => {
    const in30 = addDays(today, 30)
    const month = startOfMonthISO(today)
    return {
      due30: open.filter((b) => b.due_date <= in30).reduce((s, b) => s + Number(b.amount), 0),
      overdue: open.filter((b) => b.due_date < today).length,
      paidMonth: data.payments.filter((p) => p.paid_on >= month).reduce((s, p) => s + Number(p.amount), 0),
    }
  }, [open, data.payments, today])

  async function runConfirm() {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm.kind === 'delete') {
        await deleteBill(confirm.bill.id)
        toast.success(`${confirm.bill.name} deleted`)
      } else {
        await undoBillPayment(confirm.bill.id)
        toast.info('Last payment undone')
      }
      setConfirm(null)
      await reload()
    } catch (e) {
      toast.error('Something went wrong', getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Bills"
        subtitle="Electricity, water, internet, rent and more — never miss a due date."
        eyebrow={<LiveBadge status={status} />}
        actions={
          <Button
            leftIcon={<Plus className="size-4" />}
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            Add bill
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <StatTile label="Due in 30 days" value={formatCurrency(stats.due30)} />
        <StatTile label="Overdue" value={stats.overdue} tone={stats.overdue ? 'danger' : 'neutral'} />
        <StatTile label="Paid this month" value={formatCurrency(stats.paidMonth)} tone="sage" />
      </div>

      <SegmentedControl
        className="mb-4"
        label="Show"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'upcoming', label: 'To pay', count: open.length },
          { value: 'history', label: 'Payment history' },
        ]}
      />

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <Card className="p-5">
          <SkeletonRows rows={4} />
        </Card>
      ) : tab === 'upcoming' ? (
        groups.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Receipt />}
              title={data.bills.length ? 'All bills are paid' : 'No bills yet'}
              description={data.bills.length ? 'Nice — nothing is waiting to be paid.' : 'Add your regular bills like TNB, Air Selangor, Unifi or rent. Repeating bills roll over automatically after each payment.'}
              action={
                !data.bills.length && (
                  <Button leftIcon={<Plus className="size-4" />} onClick={() => setFormOpen(true)}>
                    Add your first bill
                  </Button>
                )
              }
            />
          </Card>
        ) : (
          <div className="space-y-5">
            {groups.map((g) => (
              <section key={g.key} aria-labelledby={`bills-${g.key}`}>
                <h2 id={`bills-${g.key}`} className={cn('text-overline mb-2 px-1', g.key === 'overdue' ? 'text-danger-600' : 'text-muted')}>
                  {g.title} · {formatCurrency(g.items.reduce((s, b) => s + Number(b.amount), 0))}
                </h2>
                <Card className="divide-y divide-line overflow-hidden">
                  {g.items.map((b) => {
                    const cat = billCategories[b.category as BillCategory] ?? billCategories.other
                    const Icon = cat.icon
                    const overdue = g.key === 'overdue'
                    return (
                      <div key={b.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', cat.color)}>
                            <Icon className="size-[18px]" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-semibold text-ink">{b.name}</p>
                            <p className="text-meta mt-0.5 flex flex-wrap items-center gap-x-3">
                              <span className={cn('inline-flex items-center gap-1', overdue && 'font-semibold text-danger-600')}>
                                <CalendarClock className="size-3.5" />
                                {overdue ? `Overdue · was due ${formatISODate(b.due_date, { day: 'numeric', month: 'short' })}` : `Due ${relativeDay(b.due_date, today).toLowerCase()}`}
                              </span>
                              {b.recurrence !== 'none' && (
                                <span className="inline-flex items-center gap-1">
                                  <Repeat className="size-3.5" />
                                  {recurrenceLabels[b.recurrence as BillRecurrence]}
                                </span>
                              )}
                              {b.reference && <span className="truncate">Ref {b.reference}</span>}
                            </p>
                          </div>
                          <p className="text-base font-bold tabular-nums text-ink">{formatCurrency(Number(b.amount))}</p>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <Button size="sm" variant={overdue ? 'primary' : 'secondary'} leftIcon={<CheckCircle2 className="size-4" />} onClick={() => setPaying(b)}>
                            Mark paid
                          </Button>
                          <ActionsMenu
                            label={`Actions for ${b.name}`}
                            items={[
                              {
                                key: 'edit',
                                label: 'Edit',
                                icon: <Pencil />,
                                onSelect: () => {
                                  setEditing(b)
                                  setFormOpen(true)
                                },
                              },
                              ...(hasPayment.has(b.id) ? [{ key: 'undo', label: 'Undo last payment', icon: <RotateCcw />, onSelect: () => setConfirm({ kind: 'undo', bill: b }) }] : []),
                              { key: 'delete', label: 'Delete', icon: <Trash2 />, tone: 'danger' as const, onSelect: () => setConfirm({ kind: 'delete', bill: b }) },
                            ]}
                          />
                        </div>
                      </div>
                    )
                  })}
                </Card>
              </section>
            ))}
          </div>
        )
      ) : data.payments.length === 0 ? (
        <Card>
          <EmptyState icon={<CheckCircle2 />} title="No payments recorded yet" description="When a bill is marked as paid, it's recorded here with the date and who paid." />
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {data.payments.map((p) => {
            const bill = data.bills.find((b) => b.id === p.bill_id)
            const cat = billCategories[(bill?.category as BillCategory) ?? 'other'] ?? billCategories.other
            const Icon = cat.icon
            return (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', cat.color)}>
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {p.bill_name} <span className="font-normal text-muted">· for {formatISODate(p.due_date, { month: 'short', year: 'numeric' })}</span>
                  </p>
                  <p className="text-meta mt-0.5 flex flex-wrap items-center gap-x-2">
                    Paid {formatISODate(p.paid_on)} by <MemberLabel userId={p.paid_by} you={user?.id} />
                    {p.expense_id && (
                      <Link to="/expenses">
                        <Badge tone="info">
                          <Split className="size-3" />
                          Split
                        </Badge>
                      </Link>
                    )}
                  </p>
                </div>
                <p className="text-sm font-bold tabular-nums text-ink">{formatCurrency(Number(p.amount))}</p>
                {bill && latestPayment.has(p.id) ? (
                  <ActionsMenu
                    label={`Actions for ${p.bill_name} payment`}
                    items={[{ key: 'undo', label: 'Undo this payment', icon: <RotateCcw />, onSelect: () => setConfirm({ kind: 'undo', bill }) }]}
                  />
                ) : (
                  <span className="w-8" aria-hidden />
                )}
              </div>
            )
          })}
        </Card>
      )}

      <BillForm
        open={formOpen}
        bill={editing}
        today={today}
        onClose={() => setFormOpen(false)}
        onSubmit={async (input) => {
          if (editing) {
            await updateBill(editing.id, input)
            toast.success('Bill updated')
          } else {
            await createBill(active.id, input)
            toast.success(`${input.name} added`)
          }
          await reload()
        }}
      />
      <PayBillForm
        bill={paying}
        today={today}
        onClose={() => setPaying(null)}
        onSubmit={async (p) => {
          if (!paying) return
          await payBill({ billId: paying.id, ...p })
          toast.success(`${paying.name} paid`, p.splitWith ? 'Added to Expenses and split.' : undefined)
          await reload()
        }}
      />
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.kind === 'delete' ? 'Delete bill?' : 'Undo last payment?'}
        description={
          confirm?.kind === 'delete'
            ? `"${confirm.bill.name}" and its payment history will be removed.`
            : 'The most recent payment is removed and the bill goes back to its previous due date. A split expense made with it is removed too.'
        }
        confirmLabel={confirm?.kind === 'delete' ? 'Delete' : 'Undo payment'}
        loading={busy}
        onConfirm={runConfirm}
        onCancel={() => setConfirm(null)}
      />
    </>
  )
}
