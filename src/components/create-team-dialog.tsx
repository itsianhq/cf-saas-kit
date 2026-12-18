import { useState } from "react"
import { useRouter } from "@tanstack/react-router"
import { z } from "zod"
import { useAppForm, validationLogic } from "@/components/forms/form"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { authClient, errorMessage } from "@/lib/auth-client"
import { name } from "@/lib/schemas"

export function CreateTeamDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [error, setError] = useState<string>()
  const form = useAppForm({
    defaultValues: { name: "" },
    validationLogic,
    validators: { onDynamic: z.object({ name }) },
    onSubmit: async ({ value, formApi }) => {
      setError(undefined)
      // Creating a team also makes it the active one.
      const result = await authClient.organization.create({
        name: value.name.trim(),
        slug: crypto.randomUUID(),
      })
      if (result.error) return setError(errorMessage(result.error))
      await router.invalidate()
      formApi.reset()
      onOpenChange(false)
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New team</DialogTitle>
          <DialogDescription>
            Each team has its own members and subscription.
          </DialogDescription>
        </DialogHeader>
        <form.AppForm>
          <form.Form error={error}>
            <FieldGroup>
              <form.AppField name="name">
                {(field) => (
                  <field.TextField label="Team name" autoComplete="off" />
                )}
              </form.AppField>
              <form.SubmitButton>Create team</form.SubmitButton>
            </FieldGroup>
          </form.Form>
        </form.AppForm>
      </DialogContent>
    </Dialog>
  )
}
