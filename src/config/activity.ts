import { getPlan } from "./plans"

type Describe = (actor: string, target: string | null) => string

/** Every event in the activity log, and how it reads. */
export const activity = {
  "session.created": (actor) => `${actor} signed in`,
  "organization.created": (actor) => `${actor} created the team`,
  "organization.updated": (actor) => `${actor} updated the team`,
  "invitation.created": (actor, target) => `${actor} invited ${target}`,
  "invitation.canceled": (actor, target) =>
    `${actor} canceled the invitation for ${target}`,
  "member.joined": (actor) => `${actor} joined the team`,
  "member.removed": (_, target) => `${target} left the team`,
  "member.role_updated": (_, target) => `${target} was given a new role`,
  "subscription.created": (_, target) =>
    `The ${getPlan(target).name} subscription started`,
  "subscription.canceled": (_, target) =>
    `The ${getPlan(target).name} subscription was set to cancel`,
  "subscription.ended": (_, target) =>
    `The ${getPlan(target).name} subscription ended`,
} satisfies Record<string, Describe>

export type ActivityAction = keyof typeof activity

export function describeActivity(
  action: string,
  actor: string | null,
  target: string | null
) {
  // The database may hold events from a version that had more of them.
  const events: Partial<Record<string, Describe>> = activity
  return events[action]?.(actor ?? "A deleted user", target) ?? action
}
