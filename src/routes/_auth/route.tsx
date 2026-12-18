import { Outlet, createFileRoute, redirect } from "@tanstack/react-router"
import { z } from "zod"
import { Logo } from "@/components/layout/logo"
import { redirectPath } from "@/lib/schemas"
import { getViewer } from "@/server/app"

/** Pages for people who aren't signed in. Everyone else is sent onwards. */
export const Route = createFileRoute("/_auth")({
  validateSearch: z.object({ redirect: redirectPath }),
  beforeLoad: async ({ search }) => {
    if (await getViewer()) {
      throw redirect({ href: search.redirect ?? "/dashboard" })
    }
  },
  component: AuthLayout,
})

function AuthLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-16 items-center px-4 md:px-8">
        <Logo />
      </header>
      <main className="mx-auto flex w-full max-w-xs flex-1 flex-col justify-center pb-32">
        <Outlet />
      </main>
    </div>
  )
}
