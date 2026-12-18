import { eq } from "drizzle-orm"
import Stripe from "stripe"
import { beforeEach, describe, expect, it } from "vitest"
import { organization, subscription } from "@/db/schema"
import { getOrganizationPlan } from "@/server/organizations.server"
import { WEBHOOK_SECRET, accept, call, db, invite, signUp } from "./helpers"
import type { Account } from "./helpers"

const stripe = new Stripe("sk_test_unused")

async function sendEvent(
  type: string,
  object: object,
  secret = WEBHOOK_SECRET
) {
  const payload = JSON.stringify({
    id: `evt_${crypto.randomUUID()}`,
    object: "event",
    type,
    data: { object },
  })
  const signature = await stripe.webhooks.generateTestHeaderStringAsync({
    payload,
    secret,
  })
  return call("/stripe/webhook", {
    body: payload,
    headers: { "stripe-signature": signature },
  })
}

describe("stripe webhook", () => {
  let owner: Account
  let customer: string
  let stripeId: string

  beforeEach(async () => {
    owner = await signUp()
    customer = `cus_${crypto.randomUUID()}`
    stripeId = `sub_${crypto.randomUUID()}`
    await db
      .update(organization)
      .set({ stripeCustomerId: customer })
      .where(eq(organization.id, owner.organizationId))
    await db.insert(subscription).values({
      id: crypto.randomUUID(),
      plan: "pro",
      referenceId: owner.organizationId,
      stripeCustomerId: customer,
      stripeSubscriptionId: stripeId,
      status: "incomplete",
    })
  })

  const stripeSubscription = (status: string, lookupKey: string) => {
    const now = Math.floor(Date.now() / 1000)
    return {
      id: stripeId,
      object: "subscription",
      customer,
      status,
      cancel_at_period_end: false,
      metadata: {},
      items: {
        data: [
          {
            id: "si_1",
            quantity: 1,
            current_period_start: now,
            current_period_end: now + 2_592_000,
            price: {
              id: "price_1",
              lookup_key: lookupKey,
              recurring: { interval: "month", usage_type: "licensed" },
            },
          },
        ],
      },
    }
  }
  const plan = async () =>
    (await getOrganizationPlan(db, owner.organizationId)).id

  it("gives access when a subscription becomes active, and takes it back", async () => {
    expect(await plan()).toBe("free")

    const active = stripeSubscription("active", "business_monthly")
    expect(
      (await sendEvent("customer.subscription.updated", active)).status
    ).toBe(200)
    expect(await plan()).toBe("business")

    const ended = stripeSubscription("canceled", "business_monthly")
    await sendEvent("customer.subscription.deleted", ended)
    expect(await plan()).toBe("free")
  })

  it("raises the member limit along with the plan", async () => {
    await sendEvent(
      "customer.subscription.updated",
      stripeSubscription("active", "pro_monthly")
    )
    const joined = []
    for (let i = 0; i < 3; i++) {
      const account = await signUp()
      const { data } = await invite(owner, account.email)
      joined.push((await accept(account, data.id)).status)
    }
    expect(joined).toEqual([200, 200, 200])
  })

  it("ignores events that Stripe didn't sign", async () => {
    const forged = await sendEvent(
      "customer.subscription.updated",
      stripeSubscription("active", "business_monthly"),
      "whsec_wrong"
    )
    expect(forged.status).toBe(400)
    expect(await plan()).toBe("free")
  })
})

describe("who can change billing", () => {
  const openPortal = (cookie: string, referenceId: string) =>
    call("/subscription/billing-portal", {
      cookie,
      body: { customerType: "organization", referenceId, returnUrl: "/" },
    })

  it("excludes members and people from other teams", async () => {
    const [owner, joined, stranger] = [
      await signUp(),
      await signUp(),
      await signUp(),
    ]
    await accept(joined, (await invite(owner, joined.email)).data.id)
    const results = [
      await openPortal(joined.cookie, owner.organizationId),
      await openPortal(stranger.cookie, owner.organizationId),
    ]
    expect(results.map(({ status }) => status)).toEqual([401, 401])
  })
})
