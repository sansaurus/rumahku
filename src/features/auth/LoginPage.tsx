import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'
import { signInWithPassword } from './api'
import { AuthLayout } from './AuthLayout'
import { PasswordInput } from './PasswordInput'
import { validateEmail } from './validation'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null; form?: string | null }>({})
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = { email: validateEmail(email), password: password ? null : 'Enter your password.' }
    setErrors(next)
    if (next.email || next.password) return
    setLoading(true)
    try {
      await signInWithPassword(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setErrors({ form: getErrorMessage(err, 'Could not sign in.') })
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to see what's happening at home."
      footer={
        <>
          New to RumahKu?{' '}
          <Link to="/register" state={location.state} className="font-semibold text-sage-700 hover:text-sage-900 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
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
          autoFocus
        />
        <PasswordInput
          label="Password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          labelAction={
            <Link to="/forgot-password" className="text-xs font-semibold text-sage-700 hover:underline">
              Forgot password?
            </Link>
          }
        />
        {errors.form && (
          <p className="rounded-lg bg-danger-50 px-3 py-2.5 text-sm text-danger-600" role="alert">
            {errors.form}
          </p>
        )}
        <Button type="submit" size="lg" fullWidth loading={loading}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}
