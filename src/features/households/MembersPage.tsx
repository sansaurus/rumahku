import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Crown, KeyRound, LogOut, Mail, MoreHorizontal, Shield, ShieldOff, Trash2, UserMinus, UserPlus, Users } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  DropdownMenu,
  EmptyState,
  Modal,
  SkeletonRows,
  useToast,
  type DropdownItem,
} from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { fetchHouseholdInvitations, isExpired, isLocked, regenerateInvitationCode, revokeInvitation } from '@/features/invitations/api'
import { InviteCodePanel } from '@/features/invitations/InviteCodePanel'
import { InviteMemberModal } from '@/features/invitations/InviteMemberModal'
import { getErrorMessage } from '@/lib/errors'
import { displayName, formatDate } from '@/lib/format'
import type { HouseholdInvitation, HouseholdMember, HouseholdRole } from '@/types/app'
import { removeMember, transferOwnership, updateMemberRole } from './api'
import { useActiveHousehold } from './household-context'
import { roleDescriptions, roleLabels } from './permissions'

const roleTone = { owner: 'dark', admin: 'accent', member: 'sage' } as const

type PendingAction =
  | { kind: 'remove'; member: HouseholdMember }
  | { kind: 'leave'; member: HouseholdMember }
  | { kind: 'transfer'; member: HouseholdMember }
  | { kind: 'revoke'; invitation: HouseholdInvitation }
  | { kind: 'newCode'; invitation: HouseholdInvitation }

