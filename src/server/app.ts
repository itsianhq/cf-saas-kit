import { createServerFn } from "@tanstack/react-start"
import { and, count, desc, eq, gt, gte } from "drizzle-orm"
import { activityLog, invitation, member, user } from "@/db/schema"
import { getPlan } from "@/config/plans"
import { getEnv } from "@/env.server"
import { canManage } from "./auth.server"
import { isEmailConfigured } from "./email.server"
import { organizationMiddleware } from "./middleware"
import {
  getActiveSubscription,
  getOrganizationPlan,
} from "./organizations.server"
import { getServices } from "./services.server"

/** For public pages: who is signed in, if anyone. */
export const getViewer = createServerFn().handler(async () => {
  const current = await getServices().getSession()
  if (!current) return null
  return { name: current.user.name, email: current.user.email }
})

/** Everything the dashboard shell needs. */
export const getAppContext = createServerFn()
  .middleware([organizationMiddleware])
  .handler(async ({ context }) => {
    const { db, user: viewer, session, organizations, organization } = context
    const plan = await getOrganizationPlan(db, organization.id)
    return {
      user: {
        id: viewer.id,
        name: viewer.name,
        email: viewer.email,
        image: viewer.image ?? null,
        isAdmin: viewer.role?.split(",").includes("admin") ?? false,
      },
      isImpersonating: Boolean(session.impersonatedBy),
      organizations,
      organization: {
        ...organization,
        canManage: canManage(organization.role),
        isOwner: organization.role.split(",").includes("owner"),
      },
      planId: plan.id,
    }
  })

export const getOverview = createServerFn()
  .middleware([organizationMiddleware])
  .handler(async ({ context: { db, organization } }) => {
    const [[members], [invitations], recent] = await Promise.all([
      db
        .select({ total: count() })
        .from(member)
        .where(eq(member.organizationId, organization.id)),
      db
        .select({ total: count() })
        .from(invitation)
        .where(pendingInvitations(organization.id)),
      db
        .select(activityColumns)
        .from(activityLog)
        .leftJoin(user, eq(user.id, activityLog.userId))
        .where(eq(activityLog.organizationId, organization.id))
        .orderBy(desc(activityLog.createdAt))
        .limit(5),
    ])
    return {
      memberCount: members.total,
      invitationCount: invitations.total,
      recent,
    }
  })

export const getTeam = createServerFn()
  .middleware([organizationMiddleware])
  .handler(async ({ context: { db, organization } }) => {
    // Anyone holding an invitation ID can accept it, so members don't see them.
    const showInvitations = canManage(organization.role)
    const [members, invitations] = await Promise.all([
      db
        .select({
          id: member.id,
          role: member.role,
          userId: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
        })
        .from(member)
        .innerJoin(user, eq(user.id, member.userId))
        .where(eq(member.organizationId, organization.id))
        .orderBy(member.createdAt),
      showInvitations
        ? db
            .select({
              id: invitation.id,
              email: invitation.email,
              role: invitation.role,
              expiresAt: invitation.expiresAt,
            })
            .from(invitation)
            .where(pendingInvitations(organization.id))
            .orderBy(desc(invitation.createdAt))
        : [],
    ])
    return { members, invitations, emailEnabled: isEmailConfigured() }
  })

export const getBilling = createServerFn()
  .middleware([organizationMiddleware])
  .handler(async ({ context: { db, organization } }) => {
    const active = await getActiveSubscription(db, organization.id)
    return {
      configured: Boolean(getEnv().STRIPE_SECRET_KEY),
      planId: getPlan(active?.plan).id,
      subscription: active && {
        stripeSubscriptionId: active.stripeSubscriptionId,
        status: active.status,
        interval: active.billingInterval,
        periodEnd: active.periodEnd,
        trialEnd: active.trialEnd,
        cancelAt: active.cancelAtPeriodEnd ? active.periodEnd : active.cancelAt,
      },
    }
  })

export const getActivity = createServerFn()
  .middleware([organizationMiddleware])
  .handler(async ({ context: { db, organization } }) => {
    const { limits } = await getOrganizationPlan(db, organization.id)
    const since = limits.activityDays
      ? new Date(Date.now() - limits.activityDays * 24 * 60 * 60 * 1000)
      : undefined
    const entries = await db
      .select(activityColumns)
      .from(activityLog)
      .leftJoin(user, eq(user.id, activityLog.userId))
      .where(
        and(
          eq(activityLog.organizationId, organization.id),
          since && gte(activityLog.createdAt, since)
        )
      )
      .orderBy(desc(activityLog.createdAt))
      .limit(100)
    return { entries, limitDays: limits.activityDays }
  })

const activityColumns = {
  id: activityLog.id,
  action: activityLog.action,
  target: activityLog.target,
  createdAt: activityLog.createdAt,
  actor: user.name,
}

function pendingInvitations(organizationId: string) {
  return and(
    eq(invitation.organizationId, organizationId),
    eq(invitation.status, "pending"),
    gt(invitation.expiresAt, new Date())
  )
}
