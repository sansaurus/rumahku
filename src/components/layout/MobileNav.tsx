import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Menu, Plus, ShoppingBasket, Users } from 'lucide-react'
import { cn } from '@/lib/cn'

const itemClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
    isActive ? 'text-sage-800' : 'text-muted hover:text-ink',
  )

export function MobileNav({ onOpenMenu, onQuickAdd }: { onOpenMenu: () => void; onQuickAdd: () => void }) {
  return (
    <nav
      aria-label="Mobile navigation"
      data-menu-avoid
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-stretch px-2">
        <NavLink to="/" end className={itemClass}>
          <LayoutDashboard className="size-5" />
          Home
        </NavLink>
        <NavLink to="/groceries" className={itemClass}>
          <ShoppingBasket className="size-5" />
          Groceries
        </NavLink>
        <div className="flex flex-1 items-center justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            className="flex size-12 -translate-y-3 items-center justify-center rounded-2xl bg-sage-800 text-white shadow-pop ring-4 ring-canvas active:scale-95"
            aria-label="Quick add"
          >
            <Plus className="size-6" />
          </button>
        </div>
        <NavLink to="/members" className={itemClass}>
          <Users className="size-5" />
          Members
        </NavLink>
        <button type="button" onClick={onOpenMenu} className={itemClass({ isActive: false })} aria-label="Open menu">
          <Menu className="size-5" />
          More
        </button>
      </div>
    </nav>
  )
}
