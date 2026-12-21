import { MoreHorizontal } from 'lucide-react'
import { Button } from './Button'
import { DropdownMenu, type DropdownItem } from './DropdownMenu'

/** "⋯" button that opens a small menu of row actions. */
export function ActionsMenu({ label, items, width = 'w-48' }: { label: string; items: DropdownItem[]; width?: string }) {
  return (
    <DropdownMenu
      width={width}
      label={label}
      items={items}
      trigger={({ toggle, ...aria }) => (
        <Button variant="ghost" size="icon-sm" onClick={toggle} {...aria} aria-label={label}>
          <MoreHorizontal className="size-[18px]" />
        </Button>
      )}
    />
  )
}
