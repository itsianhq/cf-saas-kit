import { z } from "zod"

export const name = z
  .string()
  .trim()
  .min(1, "Enter a name")
  .max(80, "Use 80 characters or fewer")
export const email = z.email("Enter a valid email address")
export const newPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128, "Use 128 characters or fewer")
export const currentPassword = z.string().min(1, "Enter your password")

/** Only paths on this site, so a crafted link can't send people elsewhere. */
export const redirectPath = z
  .string()
  .regex(/^\/(?![/\\])/)
  .optional()
  .catch(undefined)

/** Search and page for a list, read from the URL. Bad values fall back. */
export const listSearch = z.object({
  q: z.string().trim().max(200).default("").catch(""),
  page: z.number().int().min(1).default(1).catch(1),
})
