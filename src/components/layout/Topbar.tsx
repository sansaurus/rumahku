import { Menu } from 'lucide-react'
import { HouseholdSwitcher } from '@/features/households/HouseholdSwitcher'
import { NotificationCenter } from './NotificationCenter'
import { SearchBox } from './SearchBox'
import { UserMenu } from './UserMenu'

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex size-10 items-center justify-center rounded-control text-ink-soft hover:bg-subtle lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="size-5" />
        </button>
        <div className="hidden lg:block">
          <HouseholdSwitcher />
        </div>
        <div className="min-w-0 flex-1 lg:hidden">
          <HouseholdSwitcher compact />
        </div>
        <div className="hidden flex-1 justify-center px-4 md:flex">
          <SearchBox />
        </div>
        <div className="flex items-center gap-1">
          <NotificationCenter />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
