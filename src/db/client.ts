import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

/**
 * Workers can't share sockets between requests, so call this once per request.
 * It's cheap: Hyperdrive keeps the real connections to Postgres open, and the
 * runtime closes these local ones when the request ends.
 */
export function createDb(connectionString: string) {
  const pool = new Pool({ connectionString, max: 5 })
  return drizzle({ client: pool, schema, casing: "snake_case" })
}

export type Db = ReturnType<typeof createDb>
