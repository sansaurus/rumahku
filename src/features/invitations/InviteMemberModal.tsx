import { useEffect, useState, type FormEvent } from 'react'
import { Check, Copy, Mail, UserPlus } from 'lucide-react'
import { Button, Input, Modal, Select, Textarea } from '@/components/ui'
import { validateEmail } from '@/features/auth/validation'
import { useActiveHousehold } from '@/features/households/household-context'
import { roleDescriptions } from '@/features/households/permissions'
import { getErrorMessage } from '@/lib/errors'
import type { HouseholdRole } from '@/types/app'
import { inviteMember } from './api'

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
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const signUpLink = `${window.location.origin}/register`

  useEffect(() => {
    if (open) {
      setEmail('')
      setRole('member')
      setMessage('')
      setErrors({})
      setSentTo(null)
      setCopied(false)
    }
  }, [open])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const v = validateEmail(email)
    setErrors({ email: v })
    if (v) return
    setSaving(true)
    try {
      await inviteMember({ householdId: active.id, email, role, message })
      setSentTo(email.trim().toLowerCase())
      onInvited()
    } catch (err) {
      setErrors({ form: getErrorMessage(err, 'Could not send the invitation.') })
    } finally {
      setSaving(false)
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(signUpLink)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={sentTo ? 'Invitation created' : `Invite to ${active.name}`}
      description={sentTo ? undefined : 'Invite someone by e-mail. They join when they sign in with that address and accept.'}
      icon={<UserPlus />}
      footer={
        sentTo ? (
          <>
            <Button variant="secondary" onClick={() => setSentTo(null)}>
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
      {sentTo ? (
        <div className="space-y-4 pb-2">
          <div className="flex items-start gap-3 rounded-xl bg-sage-50 p-4">
            <Check className="mt-0.5 size-5 shrink-0 text-sage-700" />
            <p className="text-sm text-sage-900">
              <span className="font-semibold">{sentTo}</span> can now join {active.name}. The invitation is valid for 14 days.
            </p>
          </div>
          <div>
            <p className="text-label text-ink">Let them know</p>
            <p className="mt-1 text-sm text-ink-soft">
              Share this link. Once they sign up or sign in with <span className="font-medium text-ink">{sentTo}</span>, the invitation will be waiting for them.
            </p>
            <div className="mt-3 flex gap-2">
              <input readOnly value={signUpLink} aria-label="Sign-up link" className="h-10 min-w-0 flex-1 rounded-control border border-line bg-subtle px-3 text-sm text-ink-soft" />
              <Button variant="secondary" onClick={copyLink} leftIcon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}>
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </div>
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
