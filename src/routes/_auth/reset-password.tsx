import { useState } from "react"
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { toast } from "sonner"
import { z } from "zod"
import { useAppForm, validationLogic } from "@/components/forms/form"
import { AuthHeading } from "@/components/layout/auth-heading"
import { FieldGroup } from "@/components/ui/field"
import { authClient, errorMessage } from "@/lib/auth-client"
import { newPassword } from "@/lib/schemas"

export const Route = createFileRoute("/_auth/reset-password")({
  validateSearch: z.object({ token: z.string().optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "Choose a new password" },
      // The token is in the URL, so don't leak it to other sites.
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: ResetPassword,
})

function ResetPassword() {
  const { token } = Route.useSearch()
  const navigate = useNavigate()
  const [error, setError] = useState<string>()
  const form = useAppForm({
    defaultValues: { password: "" },
    validationLogic,
    validators: { onDynamic: z.object({ password: newPassword }) },
    onSubmit: async ({ value }) => {
      setError(undefined)
      const result = await authClient.resetPassword({
        newPassword: value.password,
        token,
      })
      if (result.error) return setError(errorMessage(result.error))
      toast.success("Password changed. Sign in with the new one.")
      await navigate({ to: "/sign-in" })
    },
  })

  if (!token) {
    return (
      <AuthHeading title="This link has expired">
        <Link to="/forgot-password">Request a new one</Link>
      </AuthHeading>
    )
  }

  return (
    <>
      <AuthHeading title="Choose a new password">
        You'll be signed out on your other devices.
      </AuthHeading>
      <form.AppForm>
        <form.Form error={error} className="px-4 sm:px-0">
          <FieldGroup>
            <form.AppField name="password">
              {(field) => (
                <field.TextField
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  description="At least 8 characters."
                />
              )}
            </form.AppField>
            <form.SubmitButton size="lg">Change password</form.SubmitButton>
          </FieldGroup>
        </form.Form>
      </form.AppForm>
    </>
  )
}
