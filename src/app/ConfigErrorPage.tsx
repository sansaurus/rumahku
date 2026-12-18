import { Logo } from '@/components/brand/Logo'

/** Shown when the Supabase environment variables are missing from the build. */
export function ConfigErrorPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="max-w-lg rounded-card border border-line bg-surface p-8 shadow-card">
        <Logo />
        <h1 className="text-section-title mt-6">Configuration needed</h1>
        <p className="mt-2 text-sm text-ink-soft">
          RumahKu can&apos;t connect to its backend because the Supabase environment variables are not set for this build.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-subtle p-3 text-xs text-ink">
          VITE_SUPABASE_URL=https://your-project.supabase.co{'\n'}VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
        </pre>
        <p className="mt-4 text-sm text-ink-soft">
          Add them to <code className="font-semibold">.env</code> locally, or to Site configuration → Environment variables in Netlify, then rebuild.
        </p>
      </div>
    </div>
  )
}
