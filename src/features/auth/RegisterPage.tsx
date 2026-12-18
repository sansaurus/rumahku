import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { MailCheck, Mail, UserRound } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'
import { signUpWithPassword } from './api'
import { AuthLayout } from './AuthLayout'
import { PasswordInput } from './PasswordInput'
import { validateEmail, validatePassword } from './validation'

export function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [loading, setLoading] = useState(false)
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = {
      fullName: fullName.trim() ? (fullName.trim().length > 100 ? 'Keep your name under 100 characters.' : null) : 'Enter your name.',
      email: validateEmail(email),
      password: validatePassword(password),
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setLoading(true)
    try {
      const { session } = await signUpWithPassword({ email, password, fullName })
      if (session) {
        navigate('/', { replace: true })
      } else {
        // E-mail confirmation is enabled on the project.
        setConfirmationSentTo(email.trim())
        setLoading(false)
      }
    } catch (err) {
      setErrors({ form: getErrorMessage(err, 'Could not create your account.') })
      setLoading(false)
    }
  }

  if (confirmationSentTo) {
    return (
      <AuthLayout title="Check your inbox" subtitle="One more step to set up your account.">
        <div className="rounded-card border border-line bg-surface p-6 text-center shadow-card">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-sage-50 text-sage-700">
            <MailCheck className="size-6" />
          </span>
          <p className="mt-4 text-sm text-ink-soft">
            We sent a confirmation link to <span className="font-semibold text-ink">{confirmationSentTo}</span>. Open it on this device to activate your
            account, then sign in.
          </p>
          <Button className="mt-6" variant="secondary" fullWidth onClick={() => navigate('/login')}>
            Back to sign in
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up RumahKu for your household in under a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" state={location.state} className="font-semibold text-sage-700 hover:text-sage-900 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label="Full name"
          autoComplete="name"
          leftIcon={<UserRound />}
          placeholder="Nur Aisyah"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={errors.fullName}
          maxLength={100}
          autoFocus
        />
        <Input
          label="E-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          leftIcon={<Mail />}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          hint="Use the address your household will invite you with."
        />
        <PasswordInput
          label="Password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          hint="At least 8 characters, with letters and numbers."
        />
        {errors.form && (
          <p className="rounded-lg bg-danger-50 px-3 py-2.5 text-sm text-danger-600" role="alert">
            {errors.form}
          </p>
        )}
        <Button type="submit" size="lg" fullWidth loading={loading}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
