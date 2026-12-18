import { config } from "dotenv"
import { defineConfig } from "drizzle-kit"

const envFile = process.env.ENV_FILE

// drizzle-kit has already loaded .env by now. Without `override`, a production
// migration would quietly run against the local database and report success.
config({ path: envFile ?? ".env", override: Boolean(envFile), quiet: true })

const url = process.env.DATABASE_URL
if (!url) throw new Error(`DATABASE_URL is missing in ${envFile ?? ".env"}`)

console.log(`Database: ${new URL(url).host}`)

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: { url },
})
