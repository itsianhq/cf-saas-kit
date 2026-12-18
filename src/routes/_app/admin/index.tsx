import { createFileRoute } from "@tanstack/react-router"
import { Page } from "@/components/layout/page"
import { formatUsd } from "@/lib/format"
import { getStats } from "@/server/admin"

export const Route = createFileRoute("/_app/admin/")({
  head: () => ({ meta: [{ title: "Stats" }] }),
  loader: () => getStats(),
  component: Stats,
})

function Stats() {
  const stats = Route.useLoaderData()
  const items = [
    ["Users", stats.users, `${stats.newUsers} in the last 7 days`],
    ["Teams", stats.teams, null],
    ["Subscriptions", stats.subscriptions, "Including trials"],
    [
      "Monthly revenue",
      formatUsd(stats.monthlyRevenue),
      "At list price, without trials",
    ],
  ] as const
  return (
    <Page title="Stats">
      <dl className="grid overflow-hidden rounded-lg border sm:grid-cols-2">
        {items.map(([label, value, note]) => (
          <div
            key={label}
            className="-mt-px -ml-px grid content-start gap-1 border-t border-l p-5"
          >
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-3xl font-medium tracking-tight tabular-nums">
              {value}
            </dd>
            {note && <dd className="text-sm text-muted-foreground">{note}</dd>}
          </div>
        ))}
      </dl>
    </Page>
  )
}
