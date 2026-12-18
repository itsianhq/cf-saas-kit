import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { authClient, errorMessage } from "@/lib/auth-client"

export function ImpersonationBanner({ name }: { name: string }) {
  return (
    <div
      role="status"
      className="flex items-center justify-between gap-4 bg-primary px-4 py-2 text-sm text-primary-foreground"
    >
      You're viewing the app as {name}.
      <Button
        size="sm"
        variant="secondary"
        onClick={async () => {
          const { error } = await authClient.admin.stopImpersonating()
          if (error) return toast.error(errorMessage(error))
          // A full load, so nothing from the other account stays in memory.
          window.location.assign("/admin/users")
        }}
      >
        Stop
      </Button>
    </div>
  )
}
