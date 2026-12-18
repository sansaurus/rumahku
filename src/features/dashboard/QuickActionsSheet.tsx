import { useNavigate } from 'react-router-dom'
import { Zap } from 'lucide-react'
import { Modal } from '@/components/ui'
import { cn } from '@/lib/cn'
import { QUICK_ACTIONS } from './quickActions'

export function QuickActionsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <Modal open={open} onClose={onClose} title="Quick add" description="What would you like to add?" icon={<Zap />} size="sm">
      <ul className="grid grid-cols-1 gap-2 pb-4">
        {QUICK_ACTIONS.map((a) => {
          const Icon = a.icon
          const enabled = Boolean(a.to)
          return (
            <li key={a.key}>
              <button
                type="button"
                disabled={!enabled}
                onClick={() => {
                  onClose()
                  if (a.to) navigate(a.to)
                }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-left transition-colors',
                  enabled ? 'hover:border-sage-300 hover:bg-sage-50' : 'cursor-not-allowed opacity-60',
                )}
              >
                <span className={cn('flex size-9 items-center justify-center rounded-lg', enabled ? 'bg-sage-100 text-sage-800' : 'bg-subtle text-muted')}>
                  <Icon className="size-[18px]" />
                </span>
                <span className="flex-1 text-sm font-semibold text-ink">{a.label}</span>
                {!enabled && <span className="text-meta">Phase {a.phase}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
