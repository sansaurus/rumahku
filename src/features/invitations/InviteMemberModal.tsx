import { useEffect, useState, type FormEvent } from 'react'
import { Mail, UserPlus } from 'lucide-react'
import { Button, Input, Modal, Select, Textarea } from '@/components/ui'
import { validateEmail } from '@/features/auth/validation'
import { useActiveHousehold } from '@/features/households/household-context'
import { roleDescriptions } from '@/features/households/permissions'
import { getErrorMessage } from '@/lib/errors'
import type { HouseholdRole } from '@/types/app'
import { inviteMember, type CreatedInvitation } from './api'
import { InviteCodePanel } from './InviteCodePanel'

interface Props {
  open: boolean
  onClose: () => void
  onInvited: () => void
}

export function InviteMemberModal({ open, onClose, onInvited }: Props) {
  const { active, permissions } = useActiveHousehold()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Exclude<HouseholdRole, 'owner'>>('member')
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)
  const [created, setCreated] = useState<(CreatedInvitation & { email: string }) | null>(null)

  useEffect(() => {
    if (open) {
      setEmail('')
      setRole('member')
      setMessage('')
      setErrors({})
      setCreated(null)
    }
  }, [open])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const v = validateEmail(email)
    setErrors({ email: v })
    if (v) return
    setSaving(true)
    try {
      const result = await inviteMember({ householdId: active.id, email, role, message })
      setCreated({ ...result, email: email.trim().toLowerCase() })
      onInvited()
    } catch (err) {
      setErrors({ form: getErrorMessage(err, 'Could not send the invitation.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={created ? 'Invitation created' : `Invite to ${active.name}`}
      description={
        created
          ? `${created.email} can join ${active.name} for the next 14 days.`
          : 'Invite someone by e-mail. You will get a code to send them, and they join by signing in with that address and entering the code.'
      }
      icon={<UserPlus />}
      footer={
        created ? (
          <>
            <Button variant="secondary" onClick={() => setCreated(null)}>
              Invite someone else
            </Button>
            <Button onClick={onClose}>Done</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="invite-form" loading={saving}>
              Create invitation
            </Button>
          </>
        )
      }
    >
      {created ? (
        <div className="pb-2">
          <InviteCodePanel email={created.email} code={created.code} householdName={active.name} />
        </div>
      ) : (
        <form id="invite-form" onSubmit={onSubmit} className="space-y-4 pb-2" noValidate>
          <Input
            label="E-mail address"
            type="email"
            inputMode="email"
            autoComplete="off"
            leftIcon={<Mail />}
            placeholder="family@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            required
            data-autofocus
          />
          <Select
            label="Role"
            value={role}
            onChange={(e) => setRole(e.target.value as 'admin' | 'member')}
            hint={roleDescriptions[role]}
            disabled={!permissions.canInviteAdmins}
            options={[
              { value: 'member', label: 'Member' },
              ...(permissions.canInviteAdmins ? [{ value: 'admin', label: 'Admin' }] : []),
            ]}
          />
          <Textarea
            label="Personal message"
            hint="Optional"
            placeholder="Join our household on RumahKu so we can share the grocery list!"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={300}
            rows={2}
          />
          {errors.form && (
            <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
              {errors.form}
            </p>
          )}
        </form>
      )}
    </Modal>
  )
}
