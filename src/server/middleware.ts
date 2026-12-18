import { redirect } from "@tanstack/react-router"
import { createMiddleware } from "@tanstack/react-start"
import { setResponseStatus } from "@tanstack/react-start/server"
import { asc, eq } from "drizzle-orm"
import { member, organization } from "@/db/schema"
import { ensureOrganization } from "./organizations.server"
import { getServices } from "./services.server"

/** Requires a signed-in user. Adds `user`, `session`, `db` and `auth`. */
export const authMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const { db, auth, getSession } = getServices()
    const current = await getSession()
    if (!current) throw redirect({ to: "/sign-in" })
    return next({
      context: { db, auth, user: current.user, session: current.session },
    })
  }
)

/**
 * Adds the team the user is working in. The session remembers which one, but
 * membership is checked every time because it can be revoked at any moment.
 */
export const organizationMiddleware = createMiddleware({ type: "function" })
  .middleware([authMiddleware])
  .server(async ({ next, context: { db, user, session } }) => {
    const load = () =>
      db
        .select({
          id: organization.id,
          name: organization.name,
          role: member.role,
        })
        .from(member)
        .innerJoin(organization, eq(organization.id, member.organizationId))
        .where(eq(member.userId, user.id))
        .orderBy(asc(member.createdAt))

    let organizations = await load()
    if (organizations.length === 0) {
      await ensureOrganization(db, user.id)
      organizations = await load()
    }
    const active =
      organizations.find((org) => org.id === session.activeOrganizationId) ??
      organizations[0]
    if (!active) throw new Error("User has no team")
    return next({ context: { organizations, organization: active } })
  })

/** Requires the `admin` role from Better Auth's admin plugin. */
export const adminMiddleware = createMiddleware({ type: "function" })
  .middleware([authMiddleware])
  .server(async ({ next, context }) => {
    if (!context.user.role?.split(",").includes("admin")) {
      setResponseStatus(403)
      throw new Error("Admins only")
    }
    return next()
  })
