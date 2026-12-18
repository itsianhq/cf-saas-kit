import type { ActivityAction } from "@/config/activity"
import type { Db } from "@/db/client"
import { activityLog } from "@/db/schema"

type Activity = {
  organizationId: string
  userId?: string | null
  action: ActivityAction
  target?: string | null
}

/** Logging must never fail the action it describes. */
export async function logActivity(db: Db, activity: Activity) {
  try {
    await db.insert(activityLog).values(activity)
  } catch (error) {
    console.error("Failed to log activity", activity.action, error)
  }
}
