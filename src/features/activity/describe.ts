import {
  CalendarDays,
  CheckCircle2,
  HandCoins,
  ListChecks,
  Package,
  Receipt,
  Refrigerator,
  Wallet,
  Wrench,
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
import { formatCurrency } from '@/lib/format'

type Meta = Record<string, string | number | undefined>

/** Wording for the generic <entity>.added / .updated / .deleted actions. */
const ENTITIES: Record<string, { icon: LucideIcon; added: (n: string) => string; updated: (n: string) => string; deleted: (n: string) => string }> = {
  chore: { icon: ListChecks, added: (n) => `added the chore ${n}`, updated: (n) => `updated the chore ${n}`, deleted: (n) => `deleted the chore ${n}` },
  calendar_event: { icon: CalendarDays, added: (n) => `added ${n} to the calendar`, updated: (n) => `updated the event ${n}`, deleted: (n) => `removed ${n} from the calendar` },
  inventory_item: { icon: Package, added: (n) => `added ${n} to the inventory`, updated: (n) => `updated ${n} in the inventory`, deleted: (n) => `removed ${n} from the inventory` },
  maintenance_schedule: { icon: Wrench, added: (n) => `scheduled ${n}`, updated: (n) => `updated the schedule ${n}`, deleted: (n) => `deleted the schedule ${n}` },
  maintenance_record: { icon: Wrench, added: (n) => `logged a service: ${n}`, updated: (n) => `updated the service record ${n}`, deleted: (n) => `deleted the service record ${n}` },
  bill: { icon: Receipt, added: (n) => `added the bill ${n}`, updated: (n) => `updated the bill ${n}`, deleted: (n) => `deleted the bill ${n}` },
  expense: { icon: Wallet, added: (n) => `added the expense ${n}`, updated: (n) => `updated the expense ${n}`, deleted: (n) => `deleted the expense ${n}` },
  pantry_item: { icon: Refrigerator, added: (n) => `added ${n} to the pantry`, updated: (n) => `updated ${n} in the pantry`, deleted: (n) => `removed ${n} from the pantry` },
}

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
  const name = String(m.name ?? 'an item')
  const money = m.amount !== undefined ? ` (${formatCurrency(Number(m.amount))})` : ''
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
    case 'chore.completed':
      return { icon: CheckCircle2, tone: 'sage', text: `completed ${name}` }
    case 'chore.reopened':
      return { icon: RotateCcw, tone: 'neutral', text: `reopened ${name}` }
    case 'bill.paid':
      return { icon: CheckCircle2, tone: 'sage', text: `paid ${name}${money}` }
    case 'bill.payment_undone':
      return { icon: RotateCcw, tone: 'neutral', text: `undid the payment for ${name}${money}` }
    case 'settlement.added':
      return { icon: HandCoins, tone: 'sage', text: `recorded that ${m.from_name ?? 'someone'} paid ${m.to_name ?? 'someone'}${money}` }
    case 'settlement.deleted':
      return { icon: Trash2, tone: 'danger', text: `deleted a repayment from ${m.from_name ?? 'someone'} to ${m.to_name ?? 'someone'}${money}` }
    default: {
      const [entity, verb] = log.action.split('.')
      const e = ENTITIES[entity]
      if (e && (verb === 'added' || verb === 'updated' || verb === 'deleted')) {
        return { icon: verb === 'deleted' ? Trash2 : e.icon, tone: verb === 'added' ? 'sage' : verb === 'deleted' ? 'danger' : 'neutral', text: e[verb](name) }
      }
      return { icon: Pencil, tone: 'neutral', text: log.action.replace(/[._]/g, ' ') }
    }
  }
}
