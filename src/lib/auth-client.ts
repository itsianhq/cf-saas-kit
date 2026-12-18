import { stripeClient } from "@better-auth/stripe/client"
import { adminClient, organizationClient } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient({
  plugins: [
    adminClient(),
    organizationClient(),
    stripeClient({ subscription: true }),
  ],
})

/** A message that's safe to show for a failed Better Auth call. */
export function errorMessage(error: { message?: string; status?: number }) {
  if (error.status === 429)
    return "Too many attempts. Wait a minute, then try again."
  return error.message || "Something went wrong. Try again."
}
