import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui'
import { useToast } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'
import { updatePassword } from './api'
import { useAuth } from './auth-context'
import { AuthLayout } from './AuthLayout'
import { PasswordInput } from './PasswordInput'
import { validatePassword } from './validation'

export function ResetPasswordPage() {
  const { session, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = { password: validatePassword(password), confirm: confirm === password ? null : 'Passwords do not match.' }
    setErrors(next)
    if (next.password || next.confirm) return
    setSaving(true)
    try {
      await updatePassword(password)
      toast.success('Password updated')
      navigate('/', { replace: true })
    } catch (err) {
      setErrors({ form: getErrorMessage(err) })
      setSaving(false)
    }
  }

  if (!authLoading && !session) {
    return (
      <AuthLayout title="Link expired" subtitle="This password reset link is invalid or has expired.">
        <Link to="/forgot-password" className="font-semibold text-sage-700 hover:underline">
          Request a new link
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="Make it something you don't use elsewhere.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <PasswordInput label="New password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} autoFocus />
        <PasswordInput label="Confirm password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
        {errors.form && (
          <p className="rounded-lg bg-danger-50 px-3 py-2.5 text-sm text-danger-600" role="alert">
            {errors.form}
          </p>
        )}
        <Button type="submit" size="lg" fullWidth loading={saving}>
          Update password
        </Button>
      </form>
    </AuthLayout>
  )
}
