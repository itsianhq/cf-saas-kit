import { randomUUID } from "node:crypto"
import { PGlite } from "@electric-sql/pglite"
import { eq } from "drizzle-orm"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import type { Db } from "@/db/client"
import * as schema from "@/db/schema"
import { member } from "@/db/schema"
import { createAuth } from "@/server/auth.server"

const ORIGIN = "http://localhost:3000"
export const WEBHOOK_SECRET = "whsec_test"

// Postgres compiled to WebAssembly, running inside the test. Each test file gets
// an empty database with every migration applied.
const pglite = drizzle({
  client: new PGlite(),
  schema,
  casing: "snake_case",
})
await migrate(pglite, { migrationsFolder: "./drizzle" })
// The query API is the same. Only the driver's result types differ.
export const db = pglite as unknown as Db

export const auth = createAuth({
  db,
  baseURL: ORIGIN,
  secret: "a-secret-that-is-only-used-by-the-tests",
  stripeWebhookSecret: WEBHOOK_SECRET,
  sendEmail: async () => {},
  verifyEmailOnSignUp: false,
  waitUntil: () => {},
})

/** Calls the auth API over HTTP, as a browser would. */
export async function call(
  path: string,
  {
    body,
    cookie,
    headers,
  }: { body?: unknown; cookie?: string; headers?: Record<string, string> } = {}
) {
  const response = await auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        ...(cookie && { cookie }),
        ...headers,
      },
      body:
        body === undefined || typeof body === "string"
          ? body
          : JSON.stringify(body),
    })
  )
  const text = await response.text()
  return {
    status: response.status,
    data: text ? JSON.parse(text) : null,
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
  }
}

export async function signUp(name = "Test") {
  const email = `${randomUUID()}@example.com`
  const { data, cookie, status } = await call("/sign-up/email", {
    body: { name, email, password: "password123" },
  })
  if (status !== 200) throw new Error(`Sign-up failed: ${JSON.stringify(data)}`)
  const userId: string = data.user.id
  const [membership] = await db
    .select()
    .from(member)
    .where(eq(member.userId, userId))
  if (!membership) throw new Error("Sign-up didn't create a team")
  return { userId, email, cookie, organizationId: membership.organizationId }
}

export type Account = Awaited<ReturnType<typeof signUp>>

export async function invite(from: Account, email: string, role = "member") {
  return call("/organization/invite-member", {
    cookie: from.cookie,
    body: { email, role, organizationId: from.organizationId },
  })
}

export async function accept(account: Account, invitationId: string) {
  return call("/organization/accept-invitation", {
    cookie: account.cookie,
    body: { invitationId },
  })
}
