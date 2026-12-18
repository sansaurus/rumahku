import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { CheckCircle, DropdownMenu } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useHousehold } from '@/features/households/household-context'
import { cn } from '@/lib/cn'
import { displayName, formatDateTime, formatQuantity, formatRelative } from '@/lib/format'
import type { GroceryItem } from '@/types/app'
import { getCategory } from './categories'

interface Props {
  item: GroceryItem
  onToggle: (item: GroceryItem, purchased: boolean) => void
  onEdit: (item: GroceryItem) => void
  onDelete: (item: GroceryItem) => void
  showCategory?: boolean
}

export function GroceryItemRow({ item, onToggle, onEdit, onDelete, showCategory }: Props) {
  const { user } = useAuth()
  const { memberByUserId } = useHousehold()
  const nameOf = (id: string | null) => {
    if (!id) return 'a former member'
    if (id === user?.id) return 'you'
    const m = memberByUserId(id)
    return m ? displayName(m.profile) : 'a former member'
  }
  const category = getCategory(item.category)
  const CategoryIcon = category.icon
  const meta = item.is_purchased && item.purchased_at
    ? { text: `Bought by ${nameOf(item.purchased_by)}`, at: item.purchased_at }
    : { text: `Added by ${nameOf(item.created_by)}`, at: item.created_at }

  return (
    <li className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-subtle/60 sm:px-5">
      <CheckCircle
        checked={item.is_purchased}
        onChange={(next) => onToggle(item, next)}
        label={item.is_purchased ? `Mark ${item.name} as not purchased` : `Mark ${item.name} as purchased`}
      />
      <button type="button" onClick={() => onEdit(item)} className="min-w-0 flex-1 text-left" aria-label={`Edit ${item.name}`}>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className={cn('text-[15px] font-medium transition-colors', item.is_purchased ? 'text-muted line-through decoration-muted/60' : 'text-ink')}>
            {item.name}
          </span>
          <span className={cn('text-sm tabular-nums', item.is_purchased ? 'text-muted' : 'text-ink-soft')}>
            {formatQuantity(Number(item.quantity), item.unit)}
          </span>
        </div>
        {item.notes && <p className="mt-0.5 line-clamp-1 text-[13px] text-ink-soft">{item.notes}</p>}
        <p className="text-meta mt-1 flex flex-wrap items-center gap-x-1.5">
          {showCategory && (
            <>
              <span className="inline-flex items-center gap-1">
                <CategoryIcon className="size-3" aria-hidden /> {category.label}
              </span>
              <span aria-hidden>·</span>
            </>
          )}
          <span>{meta.text}</span>
          <span aria-hidden>·</span>
          <time dateTime={meta.at} title={formatDateTime(meta.at)}>
            {formatRelative(meta.at)}
          </time>
        </p>
      </button>
      <DropdownMenu
        width="w-44"
        label={`Actions for ${item.name}`}
        trigger={({ toggle, ...aria }) => (
          <button
            type="button"
            onClick={toggle}
            {...aria}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted opacity-100 hover:bg-line/60 hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100 sm:aria-expanded:opacity-100"
            aria-label={`More actions for ${item.name}`}
          >
            <MoreHorizontal className="size-[18px]" />
          </button>
        )}
        items={[
          { key: 'edit', label: 'Edit', icon: <Pencil />, onSelect: () => onEdit(item) },
          { key: 'delete', label: 'Delete', icon: <Trash2 />, tone: 'danger', onSelect: () => onDelete(item) },
        ]}
      />
    </li>
  )
}
