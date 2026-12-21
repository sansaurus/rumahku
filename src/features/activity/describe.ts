import {
  CheckCircle2,
  Home,
  LogOut,
  Mail,
  MailX,
  Pencil,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from 'lucide-react'
import type { ActivityLog } from '@/types/app'
import { roleLabels } from '@/features/households/permissions'

type Meta = Record<string, string | undefined>

export interface ActivityDescription {
  icon: LucideIcon
  tone: 'sage' | 'accent' | 'neutral' | 'danger'
  /** Sentence after the actor's name, e.g. "added Beras to the grocery list". */
  text: string
  /** When true, the sentence already names the subject and the actor is omitted. */
  standalone?: boolean
}

export function describeActivity(log: ActivityLog): ActivityDescription {
  const m = (log.metadata ?? {}) as Meta
  const name = m.name ?? 'an item'
  switch (log.action) {
    case 'household.created':
      return { icon: Home, tone: 'sage', text: `created the household ${m.name ?? ''}`.trim() }
    case 'household.updated':
      return { icon: Pencil, tone: 'neutral', text: 'updated the household details' }
    case 'member.joined':
      return { icon: UserPlus, tone: 'sage', text: 'joined the household' }
    case 'member.left':
      return { icon: LogOut, tone: 'neutral', text: 'left the household' }
    case 'member.removed':
      return { icon: UserMinus, tone: 'danger', text: `removed ${m.member_name ?? 'a member'} from the household` }
    case 'member.role_changed':
      return {
        icon: Shield,
        tone: 'neutral',
        text: `made ${m.member_name ?? 'a member'} ${m.role === 'admin' ? 'an admin' : 'a member'}`,
      }
    case 'member.ownership_transferred':
      return { icon: Shield, tone: 'accent', text: `transferred ownership to ${m.member_name ?? 'a member'}` }
    case 'invitation.sent':
      return { icon: Mail, tone: 'accent', text: `invited ${m.email ?? 'someone'} as ${m.role ? roleLabels[m.role as 'admin' | 'member'].toLowerCase() : 'member'}` }
    case 'invitation.revoked':
      return { icon: MailX, tone: 'neutral', text: `cancelled the invitation for ${m.email ?? 'someone'}` }
    case 'invitation.locked':
      return {
        icon: MailX,
        tone: 'danger',
        text: `The invitation for ${m.email ?? 'someone'} was locked after too many wrong codes`,
        standalone: true,
      }
    case 'invitation.declined':
      return { icon: MailX, tone: 'neutral', text: `${m.email ?? 'Someone'} declined the invitation`, standalone: true }
    case 'grocery_item.added':
      return { icon: Plus, tone: 'sage', text: `added ${name} to the grocery list` }
    case 'grocery_item.purchased':
      return { icon: CheckCircle2, tone: 'sage', text: `bought ${name}` }
    case 'grocery_item.unpurchased':
      return { icon: RotateCcw, tone: 'neutral', text: `moved ${name} back to the list` }
    case 'grocery_item.updated':
      return { icon: Pencil, tone: 'neutral', text: `updated ${name}` }
    case 'grocery_item.deleted':
      return { icon: Trash2, tone: 'danger', text: `removed ${name} from the grocery list` }
    default:
      return { icon: Pencil, tone: 'neutral', text: log.action.replace(/[._]/g, ' ') }
  }
}
