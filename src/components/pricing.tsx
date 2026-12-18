import { useState } from "react"
import { CheckIcon } from "@phosphor-icons/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { plans } from "@/config/plans"
import type { Plan } from "@/config/plans"
import { formatUsd } from "@/lib/format"
import { cn } from "@/lib/utils"

export type Interval = "monthly" | "yearly"

export function Pricing({
  currentPlanId,
  currentInterval = "monthly",
  renderAction,
}: {
  currentPlanId?: string
  currentInterval?: Interval
  renderAction: (plan: Plan, interval: Interval) => React.ReactNode
}) {
  const [interval, setInterval] = useState<Interval>(currentInterval)
  return (
    <div className="grid gap-4">
      <div
        role="group"
        aria-label="Billing period"
        className="flex w-fit rounded-md border p-0.5"
      >
        {(["monthly", "yearly"] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={interval === value ? "secondary" : "ghost"}
            aria-pressed={interval === value}
            onClick={() => setInterval(value)}
          >
            {value === "monthly" ? "Monthly" : "Yearly, 2 months free"}
          </Button>
        ))}
      </div>
      <div className="grid overflow-hidden rounded-lg border md:grid-cols-3">
        {plans.map((plan, index) => (
          <section
            key={plan.id}
            aria-label={plan.name}
            className={cn(
              "flex flex-col gap-5 p-5",
              index > 0 && "border-t md:border-t-0 md:border-l",
              plan.id === currentPlanId && "bg-muted/40"
            )}
          >
            <div className="grid gap-1">
              <h3 className="flex h-5 items-center gap-2 text-sm font-medium">
                {plan.name}
                {plan.id === currentPlanId && (
                  <Badge variant="secondary">Current plan</Badge>
                )}
              </h3>
              <p className="text-sm text-muted-foreground">
                {plan.description}
              </p>
            </div>
            <p className="flex items-baseline gap-1.5">
              <span className="text-3xl font-medium tracking-tight tabular-nums">
                {formatUsd(plan.price[interval])}
              </span>
              <span className="text-sm text-muted-foreground">
                {plan.price[interval] === 0
                  ? "forever"
                  : interval === "monthly"
                    ? "per month"
                    : "per year"}
              </span>
            </p>
            <ul className="grid gap-2 text-sm">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-center gap-2">
                  <CheckIcon className="size-3.5 shrink-0 text-muted-foreground" />
                  {feature}
                </li>
              ))}
            </ul>
            <div className="mt-auto">{renderAction(plan, interval)}</div>
          </section>
        ))}
      </div>
    </div>
  )
}
