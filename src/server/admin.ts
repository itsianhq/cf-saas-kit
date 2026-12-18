import { createServerFn } from "@tanstack/react-start"
import { count, desc, eq, gte, ilike, inArray, or } from "drizzle-orm"
import { z } from "zod"
import { member, organization, subscription, user } from "@/db/schema"
import { getPlan } from "@/config/plans"
import { adminMiddleware } from "./middleware"

const PAGE_SIZE = 20

export const listSchema = z.object({
  q: z.string().trim().max(200).default("").catch(""),
  page: z.number().int().min(1).default(1).catch(1),
})

export const getStats = createServerFn()
  .middleware([adminMiddleware])
  .handler(async ({ context: { db } }) => {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const [[users], [newUsers], [teams], subscriptions] = await Promise.all([
      db.select({ total: count() }).from(user),
      db
        .select({ total: count() })
        .from(user)
        .where(gte(user.createdAt, weekAgo)),
      db.select({ total: count() }).from(organization),
      db
        .select({
          plan: subscription.plan,
          status: subscription.status,
          interval: subscription.billingInterval,
        })
        .from(subscription)
        .where(inArray(subscription.status, ["active", "trialing"])),
    ])
    // Trials don't pay yet. A yearly plan counts as a twelfth each month.
    const monthlyRevenue = subscriptions
      .filter((row) => row.status === "active")
      .reduce((sum, row) => {
        const { price } = getPlan(row.plan)
        return (
          sum + (row.interval === "year" ? price.yearly / 12 : price.monthly)
        )
      }, 0)
    return {
      users: users.total,
      newUsers: newUsers.total,
      teams: teams.total,
      subscriptions: subscriptions.length,
      monthlyRevenue,
    }
  })

export const listUsers = createServerFn()
  .middleware([adminMiddleware])
  .validator(listSchema)
  .handler(async ({ context: { db }, data: { q, page } }) => {
    const where = q
      ? or(ilike(user.email, like(q)), ilike(user.name, like(q)))
      : undefined
    const [rows, [{ total }]] = await Promise.all([
      db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          banned: user.banned,
          createdAt: user.createdAt,
        })
        .from(user)
        .where(where)
        .orderBy(desc(user.createdAt), user.id)
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE),
      db.select({ total: count() }).from(user).where(where),
    ])
    return { rows, total, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) }
  })

export const listOrganizations = createServerFn()
  .middleware([adminMiddleware])
  .validator(listSchema)
  .handler(async ({ context: { db }, data: { q, page } }) => {
    const where = q ? ilike(organization.name, like(q)) : undefined
    const [organizations, [{ total }]] = await Promise.all([
      db
        .select({
          id: organization.id,
          name: organization.name,
          createdAt: organization.createdAt,
          memberCount: count(member.id),
        })
        .from(organization)
        .leftJoin(member, eq(member.organizationId, organization.id))
        .where(where)
        .groupBy(organization.id)
        .orderBy(desc(organization.createdAt), organization.id)
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE),
      db.select({ total: count() }).from(organization).where(where),
    ])
    const ids = organizations.map((org) => org.id)
    const subscriptions = ids.length
      ? await db
          .select({
            organizationId: subscription.referenceId,
            plan: subscription.plan,
            status: subscription.status,
          })
          .from(subscription)
          .where(inArray(subscription.referenceId, ids))
      : []
    const rows = organizations.map((org) => {
      const current = subscriptions.find(
        (row) =>
          row.organizationId === org.id &&
          ["active", "trialing", "past_due"].includes(row.status)
      )
      return {
        ...org,
        planId: getPlan(current?.plan).id,
        status: current?.status ?? null,
      }
    })
    return { rows, total, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) }
  })

/** Treats `%` and `_` in a search as plain characters. */
function like(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`
}
