import { useState } from "react"
import { Link, createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { useAppForm, validationLogic } from "@/components/forms/form"
import { AuthHeading } from "@/components/layout/auth-heading"
import { FieldGroup } from "@/components/ui/field"
import { authClient, errorMessage } from "@/lib/auth-client"
import { email } from "@/lib/schemas"

export const Route = createFileRoute("/_auth/forgot-password")({
  head: () => ({ meta: [{ title: "Reset your password" }] }),
  component: ForgotPassword,
})

function ForgotPassword() {
  const [error, setError] = useState<string>()
  const [sentTo, setSentTo] = useState<string>()
  const form = useAppForm({
    defaultValues: { email: "" },
    validationLogic,
    validators: { onDynamic: z.object({ email }) },
    onSubmit: async ({ value }) => {
      setError(undefined)
      const result = await authClient.requestPasswordReset({
        email: value.email,
        redirectTo: "/reset-password",
      })
      if (result.error) return setError(errorMessage(result.error))
      setSentTo(value.email)
    },
  })

  if (sentTo) {
    return (
      <AuthHeading title="Check your email">
        If {sentTo} has an account, we've sent it a link to choose a new
        password. <Link to="/sign-in">Back to sign in</Link>
      </AuthHeading>
    )
  }

  return (
    <>
      <AuthHeading title="Reset your password">
        We'll email you a link to choose a new one.
      </AuthHeading>
      <form.AppForm>
        <form.Form error={error} className="px-4 sm:px-0">
          <FieldGroup>
            <form.AppField name="email">
              {(field) => (
                <field.TextField
                  label="Email"
                  type="email"
                  autoComplete="email"
                />
              )}
            </form.AppField>
            <form.SubmitButton size="lg">Send link</form.SubmitButton>
          </FieldGroup>
        </form.Form>
      </form.AppForm>
    </>
  )
}
