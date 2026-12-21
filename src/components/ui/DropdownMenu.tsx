import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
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

const GAP = 8 // between the trigger and the menu
const EDGE = 8 // keep this far from the screen edges

/**
 * Lightweight accessible menu: click/Enter to open, arrows to move, Esc to close.
 * The menu is drawn in a layer on top of the page (a portal), so a card or list
 * with overflow-hidden can't cut it off. It opens below the trigger, or above it
 * when there isn't room below, and always stays on screen.
 */
export function DropdownMenu({ trigger, items = [], header, footer, align = 'end', width = 'w-56', children, label }: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const menuId = `${id}-menu`
  const [style, setStyle] = useState<CSSProperties>({ position: 'fixed', top: 0, left: 0, visibility: 'hidden' })

  const place = useCallback(() => {
    const trigger = rootRef.current?.getBoundingClientRect()
    const menu = menuRef.current
    if (!trigger || !menu) return
    const vw = document.documentElement.clientWidth
    const vh = window.innerHeight
    // Don't open over a bar fixed to the bottom of the screen (the phone tab bar).
    let floor = vh
    document.querySelectorAll<HTMLElement>('[data-menu-avoid]').forEach((el) => {
      const r = el.getBoundingClientRect()
      if (r.height > 0 && r.top > trigger.bottom) floor = Math.min(floor, r.top)
    })
    const w = Math.min(menu.offsetWidth, vw - EDGE * 2)
    const h = menu.scrollHeight
    const below = floor - trigger.bottom - GAP - EDGE
    const above = trigger.top - GAP - EDGE
    const up = h > below && above > below
    const room = Math.max(120, up ? above : below)
    let left = align === 'end' ? trigger.right - w : trigger.left
    left = Math.max(EDGE, Math.min(left, vw - w - EDGE))
    setStyle({
      position: 'fixed',
      left,
      maxWidth: vw - EDGE * 2,
      maxHeight: room,
      ...(up ? { bottom: vh - trigger.top + GAP } : { top: trigger.bottom + GAP }),
      transformOrigin: `${align === 'end' ? 'right' : 'left'} ${up ? 'bottom' : 'top'}`,
    })
  }, [align])

  useLayoutEffect(() => {
    if (!open) {
      setStyle((s) => ({ ...s, visibility: 'hidden' }))
      return
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, place])

  useEffect(() => {
    if (!open) return
    function onPointer(e: PointerEvent) {
      const t = e.target as Node
      if (rootRef.current?.contains(t) || menuRef.current?.contains(t)) return
      setOpen(false)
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
      {open && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          style={style}
          className={cn('z-[55] animate-pop-in overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface p-1.5 shadow-pop', width)}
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
        </div>,
        document.body,
      )}
    </div>
  )
}

export function DropdownSeparator() {
  return <div className="my-1.5 h-px bg-line" role="separator" />
}
