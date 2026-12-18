import { Link, createFileRoute } from "@tanstack/react-router"
import { ActivityList } from "@/components/activity-list"
import { Page } from "@/components/layout/page"
import { Card, CardContent } from "@/components/ui/card"
import { getActivity } from "@/server/app"

export const Route = createFileRoute("/_app/dashboard/activity")({
  head: () => ({ meta: [{ title: "Activity" }] }),
  loader: () => getActivity(),
  component: Activity,
})

function Activity() {
  const { entries, limitDays } = Route.useLoaderData()
  return (
    <Page
      title="Activity"
      description={
        limitDays ? (
          <>
            The last {limitDays} days.{" "}
            <Link
              to="/dashboard/billing"
              className="text-foreground underline underline-offset-4"
            >
              Upgrade to see everything
            </Link>
          </>
        ) : (
          "The 100 most recent events."
        )
      }
    >
      <Card>
        <CardContent>
          {entries.length > 0 ? (
            <ActivityList entries={entries} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing has happened here lately.
            </p>
          )}
        </CardContent>
      </Card>
    </Page>
  )
}
