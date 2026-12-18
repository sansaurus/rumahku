import { useState, type FormEvent } from 'react'
import { Plus, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'
import type { GroceryItemInput } from './api'
import { guessCategory } from './guessCategory'

/** Parses "2 kg beras" / "beras x3" into a quick item. */
export function parseQuickAdd(text: string): Pick<GroceryItemInput, 'name' | 'quantity' | 'unit'> {
  const t = text.trim().replace(/\s+/g, ' ')
  let m = t.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml|pcs|pack|packs|bottle|bottles|box|boxes|can|cans|tray|dozen|bunch|bag|bags|loaf)?\s+(.+)$/i)
  if (m) {
    return { quantity: Number(m[1].replace(',', '.')), unit: m[2] ? m[2].toLowerCase().replace(/^l$/, 'L') : null, name: m[3] }
  }
  m = t.match(/^(.+?)\s*[x×]\s*(\d+(?:[.,]\d+)?)$/i)
  if (m) return { name: m[1], quantity: Number(m[2].replace(',', '.')), unit: null }
  return { name: t, quantity: 1, unit: null }
}

export function QuickAddBar({ onAdd, onMore }: { onAdd: (input: GroceryItemInput) => Promise<unknown>; onMore: (name: string) => void }) {
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving || !text.trim()) return
    const parsed = parseQuickAdd(text)
    if (!parsed.name || parsed.quantity <= 0) return setError('Enter an item name.')
    setSaving(true)
    setError(null)
    try {
      const name = parsed.name.charAt(0).toUpperCase() + parsed.name.slice(1)
      await onAdd({ ...parsed, name: name.slice(0, 120), category: guessCategory(parsed.name), notes: null })
      setText('')
    } catch (err) {
      setError(getErrorMessage(err, 'Could not add the item.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="border-b border-line p-3 sm:p-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Plus className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-sage-600" aria-hidden />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add an item… e.g. 2 kg beras"
            aria-label="Quick add grocery item"
            maxLength={140}
            className="h-11 w-full rounded-control border border-line-strong bg-canvas pl-10 pr-3 text-[15px] text-ink placeholder:text-muted focus:border-sage-500 focus:bg-surface focus:outline-none focus:ring-3 focus:ring-sage-500/20"
          />
        </div>
        <Button type="submit" size="lg" className="h-11" loading={saving} disabled={!text.trim()}>
          Add
        </Button>
        <Button variant="secondary" size="icon" className="size-11" onClick={() => onMore(text)} aria-label="Add with details" title="Add with details">
          <SlidersHorizontal className="size-[18px]" />
        </Button>
      </div>
      {error && (
        <p className="mt-2 text-xs font-medium text-danger-500" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