export function MembersPage() {
  const { user } = useAuth()
  const { active, members, membersLoading, permissions, reload, reloadMembers } = useActiveHousehold()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [invitations, setInvitations] = useState<HouseholdInvitation[]>([])
  const [invLoading, setInvLoading] = useState(true)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [busy, setBusy] = useState(false)
  const [newCode, setNewCode] = useState<{ email: string; code: string } | null>(null)

  const loadInvitations = useCallback(async () => {
    if (!permissions.canInvite) {
      setInvLoading(false)
      return
    }
    try {
      setInvitations(await fetchHouseholdInvitations(active.id))
    } catch (e) {
      toast.error('Could not load invitations', getErrorMessage(e))
    } finally {
      setInvLoading(false)
    }
  }, [active.id, permissions.canInvite, toast])

  useEffect(() => {
    setInvLoading(true)
    void loadInvitations()
  }, [loadInvitations])

  useEffect(() => {
    if (params.get('invite') === '1') {
      if (permissions.canInvite) setInviteOpen(true)
      params.delete('invite')
      setParams(params, { replace: true })
    }
  }, [params, setParams, permissions.canInvite])

  async function changeRole(member: HouseholdMember, role: Exclude<HouseholdRole, 'owner'>) {
    try {
      await updateMemberRole(member.id, role)
      await reloadMembers()
      toast.success(`${displayName(member.profile)} is now ${role === 'admin' ? 'an admin' : 'a member'}`)
    } catch (e) {
      toast.error('Could not change the role', getErrorMessage(e))
    }
  }

  async function runPending() {
    if (!pending) return
    setBusy(true)
    try {
      if (pending.kind === 'remove') {
        await removeMember(pending.member.id)
        await reloadMembers()
        toast.success(`${displayName(pending.member.profile)} was removed`)
      } else if (pending.kind === 'leave') {
        await removeMember(pending.member.id)
        toast.success(`You left ${active.name}`)
        const remaining = await reload()
        navigate(remaining.length ? '/' : '/onboarding', { replace: true })
      } else if (pending.kind === 'transfer') {
        await transferOwnership(pending.member.id)
        await Promise.all([reload(), reloadMembers()])
        toast.success(`${displayName(pending.member.profile)} is now the owner`)
      } else if (pending.kind === 'revoke') {
        await revokeInvitation(pending.invitation.id)
        await loadInvitations()
        toast.success('Invitation cancelled')
      } else if (pending.kind === 'newCode') {
        const code = await regenerateInvitationCode(pending.invitation.id)
        setNewCode({ email: pending.invitation.email, code })
        await loadInvitations()
      }
      setPending(null)
    } catch (e) {
      toast.error('Something went wrong', getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  function memberActions(m: HouseholdMember): DropdownItem[] {
    const isSelf = m.user_id === user?.id
    const items: DropdownItem[] = []
    if (isSelf) {
      if (m.role !== 'owner') items.push({ key: 'leave', label: 'Leave household', icon: <LogOut />, tone: 'danger', onSelect: () => setPending({ kind: 'leave', member: m }) })
      return items
    }
    if (permissions.canManageRoles && m.role === 'member')
      items.push({ key: 'admin', label: 'Make admin', icon: <Shield />, onSelect: () => changeRole(m, 'admin') })
    if (permissions.canManageRoles && m.role === 'admin')
      items.push({ key: 'member', label: 'Make member', icon: <ShieldOff />, onSelect: () => changeRole(m, 'member') })
    if (permissions.canManageRoles && m.role !== 'owner')
      items.push({ key: 'transfer', label: 'Transfer ownership', icon: <Crown />, onSelect: () => setPending({ kind: 'transfer', member: m }) })
    if (permissions.canRemove(m.role))
      items.push({ key: 'remove', label: 'Remove from household', icon: <UserMinus />, tone: 'danger', onSelect: () => setPending({ kind: 'remove', member: m }) })
    return items
  }

  const openInvitations = invitations.filter((i) => i.status === 'pending')

  const confirmCopy = (() => {
    if (!pending) return { title: '', description: '', label: '' }
    switch (pending.kind) {
      case 'remove':
        return {
          title: `Remove ${displayName(pending.member.profile)}?`,
          description: `They will immediately lose access to everything in ${active.name}. You can invite them again later.`,
          label: 'Remove member',
        }
      case 'leave':
        return { title: `Leave ${active.name}?`, description: 'You will lose access to this household. Someone will need to invite you again to rejoin.', label: 'Leave household' }
      case 'transfer':
        return {
          title: 'Transfer ownership?',
          description: `${displayName(pending.member.profile)} will become the owner. You will become an admin and can no longer delete the household or manage roles.`,
          label: 'Transfer ownership',
        }
      case 'newCode':
        return {
          title: 'Make a new code?',
          description: `The code you sent to ${pending.invitation.email} will stop working. Send them the new one.`,
          label: 'Make new code',
        }
      case 'revoke':
        return { title: 'Cancel invitation?', description: `${pending.invitation.email} will no longer be able to join with this invitation.`, label: 'Cancel invitation' }
    }
  })()

  return (
    <>
      <PageHeader
        title="Household Members"
        subtitle={`People who share ${active.name}. Manage who can join and what they can do.`}
        actions={
          permissions.canInvite && (
            <Button leftIcon={<UserPlus className="size-4" />} onClick={() => setInviteOpen(true)}>
              Invite member
            </Button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader icon={<Users />} title={`Members · ${members.length}`} description="Everyone with access to this household" />
            <CardBody className="px-0 pb-2">
              {membersLoading && members.length === 0 ? (
                <div className="px-5 pb-3">
                  <SkeletonRows rows={3} />
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {members.map((m) => {
                    const isSelf = m.user_id === user?.id
                    const actions = memberActions(m)
                    const name = displayName(m.profile)
                    return (
                      <li key={m.id} className="flex items-center gap-3 px-5 py-3.5">
                        <Avatar name={name} color={m.color} size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-2 truncate text-[15px] font-semibold text-ink">
                            <span className="truncate">{name}</span>
                            {isSelf && <span className="text-xs font-medium text-muted">(you)</span>}
                          </p>
                          <p className="truncate text-sm text-ink-soft">{m.profile?.email}</p>
                          <p className="text-meta mt-0.5 sm:hidden">Joined {formatDate(m.joined_at)}</p>
                        </div>
                        <span className="text-meta hidden whitespace-nowrap sm:block">Joined {formatDate(m.joined_at)}</span>
                        <Badge tone={roleTone[m.role]}>{roleLabels[m.role]}</Badge>
                        {actions.length > 0 ? (
                          <DropdownMenu
                            width="w-56"
                            label={`Actions for ${name}`}
                            items={actions}
                            trigger={({ toggle, ...aria }) => (
                              <Button variant="ghost" size="icon-sm" onClick={toggle} {...aria} aria-label={`Actions for ${name}`}>
                                <MoreHorizontal className="size-[18px]" />
                              </Button>
                            )}
                          />
                        ) : (
                          <span className="w-8" aria-hidden />
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardBody>
          </Card>

          {permissions.canInvite && (
            <Card>
              <CardHeader
                icon={<Mail />}
                title="Invitations"
                description="Pending and recent invitations"
                action={
                  <Button variant="secondary" size="sm" leftIcon={<UserPlus className="size-3.5" />} onClick={() => setInviteOpen(true)}>
                    Invite
                  </Button>
                }
              />
              <CardBody className="px-0 pb-2">
                {invLoading ? (
                  <div className="px-5 pb-3">
                    <SkeletonRows rows={2} />
                  </div>
                ) : invitations.length === 0 ? (
                  <EmptyState compact icon={<Mail />} title="No invitations yet" description="Invite family members or housemates by e-mail." />
                ) : (
                  <ul className="divide-y divide-line">
                    {invitations.slice(0, 15).map((inv) => {
                      const expired = inv.status === 'pending' && isExpired(inv)
                      const locked = isLocked(inv)
                      const status = expired
                        ? 'Expired'
                        : locked
                          ? 'Locked'
                          : { pending: 'Pending', accepted: 'Accepted', declined: 'Declined', revoked: 'Cancelled' }[inv.status]
                      const tone = locked ? 'danger' : expired ? 'neutral' : inv.status === 'pending' ? 'accent' : inv.status === 'accepted' ? 'sage' : 'neutral'
                      const invActions: DropdownItem[] = [
                        {
                          key: 'code',
                          label: 'New code',
                          description: 'If they lost the code',
                          icon: <KeyRound />,
                          onSelect: () => setPending({ kind: 'newCode', invitation: inv }),
                        },
                        {
                          key: 'revoke',
                          label: 'Cancel invitation',
                          icon: <Trash2 />,
                          tone: 'danger',
                          onSelect: () => setPending({ kind: 'revoke', invitation: inv }),
                        },
                      ]
                      return (
                        <li key={inv.id} className="flex items-center gap-3 px-5 py-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-subtle text-muted">
                            <Mail className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-ink">{inv.email}</p>
                            <p className="text-meta">
                              {roleLabels[inv.role]} · sent {formatDate(inv.created_at)}
                              {inv.status === 'pending' && !expired && ` · expires ${formatDate(inv.expires_at)}`}
                              {locked && ' · too many wrong codes'}
                            </p>
                          </div>
                          <Badge tone={tone}>{status}</Badge>
                          {inv.status === 'pending' && !expired ? (
                            <DropdownMenu
                              width="w-56"
                              label={`Actions for invitation to ${inv.email}`}
                              items={invActions}
                              trigger={({ toggle, ...aria }) => (
                                <Button variant="ghost" size="icon-sm" onClick={toggle} {...aria} aria-label={`Actions for invitation to ${inv.email}`}>
                                  <MoreHorizontal className="size-[18px]" />
                                </Button>
                              )}
                            />
                          ) : (
                            <span className="w-8" aria-hidden />
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
                {openInvitations.length > 0 && (
                  <p className="text-meta border-t border-line px-5 pt-3">Invitees join by signing in with the invited e-mail address and entering their invite code.</p>
                )}
              </CardBody>
            </Card>
          )}
        </div>

        <Card className="h-fit">
          <CardHeader icon={<Shield />} title="Roles & permissions" />
          <CardBody>
            <dl className="space-y-4">
              {(['owner', 'admin', 'member'] as const).map((r) => (
                <div key={r}>
                  <dt>
                    <Badge tone={roleTone[r]}>{roleLabels[r]}</Badge>
                  </dt>
                  <dd className="mt-1.5 text-sm text-ink-soft">{roleDescriptions[r]}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
      </div>

      <InviteMemberModal open={inviteOpen} onClose={() => setInviteOpen(false)} onInvited={loadInvitations} />
      <Modal
        open={!!newCode}
        onClose={() => setNewCode(null)}
        title="New invite code"
        description={newCode ? `The old code no longer works. ${newCode.email} has 14 days to use this one.` : undefined}
        icon={<KeyRound />}
        footer={<Button onClick={() => setNewCode(null)}>Done</Button>}
      >
        {newCode && (
          <div className="pb-2">
            <InviteCodePanel email={newCode.email} code={newCode.code} householdName={active.name} />
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={!!pending}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirmLabel={confirmCopy.label}
        tone={pending?.kind === 'transfer' || pending?.kind === 'newCode' ? 'primary' : 'danger'}
        loading={busy}
        onConfirm={runPending}
        onCancel={() => setPending(null)}
      />
    </>
  )
}
