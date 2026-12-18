import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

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

  // Follows the URL when someone uses the back button.
  useEffect(() => setQuery(search.q), [search.q])

  useEffect(() => {
    if (query.trim() === search.q) return
    const timer = setTimeout(() => onChange({ q: query.trim(), page: 1 }), 300)
    return () => clearTimeout(timer)
  }, [query, search.q, onChange])

  return (
    <div className="grid gap-4">
      <Input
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
