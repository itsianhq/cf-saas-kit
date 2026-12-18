import { createFileRoute } from "@tanstack/react-router"
import { sql } from "drizzle-orm"
import { getServices } from "@/server/services.server"

/** Round-trips to Postgres, so a 200 means Hyperdrive works too. */
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        try {
          await getServices().db.execute(sql`select 1`)
          return Response.json({ ok: true })
        } catch (error) {
          console.error("Health check failed", error)
          return Response.json({ ok: false }, { status: 503 })
        }
      },
    },
  },
})
