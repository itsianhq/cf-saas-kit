import {
  Outlet,
  createFileRoute,
  isRedirect,
  redirect,
} from "@tanstack/react-router"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { ImpersonationBanner } from "@/components/layout/impersonation-banner"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { getAppContext } from "@/server/app"

/**
 * The signed-in shell. This only decides what to render: every server function
 * checks access again, because it can be called without loading the page.
 */
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ location }) => {
    try {
      return { app: await getAppContext() }
    } catch (error) {
      if (!isRedirect(error)) throw error
      throw redirect({ to: "/sign-in", search: { redirect: location.href } })
    }
  },
  component: AppLayout,
})

function AppLayout() {
  const { app } = Route.useRouteContext()
  return (
    <SidebarProvider>
      <AppSidebar app={app} />
      <SidebarInset>
        {app.isImpersonating && <ImpersonationBanner name={app.user.name} />}
        <header className="flex h-12 items-center justify-between px-4">
          <SidebarTrigger />
          <ThemeToggle />
        </header>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  )
}
