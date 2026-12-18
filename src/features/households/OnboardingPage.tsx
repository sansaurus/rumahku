import { Navigate, useNavigate } from 'react-router-dom'
import { Home, LogOut, Mail, RotateCw } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { Button, Card, Skeleton, useToast } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { InvitationList } from '@/features/invitations/InvitationList'
import { useMyInvitations } from '@/features/invitations/useMyInvitations'
import { displayName, firstName } from '@/lib/format'
import { CreateHouseholdForm } from './CreateHouseholdForm'
import { useHousehold } from './household-context'

/** Shown to signed-in users who do not belong to any household yet. */
export function OnboardingPage() {
  const { user, profile, signOut } = useAuth()
  const { households, loading, reload, setActiveId } = useHousehold()
  const { invitations, loading: invLoading, reload: reloadInvitations } = useMyInvitations()
  const navigate = useNavigate()
  const toast = useToast()
  const name = firstName(displayName(profile ?? { full_name: user?.user_metadata?.full_name as string | undefined, email: user?.email }))

  if (!loading && households.length > 0) return <Navigate to="/" replace />

  async function enter(householdId: string) {
    await reload()
    setActiveId(householdId)
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-dvh">
      <header className="flex h-16 items-center justify-between border-b border-line bg-surface/80 px-4 backdrop-blur sm:px-8">
        <Logo />
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<LogOut className="size-4" />}
          onClick={async () => {
            await signOut()
            navigate('/login', { replace: true })
          }}
        >
          Sign out
        </Button>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-16">
        <div className="max-w-2xl">
          <p className="text-overline text-sage-600">Welcome to RumahKu</p>
          <h1 className="text-page-title mt-2 text-ink">Selamat datang, {name}! Let&apos;s set up your home.</h1>
          <p className="mt-2 text-[15px] text-ink-soft">
            Create a household for your family or housemates, or join one you&apos;ve been invited to. You can belong to more than one.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <Card className="p-5 sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-sage-800 text-white">
                <Home className="size-5" />
              </span>
              <div>
                <h2 className="text-section-title">Create a household</h2>
                <p className="text-sm text-ink-soft">You&apos;ll be the owner and can invite others.</p>
              </div>
            </div>
            <CreateHouseholdForm
              onCreated={async (id) => {
                toast.success('Your household is ready')
                await enter(id)
              }}
            />
          </Card>

          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-accent-100 text-accent-700">
                  <Mail className="size-5" />
                </span>
                <div>
                  <h2 className="text-section-title">Join with an invitation</h2>
                  <p className="text-sm text-ink-soft">Invitations sent to {user?.email}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon-sm" onClick={() => reloadInvitations()} aria-label="Refresh invitations">
                <RotateCw className="size-4" />
              </Button>
            </div>
            {invLoading ? (
              <Skeleton className="h-36 w-full rounded-card" />
            ) : invitations.length > 0 ? (
              <InvitationList invitations={invitations} onAccepted={(id) => enter(id)} onChanged={reloadInvitations} />
            ) : (
              <div className="rounded-card border border-dashed border-line-strong bg-surface/60 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-ink">No invitations yet</p>
                <p className="mx-auto mt-1 max-w-xs text-sm text-ink-soft">
                  Ask the household owner to invite <span className="font-medium text-ink">{user?.email}</span> from their Members page. It will appear here.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
