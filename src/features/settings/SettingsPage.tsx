import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, Check, Home, Palette, UserRound } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Avatar, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, Input, Textarea, useToast } from '@/components/ui'
import { updateProfile } from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { deleteHousehold, removeMember, updateHousehold, updateMyColor } from '@/features/households/api'
import { useActiveHousehold } from '@/features/households/household-context'
import { roleLabels } from '@/features/households/permissions'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { displayName } from '@/lib/format'

const MEMBER_COLORS = ['#789780', '#365B46', '#E9A66A', '#6A8CAF', '#B07AA1', '#C9705F', '#5F9EA0', '#C7A84F', '#8C7B6B']

function ProfileSection() {
  const { user, profile, setProfile } = useAuth()
  const { active, reload, reloadMembers } = useActiveHousehold()
  const toast = useToast()
  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [color, setColor] = useState(active.membership.color)

  useEffect(() => setFullName(profile?.full_name ?? ''), [profile?.full_name])
  useEffect(() => setColor(active.membership.color), [active.membership.color])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!fullName.trim()) return setError('Enter your name.')
    if (!user) return
    setError(null)
    setSaving(true)
    try {
      setProfile(await updateProfile(user.id, { full_name: fullName.trim() }))
      await reloadMembers()
      toast.success('Profile updated')
    } catch (err) {
      toast.error('Could not update your profile', getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function pickColor(c: string) {
    const previous = color
    setColor(c)
    try {
      await updateMyColor(active.membership.id, c)
      await Promise.all([reload(), reloadMembers()])
    } catch (err) {
      setColor(previous)
      toast.error('Could not update your colour', getErrorMessage(err))
    }
  }

  return (
    <Card id="profile" className="scroll-mt-24">
      <CardHeader icon={<UserRound />} title="Your profile" description="How you appear to your household members" />
      <CardBody>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="flex items-center gap-4">
            <Avatar name={fullName || displayName(profile)} color={color} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{fullName || displayName(profile)}</p>
              <p className="truncate text-sm text-ink-soft">{user?.email}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} error={error} maxLength={100} autoComplete="name" />
            <Input label="E-mail" value={user?.email ?? ''} readOnly disabled hint="Used to sign in and to receive invitations." />
          </div>
          <div>
            <p className="text-label flex items-center gap-1.5 text-ink">
              <Palette className="size-4 text-muted" /> Your colour in {active.name}
            </p>
            <p className="text-meta mt-0.5">Used for your avatar and, later, your chores and calendar events.</p>
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Member colour">
              {MEMBER_COLORS.map((c) => {
                const selected = c.toLowerCase() === color.toLowerCase()
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`Colour ${c}`}
                    onClick={() => !selected && pickColor(c)}
                    className={cn('flex size-9 items-center justify-center rounded-full ring-offset-2 transition-transform hover:scale-105', selected && 'ring-2 ring-ink')}
                    style={{ backgroundColor: c }}
                  >
                    {selected && <Check className="size-4 text-white" strokeWidth={3} />}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving} disabled={fullName.trim() === (profile?.full_name ?? '')}>
              Save profile
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

function HouseholdSection() {
  const { active, permissions, reload } = useActiveHousehold()
  const toast = useToast()
  const [name, setName] = useState(active.name)
  const [description, setDescription] = useState(active.description ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setName(active.name)
    setDescription(active.description ?? '')
  }, [active.id, active.name, active.description])

  const dirty = name.trim() !== active.name || (description.trim() || null) !== (active.description ?? null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Give your household a name.')
    setError(null)
    setSaving(true)
    try {
      await updateHousehold(active.id, { name: name.trim(), description: description.trim() || null })
      await reload()
      toast.success('Household details saved')
    } catch (err) {
      toast.error('Could not save household details', getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card id="household" className="scroll-mt-24">
      <CardHeader
        icon={<Home />}
        title="Household"
        description="Details shared with all members"
        action={<Badge tone="sage">Your role: {roleLabels[active.membership.role]}</Badge>}
      />
      <CardBody>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Input label="Household name" value={name} onChange={(e) => setName(e.target.value)} error={error} maxLength={80} disabled={!permissions.canEditHousehold} />
          <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={2} disabled={!permissions.canEditHousehold} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Currency" value="Malaysian Ringgit (RM)" readOnly disabled hint="Used by bills and expenses (Phase 4)." />
            <Input label="Time zone" value={active.timezone} readOnly disabled />
          </div>
          {permissions.canEditHousehold ? (
            <div className="flex justify-end">
              <Button type="submit" loading={saving} disabled={!dirty}>
                Save changes
              </Button>
            </div>
          ) : (
            <p className="text-meta">Only owners and admins can edit household details.</p>
          )}
        </form>
      </CardBody>
    </Card>
  )
}

function DangerZone() {
  const { active, permissions, reload } = useActiveHousehold()
  const toast = useToast()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'leave' | 'delete' | null>(null)
  const [confirmText, setConfirmText] = useState('')
  const [busy, setBusy] = useState(false)

  async function run() {
    setBusy(true)
    try {
      if (mode === 'delete') await deleteHousehold(active.id)
      else await removeMember(active.membership.id)
      toast.success(mode === 'delete' ? `${active.name} was deleted` : `You left ${active.name}`)
      setMode(null)
      const remaining = await reload()
      navigate(remaining.length ? '/' : '/onboarding', { replace: true })
    } catch (err) {
      toast.error('Something went wrong', getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="border-danger-500/25">
      <CardHeader icon={<AlertTriangle className="text-danger-500" />} title="Danger zone" description="These actions cannot be undone" />
      <CardBody className="space-y-4">
        {active.membership.role !== 'owner' && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink">Leave this household</p>
              <p className="text-sm text-ink-soft">You will lose access to all of {active.name}&apos;s records.</p>
            </div>
            <Button variant="secondary" className="text-danger-500" onClick={() => setMode('leave')}>
              Leave household
            </Button>
          </div>
        )}
        {permissions.canDeleteHousehold && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink">Delete this household</p>
              <p className="text-sm text-ink-soft">Permanently removes the household, its members&apos; access and all of its data.</p>
            </div>
            <Button variant="danger" onClick={() => (setConfirmText(''), setMode('delete'))}>
              Delete household
            </Button>
          </div>
        )}
        {active.membership.role === 'owner' && (
          <p className="text-meta">Owners can&apos;t leave. Transfer ownership from the Members page first, or delete the household.</p>
        )}
      </CardBody>
      <ConfirmDialog
        open={mode !== null}
        title={mode === 'delete' ? `Delete ${active.name}?` : `Leave ${active.name}?`}
        description={
          mode === 'delete'
            ? 'This permanently deletes the household and everything in it for all members. This cannot be undone.'
            : 'You will need a new invitation to rejoin.'
        }
        confirmLabel={mode === 'delete' ? 'Delete forever' : 'Leave household'}
        loading={busy}
        onConfirm={() => {
          if (mode === 'delete' && confirmText.trim() !== active.name) return
          void run()
        }}
        onCancel={() => setMode(null)}
      >
        {mode === 'delete' && (
          <Input
            label={
              <>
                Type <span className="font-semibold">{active.name}</span> to confirm
              </>
            }
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoComplete="off"
            error={confirmText && confirmText.trim() !== active.name ? 'The name does not match.' : null}
          />
        )}
      </ConfirmDialog>
    </Card>
  )
}

export function SettingsPage() {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' })
  }, [hash])

  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your profile and your household's details." />
      <div className="max-w-3xl space-y-6">
        <ProfileSection />
        <HouseholdSection />
        <DangerZone />
      </div>
    </>
  )
}
