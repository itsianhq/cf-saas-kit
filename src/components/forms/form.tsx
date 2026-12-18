import {
  createFormHook,
  createFormHookContexts,
  revalidateLogic,
} from "@tanstack/react-form"
import { useHydrated } from "@tanstack/react-router"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useEarlyInput } from "@/hooks/use-early-input"

const { fieldContext, formContext, useFieldContext, useFormContext } =
  createFormHookContexts()

type TextFieldProps = Omit<
  React.ComponentProps<typeof Input>,
  "id" | "name" | "value" | "onChange" | "onBlur"
> & { label: string; description?: React.ReactNode }

function TextField({ label, description, ...props }: TextFieldProps) {
  const field = useFieldContext<string>()
  const { errors, isValid } = field.state.meta
  const input = useEarlyInput((value) => {
    if (value !== field.state.value) field.handleChange(value)
  })

  return (
    <Field data-invalid={!isValid}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <Input
        {...props}
        ref={input}
        id={field.name}
        name={field.name}
        value={field.state.value}
        aria-invalid={!isValid}
        aria-describedby={isValid ? undefined : `${field.name}-error`}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
      />
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError id={`${field.name}-error`} errors={errors} />
    </Field>
  )
}

function SelectField({
  label,
  options,
}: {
  label: string
  options: { value: string; label: string }[]
}) {
  const field = useFieldContext<string>()
  return (
    <Field>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <Select value={field.state.value} onValueChange={field.handleChange}>
        <SelectTrigger id={field.name}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

function SubmitButton({
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  const form = useFormContext()
  const hydrated = useHydrated()
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button type="submit" {...props} disabled={!hydrated || isSubmitting}>
          {isSubmitting && <Spinner />}
          {children}
        </Button>
      )}
    </form.Subscribe>
  )
}

/**
 * The `<form>` element. `post` matters: if someone submits before the page is
 * interactive, the browser won't put their password in the URL.
 */
function Form({
  error,
  children,
  ...props
}: Omit<React.ComponentProps<"form">, "onSubmit" | "method"> & {
  /** What the server said when the last submit failed. */
  error?: string
}) {
  const form = useFormContext()
  return (
    <form
      noValidate
      {...props}
      method="post"
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {children}
    </form>
  )
}

/**
 * `useAppForm` is TanStack Form with this kit's fields attached. Pass your Zod
 * schema as `validators: { onDynamic: schema }` along with `validationLogic`:
 * fields are checked on submit, then as the user fixes them.
 */
export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, SelectField },
  formComponents: { Form, SubmitButton },
})

export const validationLogic = revalidateLogic()
