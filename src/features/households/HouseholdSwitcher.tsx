import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronsUpDown, Home, Mail, Plus } from 'lucide-react'
import { DropdownMenu, DropdownSeparator, Modal, useToast } from '@/components/ui'
import { cn } from '@/lib/cn'
import { CreateHouseholdForm } from './CreateHouseholdForm'
import { useHousehold } from './household-context'
import { roleLabels } from './permissions'

export function HouseholdSwitcher({ compact }: { compact?: boolean }) {
  const { households, active, setActiveId, reload } = useHousehold()
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()

  if (!active) return null

  return (
    <>
      <DropdownMenu
        align="start"
        width="w-72"
        label="Switch household"
        trigger={({ toggle, ...aria }) => (
          <button
            type="button"
            onClick={toggle}
            {...aria}
            className={cn(
              'flex min-w-0 items-center gap-2.5 rounded-control text-left transition-colors hover:bg-subtle',
              compact ? 'h-10 max-w-[11rem] px-2' : 'h-10 max-w-[16rem] border border-line bg-surface px-2.5 shadow-card',
            )}
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sage-100 text-sage-800">
              <Home className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{active.name}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted" />
          </button>
        )}
        header={<p className="text-overline px-2.5 pb-1.5 pt-1 text-muted">Your households</p>}
        items={households.map((h) => ({
          key: h.id,
          label: h.name,
          description: roleLabels[h.membership.role],
          icon: h.id === active.id ? <Check className="text-sage-700" /> : <Home />,
          selected: h.id === active.id,
          onSelect: () => {
            if (h.id !== active.id) {
              setActiveId(h.id)
              toast.info(`Switched to ${h.name}`)
            }
          },
        }))}
        footer={
          <>
            <DropdownSeparator />
            <button
              type="button"
              role="menuitem"
              data-close-menu
              onClick={() => setCreating(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-ink hover:bg-subtle focus:bg-subtle focus:outline-none"
            >
              <Plus className="size-4 opacity-80" /> Create a household
            </button>
            <button
              type="button"
              role="menuitem"
              data-close-menu
              onClick={() => navigate('/invitations')}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-ink hover:bg-subtle focus:bg-subtle focus:outline-none"
            >
              <Mail className="size-4 opacity-80" /> Join with an invitation
            </button>
          </>
        }
      />
      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Create a household"
        description="You'll be the owner and can invite others to join."
        icon={<Home />}
      >
        <div className="pb-3">
          <CreateHouseholdForm
            onCancel={() => setCreating(false)}
            onCreated={async (id) => {
              await reload()
              setActiveId(id)
              setCreating(false)
              toast.success('Household created')
              navigate('/')
            }}
          />
        </div>
      </Modal>
    </>
  )
}
