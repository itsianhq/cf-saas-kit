import { Link, createFileRoute } from "@tanstack/react-router"
import {
  ArrowRightIcon,
  DiscordLogoIcon,
  GithubLogoIcon,
} from "@phosphor-icons/react"
import { Logo } from "@/components/layout/logo"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { Pricing } from "@/components/pricing"
import { Button } from "@/components/ui/button"
import { site } from "@/config/site"
import { getViewer } from "@/server/app"

export const Route = createFileRoute("/")({
  loader: () => getViewer(),
  component: Home,
})

const included = [
  ["Accounts", "Email and password sign-in, password reset, account deletion."],
  ["Teams", "Invitations, three roles, and a switcher for people in several."],
  ["Billing", "Stripe Checkout, trials, plan changes and the customer portal."],
  [
    "Admin",
    "Search users, change roles, ban, and view the app as they see it.",
  ],
  ["Activity", "A log of who did what. Paid plans see all of it."],
  ["Database", "Postgres through Hyperdrive, with typed queries from Drizzle."],
] as const

function Home() {
  const viewer = Route.useLoaderData()
  return (
    <div className="mx-auto min-h-svh max-w-5xl px-4 md:px-8">
      <header className="flex h-16 items-center justify-between">
        <Logo />
        <nav className="flex items-center gap-1">
          <Button asChild variant="ghost" size="icon">
            <a href={site.repo} aria-label="Source on GitHub">
              <GithubLogoIcon />
            </a>
          </Button>
          <Button asChild variant="ghost" size="icon">
            <a href={site.discord} aria-label="Join the Discord">
              <DiscordLogoIcon />
            </a>
          </Button>
          <ThemeToggle />
          {viewer ? (
            <Button asChild size="lg">
              <Link to="/dashboard">Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="lg">
                <Link to="/sign-in">Sign in</Link>
              </Button>
              <Button asChild size="lg">
                <Link to="/sign-up">Sign up</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="grid gap-6 py-20 md:py-32">
          <h1 className="max-w-2xl text-4xl font-medium tracking-tight text-balance md:text-6xl">
            Build your SaaS on Cloudflare
          </h1>
          <p className="max-w-xl text-base text-pretty text-muted-foreground">
            A TanStack Start template with auth, teams, billing and an admin
            panel.
          </p>
          <div>
            <Button asChild size="lg" className="h-10 px-4 text-sm">
              <a href={site.repo}>
                Get the code
                <ArrowRightIcon />
              </a>
            </Button>
          </div>
        </section>

        <section className="border-t py-16" aria-labelledby="included">
          <h2 id="included" className="mb-8 text-xl font-medium tracking-tight">
            What's included
          </h2>
          <dl className="grid gap-x-12 md:grid-cols-2">
            {included.map(([title, text]) => (
              <div
                key={title}
                className="grid grid-cols-[6rem_1fr] gap-4 border-t py-4 text-sm"
              >
                <dt className="font-medium">{title}</dt>
                <dd className="text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-t py-16" aria-labelledby="pricing">
          <h2 id="pricing" className="mb-8 text-xl font-medium tracking-tight">
            Pricing
          </h2>
          <Pricing
            renderAction={(plan) => (
              <Button
                asChild
                size="lg"
                variant={plan.id === "pro" ? "default" : "outline"}
                className="w-full"
              >
                <Link
                  to={viewer ? "/dashboard/billing" : "/sign-up"}
                  search={
                    viewer || plan.id === "free"
                      ? undefined
                      : { redirect: "/dashboard/billing" }
                  }
                >
                  {plan.trialDays > 0
                    ? `Try free for ${plan.trialDays} days`
                    : "Get started"}
                </Link>
              </Button>
            )}
          />
        </section>
      </main>

      <footer className="flex items-center justify-between border-t py-8 text-sm text-muted-foreground">
        <span>{site.name}</span>
        <div className="flex gap-4">
          <a href={site.repo} className="hover:text-foreground">
            GitHub
          </a>
          <a href={site.discord} className="hover:text-foreground">
            Discord
          </a>
        </div>
      </footer>
    </div>
  )
}
