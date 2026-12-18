import { eq } from "drizzle-orm"
import { describe, expect, it } from "vitest"
import { member, organization, subscription, user } from "@/db/schema"
import { ensureOrganization } from "@/server/organizations.server"
import { accept, call, db, invite, signUp } from "./helpers"

describe("teams", () => {
  it("creates one team when the first requests arrive together", async () => {
    const id = crypto.randomUUID()
    await db
      .insert(user)
      .values({ id, name: "Ann", email: `${id}@example.com` })
    const ids = await Promise.all(
      Array.from({ length: 5 }, () => ensureOrganization(db, id))
    )
    expect(new Set(ids).size).toBe(1)
    expect(await db.$count(member, eq(member.userId, id))).toBe(1)
  })

  it("doesn't put someone back in a team they left", async () => {
    const [owner, next] = [await signUp(), await signUp()]
    await db.insert(member).values({
      id: crypto.randomUUID(),
      organizationId: owner.organizationId,
      userId: next.userId,
      role: "owner",
      createdAt: new Date(),
    })
    const left = await call("/organization/leave", {
      cookie: owner.cookie,
      body: { organizationId: owner.organizationId },
    })
    expect(left.status).toBe(200)
    expect(await ensureOrganization(db, owner.userId)).not.toBe(
      owner.organizationId
    )
  })

  it("doesn't invite more people than the plan has room for", async () => {
    const [owner, second] = [await signUp(), await signUp()]
    expect((await invite(owner, second.email)).status).toBe(200)
    expect((await invite(owner, second.email)).status).toBe(200) // Sent again
    expect((await invite(owner, "third@example.com")).status).toBe(403)
  })

  it("holds the limit when the plan shrank after inviting", async () => {
    const owner = await signUp()
    const [pro] = await db
      .insert(subscription)
      .values({
        id: crypto.randomUUID(),
        plan: "pro",
        referenceId: owner.organizationId,
        status: "active",
      })
      .returning()
    const [second, third] = [await signUp(), await signUp()]
    const a = await invite(owner, second.email)
    const b = await invite(owner, third.email)
    await db.delete(subscription).where(eq(subscription.id, pro!.id))
    expect((await accept(second, a.data.id)).status).toBe(200)
    expect((await accept(third, b.data.id)).status).toBe(403)
  })

  it("only lets the invited person accept", async () => {
    const [owner, invited, stranger] = [
      await signUp(),
      await signUp(),
      await signUp(),
    ]
    const { data } = await invite(owner, invited.email)
    expect((await accept(stranger, data.id)).status).toBe(403)
  })

  it("doesn't let members invite people", async () => {
    const [owner, joined] = [await signUp(), await signUp()]
    await accept(joined, (await invite(owner, joined.email)).data.id)
    const attempt = await call("/organization/invite-member", {
      cookie: joined.cookie,
      body: {
        email: "someone@example.com",
        role: "admin",
        organizationId: owner.organizationId,
      },
    })
    expect(attempt.status).toBe(403)
  })
})

describe("deleting an account", () => {
  const remove = (cookie: string) =>
    call("/delete-user", { cookie, body: { password: "password123" } })

  it("takes the user's own team with it", async () => {
    const account = await signUp()
    expect((await remove(account.cookie)).status).toBe(200)
    expect(
      await db.$count(organization, eq(organization.id, account.organizationId))
    ).toBe(0)
  })

  it("is refused while other people depend on the team", async () => {
    const [owner, joined] = [await signUp(), await signUp()]
    await accept(joined, (await invite(owner, joined.email)).data.id)
    const result = await remove(owner.cookie)
    expect(result.status).toBe(400)
    expect(result.data.message).toContain("other members")
    expect(await db.$count(user, eq(user.id, owner.userId))).toBe(1)
  })

  it("is refused while a subscription could still charge", async () => {
    const account = await signUp()
    await db.insert(subscription).values({
      id: crypto.randomUUID(),
      plan: "pro",
      referenceId: account.organizationId,
      status: "past_due",
    })
    const result = await remove(account.cookie)
    expect(result.status).toBe(400)
    expect(result.data.message).toContain("active subscription")
    expect(await db.$count(user, eq(user.id, account.userId))).toBe(1)
  })
})

describe("admin endpoints", () => {
  it("are closed to normal users", async () => {
    const { cookie, userId } = await signUp()
    const list = await call("/admin/list-users", { cookie })
    const promote = await call("/admin/set-role", {
      cookie,
      body: { userId, role: "admin" },
    })
    expect([list.status, promote.status]).toEqual([403, 403])
  })

  it("can't be reached by choosing a role at sign-up", async () => {
    const email = `${crypto.randomUUID()}@example.com`
    await call("/sign-up/email", {
      body: { name: "Eve", email, password: "password123", role: "admin" },
    })
    const [row] = await db.select().from(user).where(eq(user.email, email))
    expect(row?.role ?? "user").toBe("user")
  })
})
