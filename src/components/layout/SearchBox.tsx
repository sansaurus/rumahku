import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'

/**
 * Global search. In Phase 1 the searchable content is the grocery list;
 * later phases extend this to chores, events, inventory and bills.
 */
export function SearchBox() {
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const term = q.trim()
    navigate(term ? `/groceries?q=${encodeURIComponent(term)}` : '/groceries')
    inputRef.current?.blur()
  }

  return (
    <form role="search" onSubmit={onSubmit} className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        ref={inputRef}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search groceries…"
        aria-label="Search"
        className="h-10 w-full rounded-control border border-line bg-surface pl-9 pr-14 text-sm text-ink shadow-card placeholder:text-muted focus:border-sage-500 focus:outline-none focus:ring-3 focus:ring-sage-500/20"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-line bg-subtle px-1.5 py-0.5 font-sans text-[11px] font-semibold text-muted">
        {isMac ? '⌘K' : 'Ctrl K'}
      </kbd>
    </form>
  )
}
