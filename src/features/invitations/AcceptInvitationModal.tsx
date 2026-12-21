import { useEffect, useState, type FormEvent } from 'react'
import { KeyRound } from 'lucide-react'
import { Button, Input, Modal } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'
import type { MyInvitation } from '@/types/app'
import { acceptInvitation, normaliseInviteCode } from './api'

interface Props {
  invitation: MyInvitation | null
  onClose: () => void
  onJoined: (householdId: string, householdName: string) => void | Promise<void>
  /** The invitation can no longer be used (locked, expired, revoked). */
  onGone: () => void | Promise<void>
}

export function AcceptInvitationModal({ invitation, onClose, onJoined, onGone }: Props) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (invitation) {
      setCode('')
      setError(null)
    }
  }, [invitation])

  function onChange(value: string) {
    // Keep what they type readable: upper-case, letters/digits, dash after 4.
    const raw = normaliseInviteCode(value).slice(0, 8)
    setCode(raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw)
    setError(null)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!invitation) return
    if (normaliseInviteCode(code).length !== 8) {
      setError('The code has 8 letters and numbers, like ABCD-2345.')
      return
    }
    setSaving(true)
    try {
      const res = await acceptInvitation(invitation.id, code)
      if (res.result === 'joined') {
        await onJoined(res.household_id, invitation.household_name)
      } else if (res.result === 'invalid_code') {
        setError(
          res.attempts_left === 1
            ? 'That code is not right. You have 1 try left before this invitation is locked.'
            : `That code is not right. You have ${res.attempts_left} tries left.`,
        )
      } else {
        setError(null)
        await onGone()
        onClose()
        return
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not accept the invitation.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={!!invitation}
      onClose={onClose}
      dismissible={!saving}
      title={invitation ? `Join ${invitation.household_name}` : 'Join household'}
      description={
        invitation ? `Enter the invite code ${invitation.invited_by_name} sent you. Ask them for it if you don't have it.` : undefined
      }
      icon={<KeyRound />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="accept-invite-form" loading={saving}>
            Join household
          </Button>
        </>
      }
    >
      <form id="accept-invite-form" onSubmit={onSubmit} className="pb-2" noValidate>
        <Input
          label="Invite code"
          value={code}
          onChange={(e) => onChange(e.target.value)}
          placeholder="ABCD-2345"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          maxLength={12}
          className="font-mono text-lg tracking-[0.15em]"
          error={error}
          data-autofocus
        />
      </form>
    </Modal>
  )
}
