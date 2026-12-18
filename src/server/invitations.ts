import { createServerFn } from "@tanstack/react-start"
import { and, eq, gt } from "drizzle-orm"
import { z } from "zod"
import { invitation, organization, user } from "@/db/schema"
import { getServices } from "./services.server"

/**
 * Public on purpose: the ID is random and only reaches the invited person, so
 * holding it is what lets someone see who invited them before they sign up.
 */
export const getInvitation = createServerFn()
  .validator(z.string().max(100))
  .handler(async ({ data: id }) => {
    const { db, getSession } = getServices()
    const [current, [found]] = await Promise.all([
      getSession(),
      db
        .select({
          email: invitation.email,
          organizationName: organization.name,
          inviterName: user.name,
        })
        .from(invitation)
        .innerJoin(organization, eq(organization.id, invitation.organizationId))
        .innerJoin(user, eq(user.id, invitation.inviterId))
        .where(
          and(
            eq(invitation.id, id),
            eq(invitation.status, "pending"),
            gt(invitation.expiresAt, new Date())
          )
        )
        .limit(1),
    ])
    return {
      invitation: found ?? null,
      viewerEmail: current?.user.email ?? null,
    }
  })
