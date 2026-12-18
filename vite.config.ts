import { cloudflare } from "@cloudflare/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import { devtools } from "@tanstack/devtools-vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import { config } from "dotenv"
import { defineConfig } from "vite"

export default defineConfig(({ command }) => {
  // `pnpm dev` connects straight to DATABASE_URL from .env, so the app and the
  // migrations always use the same database. Deployed Workers use Hyperdrive.
  if (command === "serve") {
    config({ quiet: true })
    process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??=
      process.env.DATABASE_URL
  }

  return {
    resolve: { tsconfigPaths: true },
    plugins: [
      devtools(),
      cloudflare({ viteEnvironment: { name: "ssr" } }),
      tailwindcss(),
      tanstackStart(),
      viteReact(),
    ],
  }
})
