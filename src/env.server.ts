import { env as bindings } from "cloudflare:workers"
import { z } from "zod"

const optional = z
  .string()
  .optional()
  .transform((value) => value?.trim() || undefined)

const schema = z.object({
  BETTER_AUTH_SECRET: z
    .string({ error: "BETTER_AUTH_SECRET is not set" })
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  APP_URL: optional.pipe(z.url().optional()),
  STRIPE_SECRET_KEY: optional,
  STRIPE_WEBHOOK_SECRET: optional,
  EMAIL_FROM: optional,
})

export type ServerEnv = z.output<typeof schema>

let parsed: ServerEnv | undefined

/** Validated lazily so a missing secret fails the request, not the deploy. */
export function getEnv(): ServerEnv {
  parsed ??= schema.parse(bindings)
  return parsed
}
