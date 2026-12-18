import { useNavigate } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useHousehold } from '@/features/households/household-context'
import { InvitationList } from './InvitationList'
import { useMyInvitations } from './useMyInvitations'

export function InvitationsPage() {
  const { user } = useAuth()
  const { reload, setActiveId } = useHousehold()
  const { invitations, loading, error, reload: reloadInvitations } = useMyInvitations()
  const navigate = useNavigate()

  return (
    <>
      <PageHeader title="Invitations" subtitle={`Households that have invited ${user?.email ?? 'you'} to join.`} />
      <div className="max-w-2xl">
        {loading ? (
          <Skeleton className="h-40 w-full rounded-card" />
        ) : error ? (
          <ErrorState message={error} onRetry={reloadInvitations} />
        ) : invitations.length === 0 ? (
          <div className="rounded-card border border-line bg-surface shadow-card">
            <EmptyState
              icon={<Mail />}
              title="No pending invitations"
              description={`When someone invites ${user?.email ?? 'your e-mail'} to their household, it will show up here.`}
            />
          </div>
        ) : (
          <InvitationList
            invitations={invitations}
            onChanged={reloadInvitations}
            onAccepted={async (id) => {
              await reload()
              setActiveId(id)
              navigate('/')
            }}
          />
        )}
      </div>
    </>
  )
}
