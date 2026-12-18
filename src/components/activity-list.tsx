import { describeActivity } from "@/config/activity"
import { formatDateTime } from "@/lib/format"

type Entry = {
  id: string
  action: string
  actor: string | null
  target: string | null
  createdAt: Date
}

export function ActivityList({ entries }: { entries: Entry[] }) {
  return (
    <ul className="divide-y text-sm">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0"
        >
          <span>
            {describeActivity(entry.action, entry.actor, entry.target)}
          </span>
          <time
            dateTime={entry.createdAt.toISOString()}
            className="text-muted-foreground tabular-nums"
          >
            {formatDateTime(entry.createdAt)}
          </time>
        </li>
      ))}
    </ul>
  )
}
