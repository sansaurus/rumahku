import { useNavigate } from 'react-router-dom'
import { Zap } from 'lucide-react'
import { Modal } from '@/components/ui'
import { QUICK_ACTIONS } from './quickActions'

export function QuickActionsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <Modal open={open} onClose={onClose} title="Quick add" description="What would you like to add?" icon={<Zap />} size="sm">
      <ul className="grid grid-cols-1 gap-2 pb-4">
        {QUICK_ACTIONS.map((a) => {
          const Icon = a.icon
          return (
            <li key={a.key}>
              <button
                type="button"
                onClick={() => {
                  onClose()
                  navigate(a.to)
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-left transition-colors hover:border-sage-300 hover:bg-sage-50"
              >
                <span className="flex size-9 items-center justify-center rounded-lg bg-sage-100 text-sage-800">
                  <Icon className="size-[18px]" />
                </span>
                <span className="flex-1 text-sm font-semibold text-ink">{a.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
