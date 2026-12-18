/**
 * Entry point for `pnpm auth:generate`. The Better Auth CLI only reads the
 * plugin configuration from here, so nothing below ever connects anywhere.
 */
import { createDb } from "../src/db/client"
import { createAuth } from "../src/server/auth.server"

export const auth = createAuth({
  db: createDb("postgresql://unused"),
  baseURL: "http://localhost:3000",
  secret: "only-used-to-generate-the-database-schema",
  sendEmail: async () => {},
  verifyEmailOnSignUp: false,
  waitUntil: () => {},
})
