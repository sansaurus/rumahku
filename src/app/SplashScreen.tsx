import { LogoMark } from '@/components/brand/Logo'

export function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4" role="status" aria-label="Loading RumahKu">
      <LogoMark className="size-12 animate-pulse" />
      <span className="sr-only">Loading…</span>
    </div>
  )
}
