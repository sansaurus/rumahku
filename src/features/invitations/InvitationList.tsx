import { useState } from 'react'
import { Check, Clock, Home, X } from 'lucide-react'
import { Badge, Button, ConfirmDialog, useToast } from '@/components/ui'
import { roleLabels } from '@/features/households/permissions'
import { getErrorMessage } from '@/lib/errors'
import { formatDate } from '@/lib/format'
import type { MyInvitation } from '@/types/app'
import { respondToInvitation } from './api'

interface Props {
  invitations: MyInvitation[]
  onAccepted: (householdId: string, householdName: string) => void | Promise<void>
  onChanged: () => void | Promise<void>
}

export function InvitationList({ invitations, onAccepted, onChanged }: Props) {
  const toast = useToast()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [declining, setDeclining] = useState<MyInvitation | null>(null)

  async function accept(inv: MyInvitation) {
    setBusyId(inv.id)
    try {
      const householdId = await respondToInvitation(inv.id, true)
      toast.success(`Welcome to ${inv.household_name}!`)
      if (householdId) await onAccepted(householdId, inv.household_name)
    } catch (e) {
      toast.error('Could not accept the invitation', getErrorMessage(e))
      await onChanged()
    } finally {
      setBusyId(null)
    }
  }

  async function decline() {
    if (!declining) return
    setBusyId(declining.id)
    try {
      await respondToInvitation(declining.id, false)
      toast.info('Invitation declined')
      setDeclining(null)
      await onChanged()
    } catch (e) {
      toast.error('Could not decline the invitation', getErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <ul className="space-y-3">
        {invitations.map((inv) => (
          <li key={inv.id} className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-start gap-3.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-sage-800">
                <Home className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-card-title truncate">{inv.household_name}</p>
                  <Badge tone={inv.role === 'admin' ? 'accent' : 'sage'}>{roleLabels[inv.role]}</Badge>
                </div>
                <p className="mt-0.5 text-sm text-ink-soft">
                  Invited by <span className="font-medium text-ink">{inv.invited_by_name}</span> · {formatDate(inv.created_at)}
                </p>
                {inv.message && <p className="mt-2 rounded-lg bg-subtle px-3 py-2 text-sm italic text-ink-soft">“{inv.message}”</p>}
                <p className="text-meta mt-2 flex items-center gap-1">
                  <Clock className="size-3.5" /> Expires {formatDate(inv.expires_at)}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" leftIcon={<X className="size-4" />} onClick={() => setDeclining(inv)} disabled={busyId === inv.id}>
                Decline
              </Button>
              <Button leftIcon={<Check className="size-4" />} onClick={() => accept(inv)} loading={busyId === inv.id && !declining}>
                Accept & join
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={!!declining}
        title="Decline invitation?"
        description={declining ? `You won't join ${declining.household_name}. They can send you a new invitation later.` : ''}
        confirmLabel="Decline"
        loading={!!declining && busyId === declining.id}
        onConfirm={decline}
        onCancel={() => setDeclining(null)}
      />
    </>
  )
}
