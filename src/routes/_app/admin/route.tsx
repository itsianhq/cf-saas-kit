import { createFileRoute, notFound } from "@tanstack/react-router"

/** Hides the section. `adminMiddleware` is what protects the data. */
export const Route = createFileRoute("/_app/admin")({
  beforeLoad: ({ context }) => {
    if (!context.app.user.isAdmin) throw notFound()
  },
})
