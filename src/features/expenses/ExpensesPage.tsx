import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight, HandCoins, Pencil, Plus, Scale, Trash2, Wallet } from 'lucide-react'
import { LiveBadge } from '@/components/layout/LiveBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { ActionsMenu, Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, SegmentedControl, SkeletonRows, StatTile, useToast } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useActiveHousehold } from '@/features/households/household-context'
import { MemberLabel, useMemberInfo } from '@/features/households/members-ui'
import { useLiveQuery } from '@/hooks/useLiveQuery'
import { cn } from '@/lib/cn'
import { addMonths, formatISODate, startOfMonthISO, todayISO } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { formatCurrency } from '@/lib/format'
import type { MemberBalance, Settlement } from '@/types/app'
import {
  addSettlement,
  deleteExpense,
  deleteSettlement,
  fetchBalances,
  fetchExpenses,
  fetchSettlements,
  saveExpense,
  simplifyDebts,
  type Debt,
  type ExpenseCategory,
  type ExpenseWithShares,
} from './api'
import { ExpenseForm, SettleForm } from './forms'
import { expenseCategories } from './meta'

interface Data {
  expenses: ExpenseWithShares[]
  settlements: Settlement[]
  balances: MemberBalance[]
}

const EMPTY: Data = { expenses: [], settlements: [], balances: [] }

