/**
 * Turns Supabase / network errors into messages a non-technical user can act on.
 * Database RPCs raise friendly messages already; those are passed through.
 */
type MaybeError = {
  message?: string
  code?: string
  status?: number
  name?: string
}

const AUTH_MESSAGES: Array<[RegExp, string]> = [
  [/invalid login credentials/i, 'Incorrect e-mail or password.'],
  [/email not confirmed/i, 'Please confirm your e-mail address first. Check your inbox for the confirmation link.'],
  [/user already registered|already been registered/i, 'An account with this e-mail already exists. Try signing in instead.'],
  [/password should be at least/i, 'Password must be at least 8 characters.'],
  [/rate limit|too many requests/i, 'Too many attempts. Please wait a moment and try again.'],
  [/unable to validate email|invalid email/i, 'Please enter a valid e-mail address.'],
  [/signups not allowed/i, 'New sign-ups are currently disabled.'],
  [/jwt expired|refresh token/i, 'Your session has expired. Please sign in again.'],
]

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback
  if (typeof error === 'string') return error
  const e = error as MaybeError
  const message = e.message ?? ''

  if (/failed to fetch|networkerror|load failed|network request failed/i.test(message)) {
    return 'Cannot reach the server. Check your internet connection and try again.'
  }
  for (const [pattern, friendly] of AUTH_MESSAGES) {
    if (pattern.test(message)) return friendly
  }

  switch (e.code) {
    case '42501':
      // Our RPCs raise readable messages with this code; raw RLS errors do not.
      return /row-level security|permission denied/i.test(message)
        ? 'You do not have permission to do that.'
        : message || 'You do not have permission to do that.'
    case '23505':
      return /duplicate key/i.test(message) ? 'That already exists.' : message
    case '23514':
      return 'Some of the values entered are not valid.'
    case 'P0002':
    case '22023':
      return message || fallback
    case 'PGRST116':
      return 'The item could not be found. It may have been removed.'
  }

  return message || fallback
}
