import { Link, createFileRoute } from "@tanstack/react-router"
import { ActivityList } from "@/components/activity-list"
import { Page } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getPlan } from "@/config/plans"
import { getOverview } from "@/server/app"

export const Route = createFileRoute("/_app/dashboard/")({
  head: () => ({ meta: [{ title: "Overview" }] }),
  loader: () => getOverview(),
  component: Overview,
})

function Overview() {
  const { app } = Route.useRouteContext()
  const { memberCount, invitationCount, recent } = Route.useLoaderData()
  const plan = getPlan(app.planId)
  return (
    <Page title={app.organization.name}>
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Members</CardTitle>
            <CardDescription>
              {memberCount} of {plan.limits.members} on the {plan.name} plan
              {invitationCount > 0 && `, ${invitationCount} invited`}
            </CardDescription>
            <CardAction>
              <Button asChild variant="outline">
                <Link to="/dashboard/team">
                  {app.organization.canManage ? "Invite people" : "View team"}
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{plan.name} plan</CardTitle>
            <CardDescription>{plan.description}</CardDescription>
            <CardAction>
              <Button asChild variant="outline">
                <Link to="/dashboard/billing">
                  {plan.id === "free" ? "See plans" : "View billing"}
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
          <CardAction>
            <Button asChild variant="ghost">
              <Link to="/dashboard/activity">View all</Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <ActivityList entries={recent} />
        </CardContent>
      </Card>
    </Page>
  )
}
