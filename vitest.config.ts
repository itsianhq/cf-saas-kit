import { defineConfig } from "vitest/config"

// Separate from vite.config.ts: tests run in Node, not in the Workers runtime.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["tests/**/*.test.ts"] },
})
