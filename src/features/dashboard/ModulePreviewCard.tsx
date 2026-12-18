import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Badge, Card, CardHeader, EmptyState } from '@/components/ui'

/** Dashboard section for a module that ships in a later phase. */
export function ModulePreviewCard({ title, icon, phase, emptyTitle, emptyText, to }: { title: string; icon: ReactNode; phase: number; emptyTitle: string; emptyText: string; to: string }) {
  return (
    <Card>
      <CardHeader icon={icon} title={title} action={<Badge>Phase {phase}</Badge>} />
      <EmptyState
        compact
        icon={icon}
        title={emptyTitle}
        description={emptyText}
        action={
          <Link to={to} className="inline-flex items-center gap-1 text-sm font-semibold text-sage-700 hover:text-sage-900">
            Learn more <ArrowRight className="size-3.5" />
          </Link>
        }
      />
    </Card>
  )
}
