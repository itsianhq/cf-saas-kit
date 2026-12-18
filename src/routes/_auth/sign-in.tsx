import { useState } from "react"
import { Link, createFileRoute, useRouter } from "@tanstack/react-router"
import { z } from "zod"
import { useAppForm, validationLogic } from "@/components/forms/form"
import { AuthHeading } from "@/components/layout/auth-heading"
import { FieldGroup } from "@/components/ui/field"
import { authClient, errorMessage } from "@/lib/auth-client"
import { currentPassword, email } from "@/lib/schemas"

export const Route = createFileRoute("/_auth/sign-in")({
  head: () => ({ meta: [{ title: "Sign in" }] }),
  component: SignIn,
})

function SignIn() {
  const router = useRouter()
  const search = Route.useSearch()
  const [error, setError] = useState<string>()
  const form = useAppForm({
    defaultValues: { email: "", password: "" },
    validationLogic,
    validators: {
      onDynamic: z.object({ email, password: currentPassword }),
    },
    onSubmit: async ({ value }) => {
      setError(undefined)
      const result = await authClient.signIn.email(value)
      if (result.error) return setError(errorMessage(result.error))
      await router.navigate({ href: search.redirect ?? "/dashboard" })
    },
  })

  return (
    <>
      <AuthHeading title="Sign in">
        New here?{" "}
        <Link to="/sign-up" search={search}>
          Create an account
        </Link>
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
            <form.AppField name="password">
              {(field) => (
                <field.TextField
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                />
              )}
            </form.AppField>
            <form.SubmitButton size="lg">Sign in</form.SubmitButton>
            <Link
              to="/forgot-password"
              className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
            >
              Forgot your password?
            </Link>
          </FieldGroup>
        </form.Form>
      </form.AppForm>
    </>
  )
}
