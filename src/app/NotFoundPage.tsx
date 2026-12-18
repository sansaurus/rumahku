import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState } from '@/components/ui'

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <EmptyState
        icon={<Compass />}
        titleAs="h1"
        title="Page not found"
        description="The page you're looking for doesn't exist or has moved."
        action={
          <Link to="/" className="inline-flex h-10 items-center rounded-control bg-sage-800 px-4 text-sm font-semibold text-white hover:bg-sage-900">
            Go to dashboard
          </Link>
        }
      />
    </div>
  )
}
