import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, History, ListChecks, Plus, Receipt, ShoppingBasket, UserPlus, Users, Wallet, Wrench, Zap } from 'lucide-react'
import { Avatar, AvatarStack, Badge, Button, Card, CardBody, CardHeader, CheckCircle, EmptyState, ErrorState, SkeletonRows, useToast } from '@/components/ui'
import { ActivityItem } from '@/features/activity/ActivityItem'
import { useActivity } from '@/features/activity/useActivity'
import { useAuth } from '@/features/auth/auth-context'
import { getCategory } from '@/features/groceries/categories'
import { useGroceryItems } from '@/features/groceries/useGroceryItems'
import { useActiveHousehold } from '@/features/households/household-context'
import { roleLabels } from '@/features/households/permissions'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { displayName, firstName, formatLongDate, formatQuantity, formatRelative, greetingFor } from '@/lib/format'
import { ModulePreviewCard } from './ModulePreviewCard'
import { QUICK_ACTIONS } from './quickActions'
import { StatCard } from './StatCard'

export function DashboardPage() {
  const { user, profile } = useAuth()
  const { active, members, membersLoading, permissions, memberByUserId } = useActiveHousehold()
  const groceries = useGroceryItems(active.id)
  const activity = useActivity(active.id, 8)
  const navigate = useNavigate()
  const toast = useToast()

  const name = firstName(displayName(profile ?? { full_name: user?.user_metadata?.full_name as string | undefined, email: user?.email }))
  const toBuy = groceries.items.filter((i) => !i.is_purchased)
  const purchased = groceries.items.length - toBuy.length
  const recent = groceries.items.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5)
  const progress = groceries.items.length ? Math.round((purchased / groceries.items.length) * 100) : 0

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-ink-soft">{formatLongDate()}</p>
          <h1 className="text-page-title mt-1 text-ink">
            {greetingFor()}, {name}
          </h1>
          <p className="mt-1 text-[15px] text-ink-soft">
            Here&apos;s what&apos;s happening at <span className="font-semibold text-sage-800">{active.name}</span> today.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <AvatarStack people={members.map((m) => ({ id: m.id, name: displayName(m.profile), color: m.color }))} />
          {permissions.canInvite && (
            <Button variant="secondary" size="sm" leftIcon={<UserPlus className="size-3.5" />} onClick={() => navigate('/members?invite=1')}>
              Invite
            </Button>
          )}
        </div>
      </section>

      {/* Overview */}
      <section aria-label="Household overview" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Pending chores" icon={<ListChecks />} to="/chores" upcomingPhase={2} />
        <StatCard
          label="Groceries to buy"
          icon={<ShoppingBasket />}
          to="/groceries"
          loading={groceries.loading}
          value={toBuy.length}
          detail={groceries.items.length ? `${purchased} purchased` : 'List is empty'}
        />
        <StatCard label="Upcoming bills" icon={<Receipt />} to="/bills" upcomingPhase={4} />
        <StatCard label="Expenses this month" icon={<Wallet />} to="/expenses" upcomingPhase={4} accent="accent" />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Grocery summary */}
          <Card>
            <CardHeader
              icon={<ShoppingBasket />}
              title="Grocery list"
              description={groceries.items.length ? `${toBuy.length} to buy · ${purchased} purchased` : 'Shared with everyone in the household'}
              action={
                <Link to="/groceries" className="inline-flex items-center gap-1 text-sm font-semibold text-sage-700 hover:text-sage-900">
                  Open list <ArrowRight className="size-3.5" />
                </Link>
              }
            />
            <CardBody>
              {groceries.loading ? (
                <SkeletonRows rows={3} />
              ) : groceries.error ? (
                <ErrorState message={groceries.error} onRetry={groceries.reload} />
              ) : groceries.items.length === 0 ? (
                <EmptyState
                  compact
                  icon={<ShoppingBasket />}
                  title="No groceries yet"
                  description="Start the shared shopping list for your household."
                  action={<Button size="sm" leftIcon={<Plus className="size-3.5" />} onClick={() => navigate('/groceries?new=1')}>Add grocery item</Button>}
                />
              ) : (
                <>
                  <div className="mb-4 h-2 overflow-hidden rounded-full bg-sage-50" role="progressbar" aria-label="Shopping progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-sage-500 transition-[width] duration-500" style={{ width: `${progress}%` }} />
                  </div>
                  <p className="text-overline mb-2 text-muted">Recently added</p>
                  <ul className="-mx-2 divide-y divide-line">
                    {recent.map((item) => {
                      const Icon = getCategory(item.category).icon
                      const addedBy = item.created_by === user?.id ? 'You' : displayName(memberByUserId(item.created_by)?.profile)
                      return (
                        <li key={item.id} className="flex items-center gap-3 px-2 py-2.5">
                          <CheckCircle
                            checked={item.is_purchased}
                            label={item.is_purchased ? `Mark ${item.name} as not purchased` : `Mark ${item.name} as purchased`}
                            onChange={async (next) => {
                              try {
                                await groceries.setPurchased(item, next)
                              } catch (e) {
                                toast.error('Could not update the item', getErrorMessage(e))
                              }
                            }}
                          />
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-subtle text-ink-soft">
                            <Icon className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className={cn('truncate text-sm font-medium', item.is_purchased ? 'text-muted line-through' : 'text-ink')}>{item.name}</p>
                            <p className="text-meta truncate">
                              {addedBy} · {formatRelative(item.created_at)}
                            </p>
                          </div>
                          <span className="text-sm tabular-nums text-ink-soft">{formatQuantity(Number(item.quantity), item.unit)}</span>
                          <Badge tone={item.is_purchased ? 'sage' : 'neutral'} className="hidden sm:inline-flex">
                            {item.is_purchased ? 'Purchased' : 'To buy'}
                          </Badge>
                        </li>
                      )
                    })}
                  </ul>
                </>
              )}
            </CardBody>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <ModulePreviewCard title="Today's chores" icon={<ListChecks />} phase={2} to="/chores" emptyTitle="No chores yet" emptyText="Chore assignments and schedules arrive in the next phase." />
            <ModulePreviewCard title="Upcoming events" icon={<CalendarDays />} phase={2} to="/calendar" emptyTitle="No events yet" emptyText="Family appointments and important dates will appear here." />
          </div>
          <ModulePreviewCard
            title="Maintenance reminders"
            icon={<Wrench />}
            phase={3}
            to="/maintenance"
            emptyTitle="No maintenance scheduled"
            emptyText="Track aircon servicing, water filters and more — coming with the inventory module."
          />
        </div>

        <div className="space-y-6">
          {/* Quick actions */}
          <Card>
            <CardHeader icon={<Zap />} title="Quick actions" />
            <CardBody className="grid grid-cols-1 gap-2">
              {QUICK_ACTIONS.map((a) => {
                const Icon = a.icon
                return a.to ? (
                  <Link key={a.key} to={a.to} className="flex items-center gap-3 rounded-xl border border-sage-200 bg-sage-50 px-3.5 py-2.5 text-sm font-semibold text-sage-900 hover:bg-sage-100">
                    <Icon className="size-4 text-sage-700" /> {a.label}
                    <Plus className="ml-auto size-4 text-sage-700" />
                  </Link>
                ) : (
                  <div key={a.key} className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5 text-sm font-medium text-muted" aria-disabled="true">
                    <Icon className="size-4" /> {a.label}
                    <span className="ml-auto text-[11px] font-semibold uppercase tracking-wide">Phase {a.phase}</span>
                  </div>
                )
              })}
            </CardBody>
          </Card>

          {/* Members */}
          <Card>
            <CardHeader
              icon={<Users />}
              title="Household members"
              description={`${members.length} ${members.length === 1 ? 'person' : 'people'}`}
              action={
                <Link to="/members" className="text-sm font-semibold text-sage-700 hover:text-sage-900">
                  Manage
                </Link>
              }
            />
            <CardBody>
              {membersLoading && members.length === 0 ? (
                <SkeletonRows rows={2} />
              ) : (
                <ul className="space-y-3">
                  {members.map((m) => (
                    <li key={m.id} className="flex items-center gap-3">
                      <Avatar name={displayName(m.profile)} color={m.color} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {displayName(m.profile)} {m.user_id === user?.id && <span className="font-normal text-muted">(you)</span>}
                        </p>
                        <p className="text-meta">{roleLabels[m.role]}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {members.length === 1 && permissions.canInvite && (
                <Button variant="secondary" size="sm" fullWidth className="mt-4" leftIcon={<UserPlus className="size-3.5" />} onClick={() => navigate('/members?invite=1')}>
                  Invite your household
                </Button>
              )}
            </CardBody>
          </Card>

          {/* Activity */}
          <Card>
            <CardHeader icon={<History />} title="Recent activity" description="What's been happening at home" />
            <CardBody>
              {activity.loading ? (
                <SkeletonRows rows={4} />
              ) : activity.error ? (
                <ErrorState message={activity.error} onRetry={activity.reload} />
              ) : activity.entries.length === 0 ? (
                <EmptyState compact icon={<History />} title="No activity yet" description="Changes made by household members will show up here." />
              ) : (
                <ul className="space-y-4">
                  {activity.entries.map((e) => (
                    <ActivityItem key={e.id} entry={e} compact />
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}
