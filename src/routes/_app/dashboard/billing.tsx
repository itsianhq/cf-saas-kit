import { useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { toast } from "sonner"
import { Page } from "@/components/layout/page"
import { Pricing } from "@/components/pricing"
import type { Interval } from "@/components/pricing"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { getPlan } from "@/config/plans"
import type { Plan } from "@/config/plans"
import { authClient, errorMessage } from "@/lib/auth-client"
import { formatDate } from "@/lib/format"
import { getBilling } from "@/server/app"

export const Route = createFileRoute("/_app/dashboard/billing")({
  head: () => ({ meta: [{ title: "Billing" }] }),
  loader: () => getBilling(),
  component: Billing,
})

type Subscription = NonNullable<
  Awaited<ReturnType<typeof getBilling>>["subscription"]
>

function statusText(subscription: Subscription) {
  const { status, cancelAt, trialEnd, periodEnd } = subscription
  if (cancelAt) return `Ends ${formatDate(cancelAt)} and won't renew.`
  if (status === "past_due")
    return "Your last payment failed. Update your card to keep the plan."
  if (status === "trialing" && trialEnd) {
    return `Free trial until ${formatDate(trialEnd)}.`
  }
  return periodEnd ? `Renews ${formatDate(periodEnd)}.` : "Active."
}

function Billing() {
  const { app } = Route.useRouteContext()
  const { configured, planId, subscription } = Route.useLoaderData()
  const [pending, setPending] = useState<string>()
  const { canManage, id: referenceId } = app.organization
  const billingUrl = () => new URL("/dashboard/billing", location.href).href

  /** Both actions end on a Stripe page, so `pending` only clears on failure. */
  async function openPortal() {
    setPending("portal")
    const { error } = await authClient.subscription.billingPortal({
      customerType: "organization",
      referenceId,
      returnUrl: billingUrl(),
    })
    if (error) {
      setPending(undefined)
      toast.error(errorMessage(error))
    }
  }

  async function choose(plan: Plan, interval: Interval) {
    setPending(plan.id)
    const { error } = await authClient.subscription.upgrade({
      plan: plan.id,
      annual: interval === "yearly",
      customerType: "organization",
      referenceId,
      subscriptionId: subscription?.stripeSubscriptionId ?? undefined,
      successUrl: billingUrl(),
      cancelUrl: billingUrl(),
      returnUrl: billingUrl(),
    })
    if (error) {
      setPending(undefined)
      toast.error(errorMessage(error))
    }
  }

  const currentInterval: Interval =
    subscription?.interval === "year" ? "yearly" : "monthly"

  return (
    <Page title="Billing" description={`For ${app.organization.name}`}>
      {!configured && (
        <Alert>
          <AlertTitle>Stripe isn't connected</AlertTitle>
          <AlertDescription>
            Set STRIPE_SECRET_KEY and run pnpm stripe:seed to turn on checkout.
          </AlertDescription>
        </Alert>
      )}
      {subscription && (
        <Card>
          <CardHeader>
            <CardTitle>{getPlan(planId).name} plan</CardTitle>
            <CardDescription>{statusText(subscription)}</CardDescription>
            {canManage && (
              <CardAction>
                <Button
                  variant="outline"
                  disabled={!configured || Boolean(pending)}
                  onClick={() => void openPortal()}
                >
                  {pending === "portal" && <Spinner />}
                  Manage billing
                </Button>
              </CardAction>
            )}
          </CardHeader>
        </Card>
      )}
      <Pricing
        currentPlanId={planId}
        currentInterval={currentInterval}
        renderAction={(plan, interval) => {
          const isCurrent =
            plan.id === planId &&
            (plan.id === "free" || interval === currentInterval)
          if (isCurrent || !canManage) return null
          if (plan.id === "free") {
            return (
              <p className="text-sm text-muted-foreground">
                To go back to Free, cancel from Manage billing.
              </p>
            )
          }
          return (
            <Button
              size="lg"
              className="w-full"
              variant={plan.id === "pro" ? "default" : "outline"}
              disabled={!configured || Boolean(pending)}
              onClick={() => void choose(plan, interval)}
            >
              {pending === plan.id && <Spinner />}
              {subscription ? `Switch to ${plan.name}` : `Choose ${plan.name}`}
            </Button>
          )
        }}
      />
      {!canManage && (
        <p className="text-sm text-muted-foreground">
          Only owners and admins can change the plan.
        </p>
      )}
    </Page>
  )
}
