import { useState } from "react"
import { Link, createFileRoute, useRouter } from "@tanstack/react-router"
import { z } from "zod"
import { useAppForm, validationLogic } from "@/components/forms/form"
import { AuthHeading } from "@/components/layout/auth-heading"
import { FieldGroup } from "@/components/ui/field"
import { authClient, errorMessage } from "@/lib/auth-client"
import { email, name, newPassword } from "@/lib/schemas"

export const Route = createFileRoute("/_auth/sign-up")({
  head: () => ({ meta: [{ title: "Create an account" }] }),
  component: SignUp,
})

function SignUp() {
  const router = useRouter()
  const search = Route.useSearch()
  const [error, setError] = useState<string>()
  const form = useAppForm({
    defaultValues: { name: "", email: "", password: "" },
    validationLogic,
    validators: {
      onDynamic: z.object({ name, email, password: newPassword }),
    },
    onSubmit: async ({ value }) => {
      setError(undefined)
      const result = await authClient.signUp.email(value)
      if (result.error) return setError(errorMessage(result.error))
      await router.navigate({ href: search.redirect ?? "/dashboard" })
    },
  })

  return (
    <>
      <AuthHeading title="Create an account">
        Already have one?{" "}
        <Link to="/sign-in" search={search}>
          Sign in
        </Link>
      </AuthHeading>
      <form.AppForm>
        <form.Form error={error} className="px-4 sm:px-0">
          <FieldGroup>
            <form.AppField name="name">
              {(field) => <field.TextField label="Name" autoComplete="name" />}
            </form.AppField>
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
                  autoComplete="new-password"
                  description="At least 8 characters."
                />
              )}
            </form.AppField>
            <form.SubmitButton size="lg">Create account</form.SubmitButton>
          </FieldGroup>
        </form.Form>
      </form.AppForm>
    </>
  )
}
