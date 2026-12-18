import { createCsrfMiddleware, createStart } from "@tanstack/react-start"

export const startInstance = createStart(() => ({
  requestMiddleware: [
    // Only server functions: Better Auth checks the origin of its own routes,
    // and Stripe's webhook is cross-site by nature and verified by signature.
    createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" }),
  ],
}))
