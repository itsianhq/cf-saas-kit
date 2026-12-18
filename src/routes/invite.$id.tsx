import { useState } from "react"
import { Link, createFileRoute, useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { AuthHeading } from "@/components/layout/auth-heading"
import { Logo } from "@/components/layout/logo"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { authClient, errorMessage } from "@/lib/auth-client"
import { getInvitation } from "@/server/invitations"

export const Route = createFileRoute("/invite/$id")({
  head: () => ({
    meta: [
      { title: "Join a team" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  loader: ({ params }) => getInvitation({ data: params.id }),
  component: Invite,
})

function Invite() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-16 items-center px-4 md:px-8">
        <Logo />
      </header>
      <main className="mx-auto flex w-full max-w-xs flex-1 flex-col justify-center px-4 pb-32 sm:px-0">
        <InviteContent />
      </main>
    </div>
  )
}

function InviteContent() {
  const { id } = Route.useParams()
  const { invitation, viewerEmail } = Route.useLoaderData()
  const router = useRouter()
  const [pending, setPending] = useState(false)

  if (!invitation) {
    return (
      <AuthHeading title="This invitation isn't valid anymore">
        It may have expired or been canceled. Ask for a new one.
      </AuthHeading>
    )
  }

  const heading = `Join ${invitation.organizationName}`

  if (!viewerEmail) {
    const search = { redirect: `/invite/${id}` }
    return (
      <>
        <AuthHeading title={heading}>
          Use {invitation.email} to sign in or create your account.
        </AuthHeading>
        <div className="grid gap-2">
          <Button asChild size="lg">
            <Link to="/sign-up" search={search}>
              Create an account
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/sign-in" search={search}>
              Sign in
            </Link>
          </Button>
        </div>
      </>
    )
  }

  if (viewerEmail.toLowerCase() !== invitation.email.toLowerCase()) {
    return (
      <>
        <AuthHeading title="This invitation is for someone else">
          It was sent to {invitation.email}, and you're signed in as{" "}
          {viewerEmail}.
        </AuthHeading>
        <Button
          size="lg"
          variant="outline"
          onClick={async () => {
            const { error } = await authClient.signOut()
            if (error) return toast.error(errorMessage(error))
            await router.invalidate()
          }}
        >
          Sign out
        </Button>
      </>
    )
  }

  return (
    <>
      <AuthHeading title={heading}>
        {invitation.inviterName} invited you.
      </AuthHeading>
      <Button
        size="lg"
        disabled={pending}
        onClick={async () => {
          setPending(true)
          // Accepting also makes it the active team.
          const { error } = await authClient.organization.acceptInvitation({
            invitationId: id,
          })
          if (error) {
            setPending(false)
            return toast.error(errorMessage(error))
          }
          await router.navigate({ to: "/dashboard" })
        }}
      >
        {pending && <Spinner />}
        Join team
      </Button>
    </>
  )
}
