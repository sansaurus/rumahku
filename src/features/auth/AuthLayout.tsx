import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, ListChecks, ShoppingBasket, Wallet } from 'lucide-react'
import { Logo, LogoMark } from '@/components/brand/Logo'

const highlights = [
  { icon: ShoppingBasket, title: 'Shared groceries', text: 'One list for everyone, updated live as you shop.' },
  { icon: ListChecks, title: 'Fair chores', text: 'Assign, repeat and track who did what.' },
  { icon: CalendarDays, title: 'Family calendar', text: 'Appointments and plans in one place.' },
  { icon: Wallet, title: 'Bills & expenses', text: 'Split costs in RM and settle up easily.' },
]

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-sage-800 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-sage-700/60" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-[28rem] rounded-full bg-sage-900/50" aria-hidden />
        <div className="relative flex items-center gap-2.5">
          <LogoMark className="size-10 ring-1 ring-white/15 rounded-[11px]" />
          <span className="text-xl font-bold tracking-tight">RumahKu</span>
        </div>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-[2rem] font-semibold leading-tight tracking-tight">
            Run your home <span className="text-accent-400">together.</span>
          </h2>
          <p className="mt-3 text-[15px] text-white/75">
            RumahKu brings families, couples and housemates onto the same page — from the weekly shop to who&apos;s taking out the rubbish.
          </p>
          <ul className="mt-10 grid grid-cols-2 gap-4">
            {highlights.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-xl bg-white/[0.06] p-4 ring-1 ring-white/10">
                <Icon className="size-5 text-accent-400" aria-hidden />
                <p className="mt-3 text-sm font-semibold">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-white/65">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="flex flex-col px-5 py-8 sm:px-10">
        <Link to="/" className="mb-10 self-start lg:hidden" aria-label="RumahKu">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center">
          <h1 className="text-page-title text-ink">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-ink-soft">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-ink-soft">{footer}</div>}
        </div>
        <p className="mt-10 text-center text-meta">© {new Date().getFullYear()} RumahKu</p>
      </main>
    </div>
  )
}
