import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface DropdownItem {
  key: string
  label: ReactNode
  icon?: ReactNode
  onSelect?: () => void
  tone?: 'default' | 'danger'
  disabled?: boolean
  description?: ReactNode
  selected?: boolean
}

interface DropdownMenuProps {
  trigger: (props: { open: boolean; toggle: () => void; id: string; 'aria-expanded': boolean; 'aria-haspopup': 'menu'; 'aria-controls': string }) => ReactNode
  items?: DropdownItem[]
  header?: ReactNode
  footer?: ReactNode
  align?: 'start' | 'end'
  width?: string
  children?: ReactNode
  label?: string
}

/** Lightweight accessible menu: click/Enter to open, arrows to move, Esc to close. */
export function DropdownMenu({ trigger, items = [], header, footer, align = 'end', width = 'w-56', children, label }: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const menuId = `${id}-menu`

  useEffect(() => {
    if (!open) return
    function onPointer(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        rootRef.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus()
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const els = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [])
        if (els.length === 0) return
        e.preventDefault()
        const idx = els.indexOf(document.activeElement as HTMLElement)
        const next = e.key === 'ArrowDown' ? (idx + 1) % els.length : (idx - 1 + els.length) % els.length
        els[next].focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o), id, 'aria-expanded': open, 'aria-haspopup': 'menu', 'aria-controls': menuId })}
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className={cn(
            'absolute z-40 mt-2 animate-pop-in overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-pop',
            align === 'end' ? 'right-0' : 'left-0',
            width,
          )}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('[data-close-menu]')) setOpen(false)
          }}
        >
          {header}
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false)
                item.onSelect?.()
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus:outline-none',
                'disabled:cursor-not-allowed disabled:opacity-50',
                item.tone === 'danger' ? 'text-danger-500 hover:bg-danger-50 focus:bg-danger-50' : 'text-ink hover:bg-subtle focus:bg-subtle',
                item.selected && 'bg-sage-50',
              )}
            >
              {item.icon && <span className="shrink-0 text-current opacity-80 [&_svg]:size-4">{item.icon}</span>}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.label}</span>
                {item.description && <span className="block truncate text-xs text-muted">{item.description}</span>}
              </span>
            </button>
          ))}
          {children}
          {footer}
        </div>
      )}
    </div>
  )
}

export function DropdownSeparator() {
  return <div className="my-1.5 h-px bg-line" role="separator" />
}
