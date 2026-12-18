import { env, waitUntil } from "cloudflare:workers"
import { getRequest } from "@tanstack/react-start/server"
import { createDb } from "@/db/client"
import { getEnv } from "@/env.server"
import { createAuth } from "./auth.server"
import { isEmailConfigured, sendEmail } from "./email.server"

function createServices(request: Request) {
  const config = getEnv()
  const db = createDb(env.HYPERDRIVE.connectionString)
  const auth = createAuth({
    db,
    baseURL: config.APP_URL ?? new URL(request.url).origin,
    secret: config.BETTER_AUTH_SECRET,
    stripeSecretKey: config.STRIPE_SECRET_KEY,
    stripeWebhookSecret: config.STRIPE_WEBHOOK_SECRET,
    sendEmail,
    verifyEmailOnSignUp: isEmailConfigured(),
    waitUntil,
  })

  let session: ReturnType<typeof auth.api.getSession> | undefined
  return {
    db,
    auth,
    /** Reads the session at most once per request. */
    getSession: () =>
      (session ??= auth.api.getSession({ headers: request.headers })),
  }
}

export type Services = ReturnType<typeof createServices>

const cache = new WeakMap<Request, Services>()

/** Database and auth for the current request, created on first use. */
export function getServices(): Services {
  const request = getRequest()
  let services = cache.get(request)
  if (!services) {
    services = createServices(request)
    cache.set(request, services)
  }
  return services
}
