import { useState } from 'react'
import { Check, Copy, KeyRound, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui'
import { formatInviteCode } from './api'

interface Props {
  email: string
  code: string
  householdName: string
}

type Copied = 'code' | 'message' | null

/**
 * Shows a freshly created invite code. The code is only ever shown here:
 * the database keeps a hash, so a lost code has to be replaced ("New code").
 */
export function InviteCodePanel({ email, code, householdName }: Props) {
  const [copied, setCopied] = useState<Copied>(null)
  const pretty = formatInviteCode(code)
  const link = `${window.location.origin}/register`
  const shareText =
    `Hi! I've invited you to join "${householdName}" on RumahKu.\n\n` +
    `1. Sign up or sign in at ${link} using ${email}\n` +
    `2. Tap "Accept & join" and enter this code: ${pretty}\n\n` +
    `The code works for 14 days.`

  async function copy(what: Exclude<Copied, null>, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      window.setTimeout(() => setCopied((c) => (c === what ? null : c)), 2000)
    } catch {
      setCopied(null)
    }
  }

  function shareOnWhatsApp() {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-subtle p-4 text-center">
        <p className="flex items-center justify-center gap-1.5 text-overline text-ink-soft">
          <KeyRound className="size-3.5" aria-hidden />
          Invite code
        </p>
        <p className="mt-2 font-mono text-[28px] font-bold tracking-[0.18em] text-sage-900 tabular-nums" data-testid="invite-code">
          {pretty}
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => copy('code', pretty)}
          leftIcon={copied === 'code' ? <Check className="size-4" /> : <Copy className="size-4" />}
        >
          {copied === 'code' ? 'Copied' : 'Copy code'}
        </Button>
      </div>

      <div>
        <p className="text-label text-ink">Send it to them</p>
        <p className="mt-1 text-sm text-ink-soft">
          They need this code <span className="font-medium text-ink">and</span> to sign in with{' '}
          <span className="font-medium text-ink">{email}</span> to join.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Button className="sm:flex-1" onClick={shareOnWhatsApp} leftIcon={<MessageCircle className="size-4" />}>
            Share on WhatsApp
          </Button>
          <Button
            variant="secondary"
            className="sm:flex-1"
            onClick={() => copy('message', shareText)}
            leftIcon={copied === 'message' ? <Check className="size-4" /> : <Copy className="size-4" />}
          >
            {copied === 'message' ? 'Message copied' : 'Copy message'}
          </Button>
        </div>
      </div>

      <p className="rounded-lg bg-accent-50 px-3 py-2 text-[13px] leading-5 text-ink-soft">
        For safety, the code is shown only once. If it gets lost, use <span className="font-medium text-ink">New code</span> on the Members
        page.
      </p>
    </div>
  )
}
