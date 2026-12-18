import { useState } from "react"
import { createFileRoute, useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { z } from "zod"
import { useAppForm, validationLogic } from "@/components/forms/form"
import { Page } from "@/components/layout/page"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { authClient, errorMessage } from "@/lib/auth-client"
import { currentPassword, name, newPassword } from "@/lib/schemas"

export const Route = createFileRoute("/_app/dashboard/settings")({
  head: () => ({ meta: [{ title: "Account settings" }] }),
  component: Settings,
})

function Settings() {
  const { app } = Route.useRouteContext()
  return (
    <Page title="Account settings" description={app.user.email}>
      <ProfileCard />
      <PasswordCard />
      {!app.isImpersonating && <DeleteAccountCard />}
    </Page>
  )
}

function ProfileCard() {
  const { app } = Route.useRouteContext()
  const router = useRouter()
  const [error, setError] = useState<string>()
  const form = useAppForm({
    defaultValues: { name: app.user.name },
    validationLogic,
    validators: { onDynamic: z.object({ name }) },
    onSubmit: async ({ value }) => {
      setError(undefined)
      const result = await authClient.updateUser({ name: value.name.trim() })
      if (result.error) return setError(errorMessage(result.error))
      await router.invalidate()
      toast.success("Name saved")
    },
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your name</CardTitle>
      </CardHeader>
      <CardContent>
        <form.AppForm>
          <form.Form error={error} className="max-w-sm">
            <FieldGroup>
              <form.AppField name="name">
                {(field) => (
                  <field.TextField label="Name" autoComplete="name" />
                )}
              </form.AppField>
              <form.SubmitButton className="w-fit">Save</form.SubmitButton>
            </FieldGroup>
          </form.Form>
        </form.AppForm>
      </CardContent>
    </Card>
  )
}

function PasswordCard() {
  const [error, setError] = useState<string>()
  const form = useAppForm({
    defaultValues: { currentPassword: "", newPassword: "" },
    validationLogic,
    validators: { onDynamic: z.object({ currentPassword, newPassword }) },
    onSubmit: async ({ value, formApi }) => {
      setError(undefined)
      const result = await authClient.changePassword({
        ...value,
        revokeOtherSessions: true,
      })
      if (result.error) return setError(errorMessage(result.error))
      formApi.reset()
      toast.success("Password changed")
    },
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>
          Changing it signs you out everywhere else.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form.AppForm>
          <form.Form error={error} className="max-w-sm">
            <FieldGroup>
              <form.AppField name="currentPassword">
                {(field) => (
                  <field.TextField
                    label="Current password"
                    type="password"
                    autoComplete="current-password"
                  />
                )}
              </form.AppField>
              <form.AppField name="newPassword">
                {(field) => (
                  <field.TextField
                    label="New password"
                    type="password"
                    autoComplete="new-password"
                    description="At least 8 characters."
                  />
                )}
              </form.AppField>
              <form.SubmitButton className="w-fit">
                Change password
              </form.SubmitButton>
            </FieldGroup>
          </form.Form>
        </form.AppForm>
      </CardContent>
    </Card>
  )
}

function DeleteAccountCard() {
  const [error, setError] = useState<string>()
  const form = useAppForm({
    defaultValues: { password: "" },
    validationLogic,
    validators: { onDynamic: z.object({ password: currentPassword }) },
    onSubmit: async ({ value }) => {
      setError(undefined)
      const result = await authClient.deleteUser(value)
      if (result.error) return setError(errorMessage(result.error))
      window.location.assign("/")
    },
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Delete account</CardTitle>
        <CardDescription>
          Erases your account and any team that only you belong to. This can't
          be undone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form.AppForm>
          <form.Form error={error} className="max-w-sm">
            <FieldGroup>
              <form.AppField name="password">
                {(field) => (
                  <field.TextField
                    label="Enter your password to confirm"
                    type="password"
                    autoComplete="current-password"
                  />
                )}
              </form.AppField>
              <form.SubmitButton variant="destructive" className="w-fit">
                Delete account
              </form.SubmitButton>
            </FieldGroup>
          </form.Form>
        </form.AppForm>
      </CardContent>
    </Card>
  )
}
