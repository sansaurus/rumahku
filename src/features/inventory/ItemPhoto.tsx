import { cn } from '@/lib/cn'
import { useSignedUrl } from '@/lib/files'
import type { InventoryItem } from '@/types/app'
import type { InventoryCategory } from './api'
import { inventoryCategories } from './meta'

/** Item photo from private storage, or its category icon. */
export function ItemPhoto({ item, className, iconClassName }: { item: InventoryItem; className?: string; iconClassName?: string }) {
  const url = useSignedUrl(item.photo_path)
  const Icon = inventoryCategories[item.category as InventoryCategory]?.icon ?? inventoryCategories.other.icon
  return (
    <div className={cn('flex items-center justify-center overflow-hidden bg-sage-50 text-sage-600', className)}>
      {url ? <img src={url} alt={item.name} className="size-full object-cover" loading="lazy" /> : <Icon className={cn('size-8', iconClassName)} aria-hidden />}
    </div>
  )
}
