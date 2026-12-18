import { NavLink } from 'react-router-dom'
import { PanelLeftClose, PanelLeftOpen, UserPlus } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { isAvailable, NAV_SECTIONS } from '@/config/navigation'
import { useHousehold } from '@/features/households/household-context'
import { cn } from '@/lib/cn'

interface SidebarProps {
  collapsed?: boolean
  onToggleCollapse?: () => void
  onNavigate?: () => void
  variant?: 'desktop' | 'drawer'
}

export function Sidebar({ collapsed = false, onToggleCollapse, onNavigate, variant = 'desktop' }: SidebarProps) {
  const { members, permissions, active } = useHousehold()
  const showInviteNudge = !collapsed && active && permissions.canInvite && members.length === 1

  return (
    <nav aria-label="Main navigation" className="flex h-full flex-col">
      <div className={cn('flex h-16 shrink-0 items-center border-b border-line', collapsed ? 'justify-center px-2' : 'justify-between px-5')}>
        <NavLink to="/" onClick={onNavigate} aria-label="RumahKu home" className="rounded-lg">
          <Logo collapsed={collapsed} />
        </NavLink>
        {variant === 'desktop' && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="size-[18px]" />
          </button>
        )}
      </div>

      <div className={cn('flex-1 overflow-y-auto py-4', collapsed ? 'px-2' : 'px-3')}>
        {NAV_SECTIONS.map((section) => (
          <div key={section.label} className="mb-5 last:mb-0">
            {collapsed ? (
              <div className="mx-auto mb-2 h-px w-6 bg-line" aria-hidden />
            ) : (
              <p className="text-overline mb-1.5 px-3 text-muted">{section.label}</p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon
                const soon = !isAvailable(item)
                return (
                  <li key={item.key}>
                    <NavLink
                      to={item.path}
                      end={item.path === '/'}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex items-center gap-3 rounded-[10px] text-sm font-medium transition-colors',
                          collapsed ? 'size-11 justify-center' : 'h-10 px-3',
                          isActive ? 'bg-sage-50 text-sage-800' : 'text-ink-soft hover:bg-subtle hover:text-ink',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-sage-600" aria-hidden />}
                          <Icon className={cn('size-[18px] shrink-0', isActive ? 'text-sage-700' : 'text-muted group-hover:text-ink-soft')} />
                          {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                          {!collapsed && soon && (
                            <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">Soon</span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>

      {showInviteNudge && (
        <div className="m-3 rounded-xl border border-sage-100 bg-sage-50 p-4">
          <p className="text-sm font-semibold text-sage-900">Bring your household in</p>
          <p className="mt-1 text-xs text-sage-800/80">RumahKu works best together. Invite family or housemates to share lists.</p>
          <NavLink
            to="/members?invite=1"
            onClick={onNavigate}
            className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-sage-800 px-3 text-xs font-semibold text-white hover:bg-sage-900"
          >
            <UserPlus className="size-3.5" /> Invite members
          </NavLink>
        </div>
      )}

      {variant === 'desktop' && collapsed && (
        <div className="flex justify-center border-t border-line py-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="size-[18px]" />
          </button>
        </div>
      )}
    </nav>
  )
}
