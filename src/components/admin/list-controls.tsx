import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useEarlyInput } from "@/hooks/use-early-input"

export type ListSearch = { q: string; page: number }

/** A search box and pager that keep their state in the URL. */
export function ListControls({
  search,
  pageCount,
  label,
  onChange,
  children,
}: {
  search: ListSearch
  pageCount: number
  label: string
  onChange: (search: ListSearch) => void
  children: React.ReactNode
}) {
  const [query, setQuery] = useState(search.q)
  const { page } = search
  const input = useEarlyInput(setQuery)

  // Follows the URL when something else changed it, like the back button. Our
  // own changes are skipped, or they'd undo what was typed while loading.
  const lastQuery = useRef(search.q)
  useEffect(() => {
    if (search.q !== lastQuery.current) setQuery(search.q)
    lastQuery.current = search.q
  }, [search.q])

  useEffect(() => {
    const next = query.trim()
    if (next === lastQuery.current) return
    const timer = setTimeout(() => {
      lastQuery.current = next
      onChange({ q: next, page: 1 })
    }, 300)
    return () => clearTimeout(timer)
  }, [query, onChange])

  return (
    <div className="grid gap-4">
      <Input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={label}
        className="max-w-xs"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {children}
      {pageCount > 1 && (
        <nav
          aria-label="Pages"
          className="flex items-center justify-end gap-2 text-sm text-muted-foreground"
        >
          Page {page} of {pageCount}
          <Button
            variant="outline"
            disabled={page <= 1}
            onClick={() => onChange({ ...search, page: page - 1 })}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={page >= pageCount}
            onClick={() => onChange({ ...search, page: page + 1 })}
          >
            Next
          </Button>
        </nav>
      )}
    </div>
  )
}
