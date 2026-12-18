import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge, Card } from '@/components/ui'
import { navItem, type ModuleKey } from '@/config/navigation'

/** Honest placeholder for modules scheduled in later phases (no fake data). */
export function ModulePlaceholderPage({ module }: { module: ModuleKey }) {
  const item = navItem(module)
  const Icon = item.icon
  return (
    <>
      <PageHeader title={item.label} subtitle={item.description} eyebrow={<Badge tone="accent">Coming in Phase {item.phase}</Badge>} />
      <Card className="overflow-hidden">
        <div className="grid md:grid-cols-[1fr_1.1fr]">
          <div className="flex flex-col items-center justify-center gap-4 bg-sage-50 px-6 py-12 text-center">
            <span className="flex size-20 items-center justify-center rounded-3xl bg-surface text-sage-700 shadow-card ring-1 ring-sage-100">
              <Icon className="size-9" />
            </span>
            <p className="max-w-xs text-sm text-sage-900/80">This module is being built. Your household data structure is already prepared for it.</p>
          </div>
          <div className="px-6 py-8 sm:px-8">
            <p className="text-overline text-muted">What you&apos;ll be able to do</p>
            <ul className="mt-4 space-y-3">
              {item.highlights?.map((h) => (
                <li key={h} className="flex items-start gap-3 text-[15px] text-ink">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-sage-500" /> {h}
                </li>
              ))}
            </ul>
            <Link to="/" className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-sage-700 hover:text-sage-900">
              <ArrowLeft className="size-4" /> Back to dashboard
            </Link>
          </div>
        </div>
      </Card>
    </>
  )
}
