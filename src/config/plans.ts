/**
 * The single source of truth for pricing. `pnpm stripe:seed` creates matching
 * Stripe products and prices, and the app finds them again by lookup key, so no
 * price IDs live in code or env vars.
 */
export type PlanId = "free" | "pro" | "business"

export type Plan = {
  id: PlanId
  name: string
  description: string
  /** Whole US dollars. Yearly is the total for the year. */
  price: { monthly: number; yearly: number }
  lookupKeys: { monthly: string; yearly: string } | null
  trialDays: number
  limits: {
    members: number
    /** Days of activity history shown. `null` means all of it. */
    activityDays: number | null
  }
  features: string[]
}

export const plans: Plan[] = [
  {
    id: "free",
    name: "Free",
    description: "For trying things out.",
    price: { monthly: 0, yearly: 0 },
    lookupKeys: null,
    trialDays: 0,
    limits: { members: 2, activityDays: 7 },
    features: ["2 team members", "7-day activity history", "Community support"],
  },
  {
    id: "pro",
    name: "Pro",
    description: "For small teams shipping every week.",
    price: { monthly: 12, yearly: 120 },
    lookupKeys: { monthly: "pro_monthly", yearly: "pro_yearly" },
    trialDays: 14,
    limits: { members: 10, activityDays: null },
    features: ["10 team members", "Full activity history", "Email support"],
  },
  {
    id: "business",
    name: "Business",
    description: "For companies with more than one team.",
    price: { monthly: 29, yearly: 290 },
    lookupKeys: { monthly: "business_monthly", yearly: "business_yearly" },
    trialDays: 14,
    limits: { members: 100, activityDays: null },
    features: ["100 team members", "Full activity history", "Priority support"],
  },
]

export const freePlan = plans[0]

export function getPlan(id: string | null | undefined): Plan {
  return plans.find((plan) => plan.id === id) ?? freePlan
}
