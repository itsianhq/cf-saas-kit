import { createFileRoute } from "@tanstack/react-router"
import { getServices } from "@/server/services.server"

const handler = ({ request }: { request: Request }) =>
  getServices().auth.handler(request)

/** Every Better Auth endpoint, including Stripe's webhook at /stripe/webhook. */
export const Route = createFileRoute("/api/auth/$")({
  server: { handlers: { GET: handler, POST: handler } },
})
