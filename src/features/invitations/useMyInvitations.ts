import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/auth-context'
import { getErrorMessage } from '@/lib/errors'
import type { MyInvitation } from '@/types/app'
import { fetchMyInvitations } from './api'

/**
 * Invitations addressed to the signed-in user. Invitees cannot subscribe to
 * the invitations table (they are not household members yet), so this
 * refreshes on mount, on window focus and every minute.
 */
export function useMyInvitations() {
  const { user } = useAuth()
  const [invitations, setInvitations] = useState<MyInvitation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!user) return
    try {
      setInvitations(await fetchMyInvitations())
      setError(null)
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load invitations.'))
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void reload()
    const onFocus = () => void reload()
    window.addEventListener('focus', onFocus)
    const timer = window.setInterval(onFocus, 60_000)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.clearInterval(timer)
    }
  }, [reload])

  return { invitations, loading, error, reload }
}
