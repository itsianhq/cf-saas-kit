import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useRouter,
} from "@tanstack/react-router"
import type { ErrorComponentProps } from "@tanstack/react-router"
import { TanStackDevtools } from "@tanstack/react-devtools"
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools"
import { ThemeProvider } from "@/components/theme"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { site } from "@/config/site"
import appCss from "../styles.css?url"

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: site.name },
      { name: "description", content: site.description },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootDocument,
  component: Outlet,
  notFoundComponent: NotFound,
  errorComponent: ErrorPage,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // The theme script sets the class before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster />
        </ThemeProvider>
        <TanStackDevtools
          config={{ position: "bottom-right" }}
          plugins={[
            {
              name: "TanStack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}

function Message({
  title,
  children,
  action,
}: {
  title: string
  children: React.ReactNode
  action: React.ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col items-start justify-center gap-2 p-6">
      <h1 className="text-lg font-medium">{title}</h1>
      <p className="mb-2 text-sm text-muted-foreground">{children}</p>
      {action}
    </main>
  )
}

function NotFound() {
  return (
    <Message
      title="Page not found"
      action={
        <Button asChild size="lg">
          <Link to="/">Go home</Link>
        </Button>
      }
    >
      There's nothing at this address.
    </Message>
  )
}

function ErrorPage({ error }: ErrorComponentProps) {
  const router = useRouter()
  return (
    <Message
      title="This page didn't load"
      action={
        <Button size="lg" onClick={() => void router.invalidate()}>
          Try again
        </Button>
      }
    >
      {import.meta.env.DEV
        ? String(error)
        : "Something went wrong on our side. Trying again often fixes it."}
    </Message>
  )
}
