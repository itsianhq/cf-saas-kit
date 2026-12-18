import { useState } from "react"
import { createFileRoute, useRouter } from "@tanstack/react-router"
import { DotsThreeIcon } from "@phosphor-icons/react"
import { toast } from "sonner"
import { z } from "zod"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { useAppForm, validationLogic } from "@/components/forms/form"
import { Page } from "@/components/layout/page"
import { UserAvatar } from "@/components/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FieldGroup } from "@/components/ui/field"
import { getPlan } from "@/config/plans"
import { authClient, errorMessage } from "@/lib/auth-client"
import { formatDate } from "@/lib/format"
import { email, name } from "@/lib/schemas"
import { getTeam } from "@/server/app"

export const Route = createFileRoute("/_app/dashboard/team")({
  head: () => ({ meta: [{ title: "Team" }] }),
  loader: () => getTeam(),
  component: Team,
})

type Member = Awaited<ReturnType<typeof getTeam>>["members"][number]

const roles = [
  { value: "member", label: "Member" },
  { value: "admin", label: "Admin" },
  { value: "owner", label: "Owner" },
] as const
type Role = (typeof roles)[number]["value"]

const roleLabel = (role: string | null) =>
  roles.find((item) => item.value === role)?.label ?? role

function Team() {
  const { app } = Route.useRouteContext()
  const { members, invitations } = Route.useLoaderData()
  const plan = getPlan(app.planId)
  const { canManage } = app.organization
  return (
    <Page
      title="Team"
      description={`${members.length} of ${plan.limits.members} members on the ${plan.name} plan`}
    >
      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {members.map((member) => (
              <MemberRow key={member.id} member={member} />
            ))}
          </ul>
        </CardContent>
      </Card>
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Invite someone</CardTitle>
            <CardDescription>
              Members can see the team. Admins can also manage people and
              billing.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <InviteForm />
            {invitations.length > 0 && (
              <ul className="divide-y border-t">
                {invitations.map((invitation) => (
                  <InvitationRow key={invitation.id} invitation={invitation} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
      {canManage && <TeamNameCard key={app.organization.id} />}
      {app.organization.isOwner && app.organizations.length > 1 && (
        <DeleteTeamCard />
      )}
    </Page>
  )
}

function MemberRow({ member }: { member: Member }) {
  const { app } = Route.useRouteContext()
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const isSelf = member.userId === app.user.id
  // Only owners may touch owners. The server enforces the same rule.
  const canEdit =
    !isSelf &&
    app.organization.canManage &&
    (member.role !== "owner" || app.organization.isOwner)

  async function changeRole(role: Role) {
    const { error } = await authClient.organization.updateMemberRole({
      memberId: member.id,
      organizationId: app.organization.id,
      role,
    })
    if (error) return toast.error(errorMessage(error))
    await router.invalidate()
  }

  async function remove() {
    const { error } = isSelf
      ? await authClient.organization.leave({
          organizationId: app.organization.id,
        })
      : await authClient.organization.removeMember({
          memberIdOrEmail: member.id,
          organizationId: app.organization.id,
        })
    if (error) {
      toast.error(errorMessage(error))
      return false
    }
    await router.invalidate()
    if (isSelf) await router.navigate({ to: "/dashboard" })
    return true
  }

  return (
    <li className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      <UserAvatar user={member} />
      <div className="grid min-w-0 flex-1 text-sm">
        <span className="truncate font-medium">
          {member.name}
          {isSelf && " (you)"}
        </span>
        <span className="truncate text-muted-foreground">{member.email}</span>
      </div>
      <Badge variant="outline">{roleLabel(member.role)}</Badge>
      {canEdit || isSelf ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Actions for ${member.name}`}
            >
              <DotsThreeIcon weight="bold" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            {canEdit &&
              roles
                .filter(
                  ({ value }) =>
                    value !== member.role &&
                    (value !== "owner" || app.organization.isOwner)
                )
                .map(({ value, label }) => (
                  <DropdownMenuItem
                    key={value}
                    onSelect={() => void changeRole(value)}
                  >
                    Make {label.toLowerCase()}
                  </DropdownMenuItem>
                ))}
            {canEdit && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setConfirming(true)}
            >
              {isSelf ? "Leave team" : "Remove"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span className="size-7" />
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={
          isSelf ? `Leave ${app.organization.name}?` : `Remove ${member.name}?`
        }
        description={
          isSelf
            ? "You'll need a new invitation to come back."
            : "They lose access right away. You can invite them again later."
        }
        confirmLabel={isSelf ? "Leave team" : "Remove"}
        onConfirm={remove}
      />
    </li>
  )
}

function InviteForm() {
  const { app } = Route.useRouteContext()
  const { emailEnabled } = Route.useLoaderData()
  const router = useRouter()
  const [error, setError] = useState<string>()
  const form = useAppForm({
    defaultValues: { email: "", role: "member" },
    validationLogic,
    validators: {
      onDynamic: z.object({ email, role: z.enum(["member", "admin"]) }),
    },
    onSubmit: async ({ value, formApi }) => {
      setError(undefined)
      const result = await authClient.organization.inviteMember({
        email: value.email,
        role: value.role as Role,
        organizationId: app.organization.id,
        resend: true,
      })
      if (result.error) return setError(errorMessage(result.error))
      toast.success(
        emailEnabled
          ? `Invitation sent to ${value.email}`
          : "Invitation created. Copy the link below to share it."
      )
      formApi.reset()
      await router.invalidate()
    },
  })

  return (
    <form.AppForm>
      <form.Form error={error}>
        <FieldGroup className="sm:grid sm:grid-cols-[1fr_8rem_auto] sm:items-start">
          <form.AppField name="email">
            {(field) => (
              <field.TextField label="Email" type="email" autoComplete="off" />
            )}
          </form.AppField>
          <form.AppField name="role">
            {(field) => (
              <field.SelectField label="Role" options={roles.slice(0, 2)} />
            )}
          </form.AppField>
          <form.SubmitButton className="sm:mt-6">Invite</form.SubmitButton>
        </FieldGroup>
      </form.Form>
    </form.AppForm>
  )
}

function InvitationRow({
  invitation,
}: {
  invitation: Awaited<ReturnType<typeof getTeam>>["invitations"][number]
}) {
  const router = useRouter()
  return (
    <li className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
      <div className="grid min-w-0 flex-1">
        <span className="truncate">{invitation.email}</span>
        <span className="text-muted-foreground">
          {roleLabel(invitation.role)}, expires{" "}
          {formatDate(invitation.expiresAt)}
        </span>
      </div>
      <Button
        variant="outline"
        onClick={async () => {
          const url = new URL(`/invite/${invitation.id}`, window.location.href)
          try {
            await navigator.clipboard.writeText(url.href)
            toast.success("Link copied")
          } catch {
            toast.error("Your browser blocked copying the link.")
          }
        }}
      >
        Copy link
      </Button>
      <Button
        variant="ghost"
        onClick={async () => {
          const { error } = await authClient.organization.cancelInvitation({
            invitationId: invitation.id,
          })
          if (error) return toast.error(errorMessage(error))
          await router.invalidate()
        }}
      >
        Cancel
      </Button>
    </li>
  )
}

function TeamNameCard() {
  const { app } = Route.useRouteContext()
  const router = useRouter()
  const [error, setError] = useState<string>()
  const form = useAppForm({
    defaultValues: { name: app.organization.name },
    validationLogic,
    validators: { onDynamic: z.object({ name }) },
    onSubmit: async ({ value }) => {
      setError(undefined)
      const result = await authClient.organization.update({
        organizationId: app.organization.id,
        data: { name: value.name.trim() },
      })
      if (result.error) return setError(errorMessage(result.error))
      await router.invalidate()
      toast.success("Team name saved")
    },
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Team name</CardTitle>
      </CardHeader>
      <CardContent>
        <form.AppForm>
          <form.Form error={error} className="max-w-sm">
            <FieldGroup>
              <form.AppField name="name">
                {(field) => <field.TextField label="Name" autoComplete="off" />}
              </form.AppField>
              <form.SubmitButton className="w-fit">Save</form.SubmitButton>
            </FieldGroup>
          </form.Form>
        </form.AppForm>
      </CardContent>
    </Card>
  )
}

function DeleteTeamCard() {
  const { app } = Route.useRouteContext()
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Delete team</CardTitle>
        <CardDescription>
          Removes everyone and erases the team's history. An active subscription
          has to be canceled first.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="destructive" onClick={() => setConfirming(true)}>
          Delete team
        </Button>
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={`Delete ${app.organization.name}?`}
          description="This can't be undone."
          confirmLabel="Delete team"
          onConfirm={async () => {
            const { error } = await authClient.organization.delete({
              organizationId: app.organization.id,
            })
            if (error) {
              toast.error(errorMessage(error))
              return false
            }
            await router.navigate({ to: "/dashboard" })
            await router.invalidate()
            return true
          }}
        />
      </CardContent>
    </Card>
  )
}
