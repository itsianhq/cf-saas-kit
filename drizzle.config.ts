import { config } from "dotenv"
import { defineConfig } from "drizzle-kit"

config({ path: process.env.ENV_FILE ?? ".env", quiet: true })

if (!process.env.DATABASE_URL) {
  throw new Error(
    `DATABASE_URL is missing in ${process.env.ENV_FILE ?? ".env"}`
  )
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL },
})
