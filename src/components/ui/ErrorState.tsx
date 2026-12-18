import { AlertTriangle, RotateCw } from 'lucide-react'
import { Button } from './Button'

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-danger-500/20 bg-danger-50 px-6 py-8 text-center" role="alert">
      <AlertTriangle className="size-6 text-danger-500" aria-hidden />
      <p className="text-sm font-medium text-danger-600">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} leftIcon={<RotateCw className="size-3.5" />}>
          Try again
        </Button>
      )}
    </div>
  )
}
