# CF SaaS Kit

A starter template for building a SaaS on Cloudflare, with auth, teams, Stripe billing and an admin panel.

**[Live demo](https://cf-saas-kit.ianhq.workers.dev)** (its database is wiped every hour)

Questions or ideas? [Join the Discord](https://discord.gg/7tc8unjzcF).

## Stack

- **Framework:** [TanStack Start](https://tanstack.com/start)
- **Hosting:** [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- **Database:** Postgres, connected through [Cloudflare Hyperdrive](https://developers.cloudflare.com/hyperdrive/)
- **ORM:** [Drizzle](https://orm.drizzle.team)
- **Auth:** [Better Auth](https://better-auth.com)
- **Payments:** [Stripe](https://stripe.com)
- **UI:** [shadcn/ui](https://ui.shadcn.com) and [Tailwind CSS](https://tailwindcss.com)
- **Forms:** [TanStack Form](https://tanstack.com/form)

## Features

- Sign up and sign in with email and password, and reset a forgotten password
- Teams with invitations and owner, admin and member roles
- Free, Pro and Business plans per team, with Stripe Checkout, free trials and a customer portal
- Admin panel to search users, change roles, ban, and view the app as a user
- Activity log for each team
- Light and dark themes

## Pick a database

Any Postgres works, as long as Cloudflare can reach it. You need its connection URL.

|                                     | How to create it                                                                                                                                                                                                                    |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PlanetScale, through Cloudflare** | In the Cloudflare dashboard, open **Storage & databases > Postgres & MySQL (Hyperdrive)** and create a Postgres database. It's billed to your Cloudflare account. [Docs](https://developers.cloudflare.com/hyperdrive/planetscale/) |
| **PlanetScale, directly**           | Create a Postgres database at [planetscale.com](https://planetscale.com), click **Connect** and create a role that can create tables. Use port 5432, not 6432, because Hyperdrive already pools connections.                        |
| **Railway**                         | [Sign up](https://railway.com?referralCode=rO3MOD) (referral link), add Postgres to a project, then add a TCP proxy for port 5432 so it can be reached from outside.                                                                |
| **Anything else**                   | Neon, Supabase, RDS or your own server. Use the direct connection URL, not a pooled one.                                                                                                                                            |

## Run it locally

You need Node 22+ and pnpm.

```bash
git clone https://github.com/itsianhq/cf-saas-kit
cd cf-saas-kit
pnpm install
pnpm db:setup     # asks for your database URL
pnpm db:migrate
pnpm dev          # http://localhost:3000
```

Sign up, then make yourself an admin with `pnpm admin:grant you@example.com`.

Email isn't set up at first, so links for password resets and invitations are printed in the dev server's output.

## Turn on billing

1. Put a **test** key in `.dev.vars` as `STRIPE_SECRET_KEY`.
2. Run `pnpm stripe:seed`. It creates the products, prices and customer portal described in `src/config/plans.ts`. Run it again after changing a price.
3. Forward webhooks, and put the secret it prints in `.dev.vars` as `STRIPE_WEBHOOK_SECRET`:

   ```bash
   stripe listen --forward-to localhost:3000/api/auth/stripe/webhook
   ```

4. Restart `pnpm dev` and pay with card `4242 4242 4242 4242`.

## Deploy

1. Put your production database's URL in `.env.production` and run `pnpm db:migrate:prod`. Check that the host it prints is the right one.
2. Create a Hyperdrive config and put its ID in `wrangler.jsonc`. If you set one up in the Cloudflare dashboard, use that ID. Keep caching off, or people can see old data right after a change:

   ```bash
   pnpm wrangler hyperdrive create my-app --caching-disabled --connection-string="postgresql://..."
   ```

3. Deploy, then set the secrets:

   ```bash
   pnpm run deploy
   pnpm wrangler secret put BETTER_AUTH_SECRET      # openssl rand -base64 32
   pnpm wrangler secret put STRIPE_SECRET_KEY
   pnpm wrangler secret put STRIPE_WEBHOOK_SECRET
   ```

4. In Stripe, add a webhook for `https://<your-domain>/api/auth/stripe/webhook` with these events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.
5. Open `/api/health`. It answers `{"ok":true}` once the Worker can reach Postgres.

To test against the real Hyperdrive without deploying:

```bash
pnpm build
pnpm wrangler dev --remote -c dist/server/wrangler.json --var APP_URL:http://localhost:8787
```

### Email

Password resets don't work in production until email does. Add a domain to Cloudflare Email Service, uncomment `send_email` in `wrangler.jsonc`, and set the `EMAIL_FROM` secret. New users then also get a confirmation email. To use another provider, change `src/server/email.server.ts`.

## Find your way around

| Path                            | What's there                                                  |
| ------------------------------- | ------------------------------------------------------------- |
| `src/config/`                   | Site name, plans and limits, activity events                  |
| `src/db/schema/`                | Tables. `auth.ts` is generated by `pnpm auth:generate`        |
| `src/server/auth.server.ts`     | Better Auth and its plugins                                   |
| `src/server/middleware.ts`      | `authMiddleware`, `organizationMiddleware`, `adminMiddleware` |
| `src/server/app.ts`, `admin.ts` | Server functions that load each page                          |
| `src/routes/_app/`              | Signed-in pages                                               |
| `src/components/forms/form.tsx` | `useAppForm`, TanStack Form with the kit's fields             |

### Add a page with private data

Every server function can be called directly, so protect the function and not only the page:

```ts
export const getProjects = createServerFn()
  .middleware([organizationMiddleware])
  .handler(({ context: { db, organization } }) =>
    db.select().from(project).where(eq(project.organizationId, organization.id))
  )
```

Call it from a route's `loader` in `src/routes/_app/`, and call `router.invalidate()` after a change.

## Commands

| Command                                        |                                                            |
| ---------------------------------------------- | ---------------------------------------------------------- |
| `pnpm test`                                    | Integration tests. They bring their own in-memory Postgres |
| `pnpm typecheck` / `pnpm lint` / `pnpm format` |                                                            |
| `pnpm db:generate`                             | Write a migration after changing the schema                |
| `pnpm db:studio`                               | Browse the database in `.env`                              |

## Good to know

- `@cloudflare/vite-plugin` is on v1 on purpose. v2 stopped reading `wrangler.jsonc` and needs Cloudflare's newer `cf` CLI. `npx cf migrate` converts the project when you want to move.
- Before launch, change the name and links in `src/config/site.ts`, and the plans, including their support promises, in `src/config/plans.ts`.
