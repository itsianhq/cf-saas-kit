/**
 * Creates the Stripe products and prices described in src/config/plans.ts.
 * Safe to run again: it reuses what exists, and when an amount has changed it
 * makes a new price and moves the lookup key to it.
 */
import { config } from "dotenv"
import Stripe from "stripe"
import { plans } from "../src/config/plans"
import { site } from "../src/config/site"

const envFile = process.env.ENV_FILE
config({
  path: envFile ?? ".dev.vars",
  override: Boolean(envFile),
  quiet: true,
})

const key = process.env.STRIPE_SECRET_KEY
if (!key) {
  console.error("STRIPE_SECRET_KEY is missing from .dev.vars")
  process.exit(1)
}
if (key.includes("_live_") && !process.argv.includes("--live")) {
  console.error("That's a live key. Add --live if you mean it.")
  process.exit(1)
}

const stripe = new Stripe(key)
const productIds: { product: string; prices: string[] }[] = []

for (const plan of plans) {
  if (!plan.lookupKeys) continue
  const id = `saas_${plan.id}`
  const details = {
    name: `${site.name} ${plan.name}`,
    description: plan.description,
  }
  try {
    await stripe.products.update(id, details)
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripeInvalidRequestError)) throw error
    if (error.code !== "resource_missing") throw error
    await stripe.products.create({ id, ...details })
  }

  const prices: string[] = []
  for (const interval of ["monthly", "yearly"] as const) {
    const lookupKey = plan.lookupKeys[interval]
    const amount = plan.price[interval] * 100
    const { data } = await stripe.prices.list({
      lookup_keys: [lookupKey],
      active: true,
    })
    const existing = data.find(
      (price) => price.unit_amount === amount && price.product === id
    )
    const price =
      existing ??
      (await stripe.prices.create({
        product: id,
        currency: "usd",
        unit_amount: amount,
        recurring: { interval: interval === "monthly" ? "month" : "year" },
        lookup_key: lookupKey,
        transfer_lookup_key: true,
      }))
    prices.push(price.id)
    console.log(`${existing ? "kept   " : "created"} ${lookupKey} ${price.id}`)
  }
  productIds.push({ product: id, prices })
}

// The customer portal needs a configuration before it can open.
const portal: Stripe.BillingPortal.ConfigurationCreateParams = {
  business_profile: { headline: site.name },
  features: {
    customer_update: { enabled: true, allowed_updates: ["email", "address"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end" },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      proration_behavior: "create_prorations",
      products: productIds,
    },
  },
}
const { data: configurations } = await stripe.billingPortal.configurations.list(
  {
    is_default: true,
    limit: 1,
  }
)
const defaultPortal = configurations[0]
if (defaultPortal) {
  await stripe.billingPortal.configurations.update(defaultPortal.id, portal)
  console.log("updated the customer portal")
} else {
  const created = await stripe.billingPortal.configurations.create(portal)
  console.log(`created the customer portal (default: ${created.is_default})`)
}
