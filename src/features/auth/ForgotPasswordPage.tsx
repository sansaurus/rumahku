import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Mail, MailCheck } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'
import { sendPasswordReset } from './api'
import { AuthLayout } from './AuthLayout'
import { validateEmail } from './validation'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const v = validateEmail(email)
    setError(v)
    if (v) return
    setLoading(true)
    try {
      await sendPasswordReset(email)
      setSent(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll e-mail you a link to choose a new password."
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-sage-700 hover:underline">
          <ArrowLeft className="size-4" /> Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="flex items-start gap-3 rounded-card border border-sage-200 bg-sage-50 p-4" role="status">
          <MailCheck className="mt-0.5 size-5 shrink-0 text-sage-700" />
          <p className="text-sm text-sage-900">
            If an account exists for <span className="font-semibold">{email.trim()}</span>, a reset link is on its way.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Input
            label="E-mail"
            type="email"
            autoComplete="email"
            leftIcon={<Mail />}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
            autoFocus
          />
          <Button type="submit" size="lg" fullWidth loading={loading}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
