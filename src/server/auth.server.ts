import { drizzleAdapter } from "@better-auth/drizzle-adapter"
import { stripe } from "@better-auth/stripe"
import { betterAuth } from "better-auth/minimal"
import { admin, organization } from "better-auth/plugins"
import { tanstackStartCookies } from "better-auth/tanstack-start"
import Stripe from "stripe"
import { plans } from "@/config/plans"
import { site } from "@/config/site"
import type { Db } from "@/db/client"
import * as schema from "@/db/schema"
import { logActivity } from "./activity.server"
import {
  assertRoomToInvite,
  ensureOrganization,
  getMembership,
  getOrganizationPlan,
  releaseOrganizations,
} from "./organizations.server"
import type { sendEmail as SendEmail } from "./email.server"

type AuthOptions = {
  db: Db
  baseURL: string
  secret: string
  stripeSecretKey?: string
  stripeWebhookSecret?: string
  sendEmail: typeof SendEmail
  /** Only worth sending when mail actually gets delivered. */
  verifyEmailOnSignUp: boolean
  waitUntil: (promise: Promise<unknown>) => void
}

/**
 * Free of `cloudflare:*` imports so `pnpm auth:generate` can load it in Node.
 * Use `getServices().auth` in app code.
 */
export function createAuth({ db, sendEmail, ...options }: AuthOptions) {
  return betterAuth({
    appName: site.name,
    baseURL: options.baseURL,
    secret: options.secret,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: "Reset your password",
          heading: "Reset your password",
          body: "Use the link below to choose a new password. If you didn't ask for this, you can ignore this email.",
          action: { label: "Choose a new password", url },
        }),
    },
    emailVerification: {
      sendOnSignUp: options.verifyEmailOnSignUp,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: "Confirm your email address",
          heading: "Confirm your email address",
          body: `Confirm that ${user.email} belongs to you.`,
          action: { label: "Confirm email", url },
        }),
    },
    user: { deleteUser: { enabled: true } },
    // Worker isolates don't share memory, so limits have to live in Postgres.
    rateLimit: { storage: "database" },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      backgroundTasks: { handler: options.waitUntil },
    },
    databaseHooks: {
      user: {
        delete: { before: async (user) => releaseOrganizations(db, user.id) },
      },
      session: {
        create: {
          before: async (session) => ({
            data: {
              ...session,
              activeOrganizationId: await ensureOrganization(
                db,
                session.userId
              ),
            },
          }),
          after: async (session) => {
            // An admin viewing the app as a user isn't that user signing in.
            if (session.impersonatedBy || !session.activeOrganizationId) return
            await logActivity(db, {
              organizationId: session.activeOrganizationId as string,
              userId: session.userId,
              action: "session.created",
            })
          },
        },
      },
    },
    plugins: [
      admin(),
      organization({
        membershipLimit: async (_user, org) =>
          (await getOrganizationPlan(db, org.id)).limits.members,
        cancelPendingInvitationsOnReInvite: true,
        invitationExpiresIn: 60 * 60 * 24 * 7,
        sendInvitationEmail: async ({
          id,
          email,
          organization: org,
          inviter,
        }) =>
          sendEmail({
            to: email,
            subject: `Join ${org.name} on ${site.name}`,
            heading: `Join ${org.name}`,
            body: `${inviter.user.name} invited you to join ${org.name} on ${site.name}.`,
            action: {
              label: "Accept invitation",
              url: `${options.baseURL}/invite/${id}`,
            },
          }),
        organizationHooks: {
          beforeCreateInvitation: async ({ invitation }) =>
            assertRoomToInvite(db, invitation.organizationId, invitation.email),
          afterCreateOrganization: async ({ organization: org, user }) =>
            logActivity(db, {
              organizationId: org.id,
              userId: user.id,
              action: "organization.created",
            }),
          afterUpdateOrganization: async ({ organization: org, user }) => {
            if (!org) return
            await logActivity(db, {
              organizationId: org.id,
              userId: user.id,
              action: "organization.updated",
            })
          },
          afterCreateInvitation: async ({ invitation, inviter }) =>
            logActivity(db, {
              organizationId: invitation.organizationId,
              userId: inviter.id,
              action: "invitation.created",
              target: invitation.email,
            }),
          afterCancelInvitation: async ({ invitation, cancelledBy }) =>
            logActivity(db, {
              organizationId: invitation.organizationId,
              userId: cancelledBy.id,
              action: "invitation.canceled",
              target: invitation.email,
            }),
          afterAcceptInvitation: async ({ invitation, user }) =>
            logActivity(db, {
              organizationId: invitation.organizationId,
              userId: user.id,
              action: "member.joined",
            }),
          afterRemoveMember: async ({ member, user }) =>
            logActivity(db, {
              organizationId: member.organizationId,
              action: "member.removed",
              target: user.email,
            }),
          afterUpdateMemberRole: async ({ member, user }) =>
            logActivity(db, {
              organizationId: member.organizationId,
              action: "member.role_updated",
              target: user.email,
            }),
        },
      }),
      stripe({
        // Without a key the app still boots, and the UI hides checkout.
        stripeClient: new Stripe(options.stripeSecretKey ?? "sk_unconfigured", {
          httpClient: Stripe.createFetchHttpClient(),
        }),
        stripeWebhookSecret: options.stripeWebhookSecret ?? "",
        organization: { enabled: true },
        subscription: {
          enabled: true,
          plans: plans.flatMap((plan) =>
            plan.lookupKeys
              ? {
                  name: plan.id,
                  lookupKey: plan.lookupKeys.monthly,
                  annualDiscountLookupKey: plan.lookupKeys.yearly,
                  limits: plan.limits,
                  ...(plan.trialDays > 0 && {
                    freeTrial: { days: plan.trialDays },
                  }),
                }
              : []
          ),
          authorizeReference: async ({ user, referenceId, action }) => {
            const membership = await getMembership(db, user.id, referenceId)
            if (!membership) return false
            return action === "list-subscription" || canManage(membership.role)
          },
          onSubscriptionComplete: async ({ subscription, plan }) =>
            logActivity(db, {
              organizationId: subscription.referenceId,
              action: "subscription.created",
              target: plan.name,
            }),
          onSubscriptionCancel: async ({ subscription }) =>
            logActivity(db, {
              organizationId: subscription.referenceId,
              action: "subscription.canceled",
              target: subscription.plan,
            }),
          onSubscriptionDeleted: async ({ subscription }) =>
            logActivity(db, {
              organizationId: subscription.referenceId,
              action: "subscription.ended",
              target: subscription.plan,
            }),
        },
      }),
      // Has to stay last: it copies cookies set by every plugin before it.
      tanstackStartCookies(),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>

/** Better Auth stores several roles as a comma-separated string. */
export function canManage(role: string) {
  return role.split(",").some((r) => r === "owner" || r === "admin")
}
