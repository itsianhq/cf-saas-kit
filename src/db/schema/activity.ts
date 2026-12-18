import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { organization, user } from "./auth"

export const activityLog = pgTable(
  "activity_log",
  {
    id: uuid().primaryKey().defaultRandom(),
    organizationId: text()
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // Kept when the user is deleted, so the team's history stays complete.
    userId: text().references(() => user.id, { onDelete: "set null" }),
    action: text().notNull(),
    /** Who or what the action was about, e.g. an invited email address. */
    target: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("activity_log_organization_created_idx").on(
      table.organizationId,
      table.createdAt.desc()
    ),
  ]
)
