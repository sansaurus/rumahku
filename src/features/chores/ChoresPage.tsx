import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarClock, History, ListChecks, Pencil, Plus, Repeat, RotateCcw, Trash2 } from 'lucide-react'
import { LiveBadge } from '@/components/layout/LiveBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  ActionsMenu,
  Badge,
  Button,
  Card,
  CheckCircle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Select,
  SegmentedControl,
  SkeletonRows,
  StatTile,
  useToast,
} from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useActiveHousehold } from '@/features/households/household-context'
import { MemberLabel } from '@/features/households/members-ui'
import { hasId, useLiveQuery } from '@/hooks/useLiveQuery'
import { cn } from '@/lib/cn'
import { addDays, formatISODate, relativeDay, todayISO } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { displayName, formatRelative } from '@/lib/format'
import type { Chore, ChoreCompletion } from '@/types/app'
import { completeChore, createChore, deleteChore, fetchChoreCompletions, fetchChores, undoChoreCompletion, updateChore, type ChoreInput, type ChorePriority } from './api'
import { ChoreForm } from './ChoreForm'
import { isOpen, isOverdue, priorityMeta, recurrenceLabel } from './meta'

type Tab = 'todo' | 'done'
interface ChoreData {
  chores: Chore[]
  completions: ChoreCompletion[]
}

