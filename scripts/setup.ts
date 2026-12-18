/**
 * Prepares a fresh clone: `pnpm db:setup`. Asks for a database, checks that it
 * answers, and writes .env and .dev.vars. Files that exist are left alone.
 */
import { randomBytes } from "node:crypto"
import { existsSync, writeFileSync } from "node:fs"
import { createInterface } from "node:readline/promises"
import { Client } from "pg"

async function checkConnection(url: string) {
  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: 10_000,
  })
  try {
    await client.connect()
    await client.query("select 1")
  } finally {
    await client.end().catch(() => {})
  }
}

if (existsSync(".env")) {
  console.log("Kept .env")
} else {
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  const url = (await prompt.question("Postgres URL: ")).trim()
  prompt.close()
  try {
    await checkConnection(url)
  } catch (error) {
    // A refused connection has a code but an empty message.
    const { message, code } = error as Error & { code?: string }
    console.error(`Couldn't connect: ${message || code}`)
    console.error(
      "Nothing was saved. .env.example shows what a URL looks like."
    )
    process.exit(1)
  }
  writeFileSync(".env", `DATABASE_URL=${JSON.stringify(url)}\n`, {
    mode: 0o600,
  })
  console.log("Created .env")
}

if (existsSync(".dev.vars")) {
  console.log("Kept .dev.vars")
} else {
  const secret = randomBytes(32).toString("base64")
  writeFileSync(".dev.vars", `BETTER_AUTH_SECRET="${secret}"\n`, {
    mode: 0o600,
  })
  console.log("Created .dev.vars with a new BETTER_AUTH_SECRET")
}

console.log("Next: pnpm db:migrate && pnpm dev")