export function ExpensesPage() {
  const { active, members } = useActiveHousehold()
  const { user } = useAuth()
  const info = useMemberInfo()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const today = todayISO(active.timezone)
  const [month, setMonth] = useState(() => startOfMonthISO(today))
  const nextMonth = addMonths(month, 1)
  const isAdmin = active.membership.role === 'owner' || active.membership.role === 'admin'

  const fetcher = useCallback(async (): Promise<Data> => {
    const [expenses, settlements, balances] = await Promise.all([
      fetchExpenses(active.id, month, nextMonth),
      fetchSettlements(active.id, month, nextMonth),
      fetchBalances(active.id),
    ])
    return { expenses, settlements, balances }
  }, [active.id, month, nextMonth])
  const { data, loading, error, status, reload } = useLiveQuery<Data>(
    `expenses:${month}`,
    active.id,
    ['expenses', 'expense_shares', 'settlements'],
    fetcher,
    EMPTY,
    (d, id) => d.expenses.some((e) => e.id === id) || d.settlements.some((s) => s.id === id),
  )

  const [tab, setTab] = useState<'expenses' | 'repayments'>('expenses')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ExpenseWithShares | null>(null)
  const [settleOpen, setSettleOpen] = useState(false)
  const [settlePreset, setSettlePreset] = useState<Debt | null>(null)
  const [confirm, setConfirm] = useState<{ kind: 'expense'; item: ExpenseWithShares } | { kind: 'settlement'; item: Settlement } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (params.get('new') === '1') {
      setEditing(null)
      setFormOpen(true)
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  const debts = useMemo(() => simplifyDebts(data.balances), [data.balances])
  // Members who left still appear when they have a balance.
  const balanceRows = useMemo(() => {
    const byId = new Map(data.balances.map((b) => [b.user_id, Number(b.net)]))
    const ids = [...new Set([...members.map((m) => m.user_id), ...data.balances.filter((b) => Number(b.net) !== 0).map((b) => b.user_id)])]
    return ids.map((id) => ({ id, net: byId.get(id) ?? 0 })).sort((a, b) => b.net - a.net)
  }, [data.balances, members])
  const maxAbs = Math.max(0.01, ...balanceRows.map((r) => Math.abs(r.net)))

  const stats = useMemo(() => {
    const total = data.expenses.reduce((s, e) => s + Number(e.amount), 0)
    const mine = data.expenses.reduce((s, e) => s + Number(e.expense_shares.find((x) => x.user_id === user?.id)?.amount ?? 0), 0)
    const net = Number(data.balances.find((b) => b.user_id === user?.id)?.net ?? 0)
    return { total, mine, net }
  }, [data, user?.id])

  const canEdit = (e: ExpenseWithShares) => isAdmin || e.created_by === user?.id || e.paid_by === user?.id
  const monthLabel = formatISODate(month, { month: 'long', year: 'numeric' })
  const isCurrentMonth = month === startOfMonthISO(today)

  async function runConfirm() {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm.kind === 'expense') {
        await deleteExpense(confirm.item.id)
        toast.success('Expense deleted')
      } else {
        await deleteSettlement(confirm.item.id)
        toast.success('Repayment deleted')
      }
      setConfirm(null)
      await reload()
    } catch (e) {
      toast.error('Could not delete', getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  function openSettle(preset: Debt | null) {
    setSettlePreset(preset)
    setSettleOpen(true)
  }

  return (
    <>
      <PageHeader
        title="Expenses"
        subtitle="Shared spending, split fairly — see who owes whom at a glance."
        eyebrow={<LiveBadge status={status} />}
        actions={
          <>
            <Button variant="secondary" leftIcon={<HandCoins className="size-4" />} onClick={() => openSettle(null)}>
              <span className="hidden sm:inline">Record repayment</span>
              <span className="sm:hidden">Repay</span>
            </Button>
            <Button
              leftIcon={<Plus className="size-4" />}
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              Add expense
            </Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <StatTile label={isCurrentMonth ? 'This month' : formatISODate(month, { month: 'short', year: 'numeric' })} value={formatCurrency(stats.total)} />
        <StatTile label="Your share" value={formatCurrency(stats.mine)} />
        <StatTile
          label={stats.net > 0 ? 'You are owed' : stats.net < 0 ? 'You owe' : 'Your balance'}
          value={stats.net === 0 ? 'Settled' : formatCurrency(Math.abs(stats.net))}
          tone={stats.net > 0 ? 'sage' : stats.net < 0 ? 'accent' : 'neutral'}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="min-w-0 lg:order-1">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              label="Show"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'expenses', label: 'Expenses', count: data.expenses.length },
                { value: 'repayments', label: 'Repayments', count: data.settlements.length },
              ]}
            />
            <div className="flex items-center gap-1">
              <Button size="icon-sm" variant="ghost" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
                <ChevronLeft className="size-4" />
              </Button>
              <span className="min-w-32 text-center text-sm font-semibold text-ink">{monthLabel}</span>
              <Button size="icon-sm" variant="ghost" aria-label="Next month" disabled={isCurrentMonth} onClick={() => setMonth(addMonths(month, 1))}>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>

          {error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : loading ? (
            <Card className="p-5">
              <SkeletonRows rows={5} />
            </Card>
          ) : tab === 'expenses' ? (
            data.expenses.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<Wallet />}
                  title={`No expenses in ${monthLabel}`}
                  description="Add shared spending like groceries, takeaway or a Grab ride. RumahKu splits it and keeps a running balance for everyone."
                  action={
                    <Button
                      leftIcon={<Plus className="size-4" />}
                      onClick={() => {
                        setEditing(null)
                        setFormOpen(true)
                      }}
                    >
                      Add expense
                    </Button>
                  }
                />
              </Card>
            ) : (
              <Card className="divide-y divide-line overflow-hidden">
                {data.expenses.map((e) => {
                  const cat = expenseCategories[e.category as ExpenseCategory] ?? expenseCategories.other
                  const Icon = cat.icon
                  const myShare = e.expense_shares.find((s) => s.user_id === user?.id)
                  const iPaid = e.paid_by === user?.id
                  const lent = iPaid ? Number(e.amount) - Number(myShare?.amount ?? 0) : 0
                  return (
                    <div key={e.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                      <div className="hidden w-10 shrink-0 text-center sm:block">
                        <p className="text-overline text-muted">{formatISODate(e.spent_on, { month: 'short' })}</p>
                        <p className="text-lg font-bold leading-tight text-ink">{formatISODate(e.spent_on, { day: 'numeric' })}</p>
                      </div>
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage-50 text-sage-700">
                        <Icon className="size-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-ink">{e.description}</p>
                        <p className="text-meta mt-0.5 truncate">
                          <span className="sm:hidden">{formatISODate(e.spent_on, { day: 'numeric', month: 'short' })} · </span>
                          {e.paid_by === user?.id ? 'You' : info(e.paid_by).name} paid
                          <span className="hidden sm:inline">
                            {' · '}
                            {e.expense_shares.length === members.length ? 'split with everyone' : `split ${e.expense_shares.length} ways`}
                            {e.split_method === 'custom' && ' (custom)'}
                          </span>
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[15px] font-bold tabular-nums text-ink">{formatCurrency(Number(e.amount))}</p>
                        <p className={cn('text-xs tabular-nums', iPaid && lent > 0 ? 'text-sage-700' : myShare ? 'text-accent-700' : 'text-muted')}>
                          {iPaid && lent > 0 ? `lent ${formatCurrency(lent)}` : myShare && !iPaid ? `you owe ${formatCurrency(Number(myShare.amount))}` : iPaid ? 'just you' : 'not involved'}
                        </p>
                      </div>
                      {canEdit(e) ? (
                        <ActionsMenu
                          label={`Actions for ${e.description}`}
                          items={[
                            {
                              key: 'edit',
                              label: 'Edit',
                              icon: <Pencil />,
                              onSelect: () => {
                                setEditing(e)
                                setFormOpen(true)
                              },
                            },
                            { key: 'delete', label: 'Delete', icon: <Trash2 />, tone: 'danger' as const, onSelect: () => setConfirm({ kind: 'expense', item: e }) },
                          ]}
                        />
                      ) : (
                        <span className="w-8" aria-hidden />
                      )}
                    </div>
                  )
                })}
              </Card>
            )
          ) : data.settlements.length === 0 ? (
            <Card>
              <EmptyState icon={<HandCoins />} title={`No repayments in ${monthLabel}`} description="When someone pays another member back, record it here so the balances stay right." />
            </Card>
          ) : (
            <Card className="divide-y divide-line overflow-hidden">
              {data.settlements.map((s) => (
                <div key={s.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700">
                    <HandCoins className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-ink">
                      <MemberLabel userId={s.from_user} you={user?.id} />
                      <ArrowRight className="size-3.5 text-muted" aria-label="paid" />
                      <MemberLabel userId={s.to_user} you={user?.id} />
                    </p>
                    <p className="text-meta mt-0.5 truncate">
                      {formatISODate(s.settled_on)}
                      {s.note && ` · ${s.note}`}
                    </p>
                  </div>
                  <p className="text-[15px] font-bold tabular-nums text-ink">{formatCurrency(Number(s.amount))}</p>
                  {isAdmin || s.created_by === user?.id ? (
                    <ActionsMenu
                      label="Actions for this repayment"
                      items={[{ key: 'delete', label: 'Delete', icon: <Trash2 />, tone: 'danger' as const, onSelect: () => setConfirm({ kind: 'settlement', item: s }) }]}
                    />
                  ) : (
                    <span className="w-8" aria-hidden />
                  )}
                </div>
              ))}
            </Card>
          )}
        </div>

        <aside className="space-y-4 lg:order-2">
          <Card className="p-4 sm:p-5">
            <h2 className="text-card-title flex items-center gap-2">
              <Scale className="size-4 text-sage-700" />
              Balances
            </h2>
            <p className="text-meta mt-0.5">All time, after repayments.</p>
            {loading ? (
              <div className="mt-4">
                <SkeletonRows rows={3} />
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {balanceRows.map((r) => {
                  const m = info(r.id)
                  return (
                    <li key={r.id}>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={m.name} color={m.color} size="xs" />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{r.id === user?.id ? `${m.name} (you)` : m.name}</span>
                        <span className={cn('text-sm font-semibold tabular-nums', r.net > 0 ? 'text-sage-700' : r.net < 0 ? 'text-accent-700' : 'text-muted')}>
                          {r.net === 0 ? 'settled' : `${r.net > 0 ? '+' : '−'}${formatCurrency(Math.abs(r.net))}`}
                        </span>
                      </div>
                      <div className="mt-1.5 ml-8.5 h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden>
                        <div className={cn('h-full rounded-full', r.net >= 0 ? 'bg-sage-500' : 'bg-accent-400')} style={{ width: `${(Math.abs(r.net) / maxAbs) * 100}%` }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="text-card-title flex items-center gap-2">
              <HandCoins className="size-4 text-accent-700" />
              Settle up
            </h2>
            {loading ? null : debts.length === 0 ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-ink-soft">
                <Badge tone="sage">All square</Badge>
                Nobody owes anything.
              </p>
            ) : (
              <>
                <p className="text-meta mt-0.5">The fewest payments that clear every balance.</p>
                <ul className="mt-3 space-y-2">
                  {debts.map((d) => (
                    <li key={`${d.from}-${d.to}`} className="rounded-xl border border-line p-3">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm">
                        <MemberLabel userId={d.from} you={user?.id} />
                        <span className="text-muted">{d.from === user?.id ? 'pay' : 'pays'}</span>
                        <MemberLabel userId={d.to} you={user?.id} />
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-base font-bold tabular-nums text-ink">{formatCurrency(d.amount)}</span>
                        <Button size="sm" variant={d.from === user?.id ? 'primary' : 'secondary'} onClick={() => openSettle(d)}>
                          Record payment
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </aside>
      </div>

      <ExpenseForm
        open={formOpen}
        expense={editing}
        today={today}
        onClose={() => setFormOpen(false)}
        onSubmit={async (input) => {
          await saveExpense(active.id, input, editing?.id)
          toast.success(editing ? 'Expense updated' : `${input.description} added`)
          if (!editing) setMonth(startOfMonthISO(input.spentOn))
          await reload()
        }}
      />
      <SettleForm
        open={settleOpen}
        preset={settlePreset}
        today={today}
        onClose={() => setSettleOpen(false)}
        onSubmit={async (s) => {
          await addSettlement(active.id, s)
          toast.success('Repayment recorded', `${info(s.from).name} paid ${info(s.to).name} ${formatCurrency(s.amount)}.`)
          await reload()
        }}
      />
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.kind === 'expense' ? 'Delete expense?' : 'Delete repayment?'}
        description={
          confirm?.kind === 'expense'
            ? `"${confirm.item.description}" and its split will be removed. Balances update for everyone.`
            : 'This repayment will be removed and balances go back to how they were.'
        }
        confirmLabel="Delete"
        loading={busy}
        onConfirm={runConfirm}
        onCancel={() => setConfirm(null)}
      />
    </>
  )
}