export function ChoresPage() {
  const { active, members } = useActiveHousehold()
  const { user } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const today = todayISO(active.timezone)

  const fetcher = useCallback(async (): Promise<ChoreData> => {
    const [chores, completions] = await Promise.all([fetchChores(active.id), fetchChoreCompletions(active.id)])
    return { chores, completions }
  }, [active.id])
  const { data, loading, error, status, reload } = useLiveQuery<ChoreData>(
    'chores',
    active.id,
    ['chores', 'chore_completions'],
    fetcher,
    { chores: [], completions: [] },
    (d, id) => hasId(d.chores, id) || hasId(d.completions, id),
  )

  const [tab, setTab] = useState<Tab>('todo')
  const [who, setWho] = useState<string>('everyone')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Chore | null>(null)
  const [deleting, setDeleting] = useState<Chore | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    if (params.get('new') === '1') {
      setEditing(null)
      setFormOpen(true)
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  const matchesWho = useCallback(
    (assigned: string | null) => (who === 'everyone' ? true : who === 'mine' ? assigned === user?.id : who === 'unassigned' ? !assigned : assigned === who),
    [who, user?.id],
  )

  const open = useMemo(() => data.chores.filter((c) => isOpen(c) && matchesWho(c.assigned_to)), [data.chores, matchesWho])

  const groups = useMemo(() => {
    const weekEnd = addDays(today, 7)
    const sort = (a: Chore, b: Chore) =>
      (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') ||
      priorityMeta[a.priority as ChorePriority].rank - priorityMeta[b.priority as ChorePriority].rank ||
      a.title.localeCompare(b.title)
    const g = [
      { key: 'overdue', title: 'Overdue', items: open.filter((c) => c.due_date && c.due_date < today) },
      { key: 'today', title: 'Today', items: open.filter((c) => c.due_date === today) },
      { key: 'week', title: 'Next 7 days', items: open.filter((c) => c.due_date && c.due_date > today && c.due_date <= weekEnd) },
      { key: 'later', title: 'Later', items: open.filter((c) => c.due_date && c.due_date > weekEnd) },
      { key: 'anytime', title: 'Any time', items: open.filter((c) => !c.due_date) },
    ]
    return g.filter((x) => x.items.length > 0).map((x) => ({ ...x, items: x.items.sort(sort) }))
  }, [open, today])

  const history = useMemo(() => data.completions.filter((c) => matchesWho(c.completed_by)), [data.completions, matchesWho])
  // Only the latest completion of a chore that still exists can be undone.
  const undoable = useMemo(() => {
    const seen = new Set<string>()
    const ids = new Set<string>()
    for (const c of data.completions) {
      if (seen.has(c.chore_id)) continue
      seen.add(c.chore_id)
      if (data.chores.some((ch) => ch.id === c.chore_id)) ids.add(c.id)
    }
    return ids
  }, [data.completions, data.chores])

  const stats = useMemo(() => {
    const all = data.chores.filter(isOpen)
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()
    return {
      overdue: all.filter((c) => isOverdue(c, today)).length,
      today: all.filter((c) => c.due_date === today).length,
      doneWeek: data.completions.filter((c) => c.completed_at >= weekAgo).length,
    }
  }, [data, today])

  async function complete(c: Chore) {
    setBusyId(c.id)
    try {
      const next = await completeChore(c.id)
      toast.success(`Done: ${c.title}`, next ? `Next due ${relativeDay(next, today).toLowerCase()}.` : undefined)
      await reload()
    } catch (e) {
      toast.error('Could not complete the chore', getErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  async function undo(c: ChoreCompletion) {
    setBusyId(c.id)
    try {
      await undoChoreCompletion(c.chore_id)
      toast.info(`${c.chore_title} is back on the list`)
      await reload()
    } catch (e) {
      toast.error('Could not undo', getErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  async function save(input: ChoreInput) {
    if (editing) {
      await updateChore(editing.id, input)
      toast.success('Chore updated')
    } else {
      await createChore(active.id, input)
      toast.success(`${input.title} added`)
    }
    await reload()
  }

  async function confirmDelete() {
    if (!deleting) return
    setBusyId(deleting.id)
    try {
      await deleteChore(deleting.id)
      toast.success(`${deleting.title} deleted`)
      setDeleting(null)
      await reload()
    } catch (e) {
      toast.error('Could not delete the chore', getErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  const whoOptions = [
    { value: 'everyone', label: 'Everyone' },
    { value: 'mine', label: 'Assigned to me' },
    { value: 'unassigned', label: 'Unassigned' },
    ...members.filter((m) => m.user_id !== user?.id).map((m) => ({ value: m.user_id, label: displayName(m.profile) })),
  ]

  return (
    <>
      <PageHeader
        title="Chores"
        subtitle="Share the housework. Assign chores, set them to repeat, and tick them off together."
        eyebrow={<LiveBadge status={status} />}
        actions={
          <Button
            leftIcon={<Plus className="size-4" />}
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            Add chore
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <StatTile label="Overdue" value={stats.overdue} tone={stats.overdue ? 'danger' : 'neutral'} />
        <StatTile label="Due today" value={stats.today} tone={stats.today ? 'accent' : 'neutral'} />
        <StatTile label="Done this week" value={stats.doneWeek} tone="sage" />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          label="Show"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'todo', label: 'To do', count: data.chores.filter(isOpen).length },
            { value: 'done', label: 'History' },
          ]}
        />
        <Select aria-label="Whose chores" value={who} onChange={(e) => setWho(e.target.value)} options={whoOptions} wrapperClassName="sm:w-56" />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <Card className="p-5">
          <SkeletonRows rows={5} />
        </Card>
      ) : tab === 'todo' ? (
        groups.length === 0 ? (
          <Card>
            <EmptyState
              icon={<ListChecks />}
              title={data.chores.some(isOpen) ? 'Nothing here' : 'No chores yet'}
              description={data.chores.some(isOpen) ? 'No open chores match this filter.' : 'Add the jobs that keep your home running — like taking out the rubbish or watering the plants.'}
              action={
                !data.chores.some(isOpen) && (
                  <Button leftIcon={<Plus className="size-4" />} onClick={() => setFormOpen(true)}>
                    Add your first chore
                  </Button>
                )
              }
            />
          </Card>
        ) : (
          <div className="space-y-5">
            {groups.map((g) => (
              <section key={g.key} aria-labelledby={`chores-${g.key}`}>
                <h2 id={`chores-${g.key}`} className={cn('text-overline mb-2 px-1', g.key === 'overdue' ? 'text-danger-600' : 'text-muted')}>
                  {g.title} · {g.items.length}
                </h2>
                <Card className="divide-y divide-line overflow-hidden">
                  {g.items.map((c) => (
                    <ChoreRow
                      key={c.id}
                      chore={c}
                      today={today}
                      you={user?.id ?? null}
                      busy={busyId === c.id}
                      onComplete={() => complete(c)}
                      onEdit={() => {
                        setEditing(c)
                        setFormOpen(true)
                      }}
                      onDelete={() => setDeleting(c)}
                    />
                  ))}
                </Card>
              </section>
            ))}
          </div>
        )
      ) : history.length === 0 ? (
        <Card>
          <EmptyState icon={<History />} title="No completed chores yet" description="When someone ticks off a chore, it shows up here with who did it and when." />
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {history.map((h) => (
            <div key={h.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sage-50 text-sage-700">
                <ListChecks className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{h.chore_title}</p>
                <p className="text-meta mt-0.5 flex flex-wrap items-center gap-x-2">
                  <MemberLabel userId={h.completed_by} you={user?.id} />
                  <span>· {formatRelative(h.completed_at)}</span>
                  {h.due_date && <span>· was due {formatISODate(h.due_date, { day: 'numeric', month: 'short' })}</span>}
                </p>
              </div>
              {undoable.has(h.id) && (
                <Button variant="ghost" size="sm" leftIcon={<RotateCcw className="size-3.5" />} onClick={() => undo(h)} loading={busyId === h.id}>
                  Undo
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}

      <ChoreForm open={formOpen} chore={editing} defaultDue={today} onClose={() => setFormOpen(false)} onSubmit={save} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete chore?"
        description={deleting ? `"${deleting.title}" and its completion history will be removed for everyone.` : ''}
        confirmLabel="Delete"
        loading={!!deleting && busyId === deleting.id}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}

function ChoreRow({
  chore,
  today,
  you,
  busy,
  onComplete,
  onEdit,
  onDelete,
}: {
  chore: Chore
  today: string
  you: string | null
  busy: boolean
  onComplete: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const overdue = isOverdue(chore, today)
  const repeat = recurrenceLabel(chore)
  const p = priorityMeta[chore.priority as ChorePriority]
  return (
    <div className="flex items-start gap-3 px-4 py-3 sm:px-5">
      <div className="pt-0.5">
        <CheckCircle checked={false} onChange={onComplete} label={`Mark ${chore.title} as done`} disabled={busy} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[15px] font-semibold text-ink">{chore.title}</p>
          {chore.priority !== 'medium' && <Badge tone={p.tone}>{p.label}</Badge>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta">
          <MemberLabel userId={chore.assigned_to} you={you} />
          {chore.due_date && (
            <span className={cn('inline-flex items-center gap-1', overdue && 'font-semibold text-danger-600')}>
              <CalendarClock className="size-3.5" />
              {overdue ? `Overdue · ${relativeDay(chore.due_date, today)}` : relativeDay(chore.due_date, today)}
            </span>
          )}
          {repeat && (
            <span className="inline-flex items-center gap-1">
              <Repeat className="size-3.5" />
              {repeat}
            </span>
          )}
        </div>
        {chore.description && <p className="mt-1.5 line-clamp-2 text-sm text-ink-soft">{chore.description}</p>}
      </div>
      <ActionsMenu
        label={`Actions for ${chore.title}`}
        items={[
          { key: 'edit', label: 'Edit', icon: <Pencil />, onSelect: onEdit },
          { key: 'delete', label: 'Delete', icon: <Trash2 />, tone: 'danger', onSelect: onDelete },
        ]}
      />
    </div>
  )
}
