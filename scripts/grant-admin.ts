/**
 * Makes an existing user an admin: `pnpm admin:grant you@example.com`.
 * Add ENV_FILE=.env.production to run it against production.
 */
import { config } from "dotenv"
import { eq } from "drizzle-orm"
import { createDb } from "../src/db/client"
import { user } from "../src/db/schema"

const envFile = process.env.ENV_FILE
config({ path: envFile ?? ".env", override: Boolean(envFile), quiet: true })

const email = process.argv[2]?.toLowerCase()
if (!email || !process.env.DATABASE_URL) {
  console.error("Usage: pnpm admin:grant <email> (needs DATABASE_URL)")
  process.exit(1)
}

const db = createDb(process.env.DATABASE_URL)
const updated = await db
  .update(user)
  .set({ role: "admin" })
  .where(eq(user.email, email))
  .returning({ email: user.email })
await db.$client.end()

if (updated.length === 0) {
  console.error(`No user with the email ${email}. Sign up first.`)
  process.exit(1)
}
console.log(`${email} is now an admin.`)
