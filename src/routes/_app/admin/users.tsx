import { useCallback, useState } from "react"
import {
  createFileRoute,
  stripSearchParams,
  useRouter,
} from "@tanstack/react-router"
import { DotsThreeIcon } from "@phosphor-icons/react"
import { toast } from "sonner"
import { ListControls } from "@/components/admin/list-controls"
import type { ListSearch } from "@/components/admin/list-controls"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Page } from "@/components/layout/page"
import { UserAvatar } from "@/components/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { authClient, errorMessage } from "@/lib/auth-client"
import { formatDate } from "@/lib/format"
import { listSearch } from "@/lib/schemas"
import { listUsers } from "@/server/admin"

export const Route = createFileRoute("/_app/admin/users")({
  validateSearch: listSearch,
  search: { middlewares: [stripSearchParams({ q: "", page: 1 })] },
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => listUsers({ data: deps }),
  head: () => ({ meta: [{ title: "Users" }] }),
  component: Users,
})

type User = Awaited<ReturnType<typeof listUsers>>["rows"][number]

function Users() {
  const { rows, total, pageCount } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onChange = useCallback(
    (next: ListSearch) => void navigate({ search: next, replace: true }),
    [navigate]
  )
  return (
    <Page title="Users" description={`${total} in total`}>
      <ListControls
        search={search}
        pageCount={pageCount}
        label="Search by name or email"
        onChange={onChange}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((user) => (
              <UserRow key={user.id} user={user} />
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-8 text-center text-muted-foreground"
                >
                  No one matches "{search.q}".
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </ListControls>
    </Page>
  )
}

function UserRow({ user }: { user: User }) {
  const { app } = Route.useRouteContext()
  const router = useRouter()
  const [dialog, setDialog] = useState<"ban" | "delete">()
  const [reason, setReason] = useState("")
  const isAdmin = user.role?.split(",").includes("admin") ?? false

  async function run(
    action: Promise<{ error: { message?: string; status?: number } | null }>,
    success: string
  ) {
    const { error } = await action
    if (error) {
      toast.error(errorMessage(error))
      return false
    }
    toast.success(success)
    await router.invalidate()
    return true
  }

  const userId = user.id
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <UserAvatar user={user} />
          <div className="grid">
            <span className="font-medium">{user.name}</span>
            <span className="text-muted-foreground">{user.email}</span>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex gap-1">
          {isAdmin && <Badge>Admin</Badge>}
          {user.banned && <Badge variant="destructive">Banned</Badge>}
          {!isAdmin && !user.banned && <Badge variant="outline">Active</Badge>}
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground">
        {formatDate(user.createdAt)}
      </TableCell>
      <TableCell className="text-right">
        {user.id !== app.user.id && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Actions for ${user.name}`}
              >
                <DotsThreeIcon weight="bold" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {!isAdmin && !user.banned && (
                <DropdownMenuItem
                  onSelect={async () => {
                    const { error } = await authClient.admin.impersonateUser({
                      userId,
                    })
                    if (error) return toast.error(errorMessage(error))
                    window.location.assign("/dashboard")
                  }}
                >
                  View as this user
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onSelect={() =>
                  void run(
                    authClient.admin.setRole({
                      userId,
                      role: isAdmin ? "user" : "admin",
                    }),
                    isAdmin ? "Admin access removed" : "Admin access granted"
                  )
                }
              >
                {isAdmin ? "Remove admin" : "Make admin"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() =>
                  void run(
                    authClient.admin.revokeUserSessions({ userId }),
                    "Signed out everywhere"
                  )
                }
              >
                Sign out everywhere
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {user.banned ? (
                <DropdownMenuItem
                  onSelect={() =>
                    void run(
                      authClient.admin.unbanUser({ userId }),
                      "Ban lifted"
                    )
                  }
                >
                  Lift ban
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => setDialog("ban")}>
                  Ban
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setDialog("delete")}
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <ConfirmDialog
          open={dialog === "ban"}
          onOpenChange={(open) => setDialog(open ? "ban" : undefined)}
          title={`Ban ${user.name}?`}
          description="They're signed out and can't sign in again until you lift the ban."
          confirmLabel="Ban"
          onConfirm={() =>
            run(
              authClient.admin.banUser({
                userId,
                banReason: reason.trim() || undefined,
              }),
              "User banned"
            )
          }
        >
          <Field>
            <FieldLabel htmlFor={`reason-${userId}`}>
              Reason, only admins see it
            </FieldLabel>
            <Input
              id={`reason-${userId}`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
        </ConfirmDialog>
        <ConfirmDialog
          open={dialog === "delete"}
          onOpenChange={(open) => setDialog(open ? "delete" : undefined)}
          title={`Delete ${user.name}?`}
          description="Erases their account and any team that only they belong to. This can't be undone."
          confirmLabel="Delete"
          onConfirm={() =>
            run(authClient.admin.removeUser({ userId }), "User deleted")
          }
        />
      </TableCell>
    </TableRow>
  )
}
