import { and, asc, eq, gt, inArray, ne } from "drizzle-orm"
import { APIError } from "better-auth/api"
import type { Db } from "@/db/client"
import {
  invitation,
  member,
  organization,
  subscription,
  user,
} from "@/db/schema"
import { getPlan } from "@/config/plans"
import { logActivity } from "./activity.server"

/** Statuses where the customer should have access to what they pay for. */
const ENTITLED = ["active", "trialing", "past_due"]
/** Statuses where Stripe may still charge the customer. */
const BILLABLE = [...ENTITLED, "unpaid", "paused"]

export async function getMembership(
  db: Db,
  userId: string,
  organizationId: string
) {
  const [row] = await db
    .select({ role: member.role })
    .from(member)
    .where(
      and(eq(member.userId, userId), eq(member.organizationId, organizationId))
    )
    .limit(1)
  return row ?? null
}

async function firstOrganizationId(db: Db, userId: string) {
  const [row] = await db
    .select({ id: member.organizationId })
    .from(member)
    .where(eq(member.userId, userId))
    .orderBy(asc(member.createdAt))
    .limit(1)
  return row?.id
}

/** The user's first team, created on demand so nobody is ever without one. */
export async function ensureOrganization(db: Db, userId: string) {
  const existing = await firstOrganizationId(db, userId)
  if (existing) return existing

  const [owner] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)

  const created = await db.transaction(async (tx) => {
    // Locks the user row, so two sign-ins at once can't create two teams.
    await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .for("update")
    const [joined] = await tx
      .select({ id: member.organizationId })
      .from(member)
      .where(eq(member.userId, userId))
      .limit(1)
    if (joined) return null

    const id = crypto.randomUUID()
    const createdAt = new Date()
    await tx.insert(organization).values({
      id,
      name: owner?.name ? `${owner.name}'s team` : "My team",
      slug: id,
      createdAt,
    })
    await tx.insert(member).values({
      id: crypto.randomUUID(),
      organizationId: id,
      userId,
      role: "owner",
      createdAt,
    })
    return id
  })
  if (!created) return (await firstOrganizationId(db, userId))!

  await logActivity(db, {
    organizationId: created,
    userId,
    action: "organization.created",
  })
  return created
}

export async function getActiveSubscription(db: Db, organizationId: string) {
  const [row] = await db
    .select()
    .from(subscription)
    .where(
      and(
        eq(subscription.referenceId, organizationId),
        inArray(subscription.status, ENTITLED)
      )
    )
    .limit(1)
  return row ?? null
}

export async function getOrganizationPlan(db: Db, organizationId: string) {
  const active = await getActiveSubscription(db, organizationId)
  return getPlan(active?.plan)
}

/** Pending invitations count as members, so people aren't invited to a full team. */
export async function assertRoomToInvite(
  db: Db,
  organizationId: string,
  email: string
) {
  const { name, limits } = await getOrganizationPlan(db, organizationId)
  const [members, pending] = await Promise.all([
    db.$count(member, eq(member.organizationId, organizationId)),
    db.$count(
      invitation,
      and(
        pendingInvitations(organizationId),
        // Sending someone a new invitation replaces their old one.
        ne(invitation.email, email.toLowerCase())
      )
    ),
  ])
  if (members + pending >= limits.members) {
    throw new APIError("FORBIDDEN", {
      message: `The ${name} plan has room for ${limits.members} members, including pending invitations.`,
    })
  }
}

export function pendingInvitations(organizationId: string) {
  return and(
    eq(invitation.organizationId, organizationId),
    eq(invitation.status, "pending"),
    gt(invitation.expiresAt, new Date())
  )
}

/**
 * Runs before a user is deleted, by themselves or by an admin. Deletes the
 * teams only they belong to, and refuses if that would strand other members or
 * leave a subscription billing nobody.
 */
export async function releaseOrganizations(db: Db, userId: string) {
  const owned = await db
    .select({ id: organization.id, name: organization.name })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(and(eq(member.userId, userId), eq(member.role, "owner")))

  const toDelete: string[] = []
  for (const org of owned) {
    const others = and(
      eq(member.organizationId, org.id),
      ne(member.userId, userId)
    )
    if (await db.$count(member, and(others, eq(member.role, "owner")))) continue
    if (await db.$count(member, others)) {
      throw new APIError("BAD_REQUEST", {
        message: `"${org.name}" still has other members. Make one of them an owner, or remove them first.`,
      })
    }
    const [billable] = await db
      .select({ id: subscription.id })
      .from(subscription)
      .where(
        and(
          eq(subscription.referenceId, org.id),
          inArray(subscription.status, BILLABLE)
        )
      )
      .limit(1)
    if (billable) {
      throw new APIError("BAD_REQUEST", {
        message: `"${org.name}" has an active subscription. Cancel it first.`,
      })
    }
    toDelete.push(org.id)
  }
  if (toDelete.length > 0) {
    await db.delete(organization).where(inArray(organization.id, toDelete))
  }
}
