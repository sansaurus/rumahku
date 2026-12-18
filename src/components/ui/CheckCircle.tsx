import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Large, touch-friendly round checkbox used for list items. */
export function CheckCircle({
  checked,
  onChange,
  label,
  disabled,
  size = 'md',
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
  size?: 'md' | 'lg'
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'group flex shrink-0 items-center justify-center rounded-full',
        size === 'lg' ? 'size-11' : 'size-10 -m-1',
      )}
    >
      <span
        className={cn(
          'flex items-center justify-center rounded-full border-2 transition-all duration-150',
          size === 'lg' ? 'size-7' : 'size-[22px]',
          checked ? 'border-sage-600 bg-sage-600 text-white' : 'border-line-strong bg-surface text-transparent group-hover:border-sage-400',
        )}
      >
        <Check className={size === 'lg' ? 'size-4' : 'size-3.5'} strokeWidth={3} />
      </span>
    </button>
  )
}
