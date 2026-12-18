import { cn } from '@/lib/cn'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={cn('size-9', className)} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#365B46" />
      <path d="M17 30.5 32 18l15 12.5V45a3 3 0 0 1-3 3H20a3 3 0 0 1-3-3V30.5Z" stroke="#F8F8F4" strokeWidth="4" strokeLinejoin="round" />
      <path d="M32 47.5c0-6 2.6-10.4 8-12.5-.4 5.8-3.3 9.9-8 12.5Z" fill="#E9A66A" />
      <path d="M32 47.5c0-4.6-2-8-6.2-9.6.3 4.4 2.6 7.6 6.2 9.6Z" fill="#A6BDAB" />
    </svg>
  )
}

export function Logo({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      {!collapsed && (
        <span className="text-[19px] font-bold tracking-tight text-ink">
          Rumah<span className="text-sage-600">Ku</span>
        </span>
      )}
    </span>
  )
}
