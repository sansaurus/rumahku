export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Enter your e-mail address.'
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid e-mail address.'
  return null
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Enter a password.'
  if (password.length < 8) return 'Use at least 8 characters.'
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Use a mix of letters and numbers.'
  return null
}
