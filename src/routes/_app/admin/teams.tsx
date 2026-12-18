import { useCallback } from "react"
import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import { ListControls } from "@/components/admin/list-controls"
import type { ListSearch } from "@/components/admin/list-controls"
import { Page } from "@/components/layout/page"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getPlan } from "@/config/plans"
import { formatDate } from "@/lib/format"
import { listSearch } from "@/lib/schemas"
import { listOrganizations } from "@/server/admin"

export const Route = createFileRoute("/_app/admin/teams")({
  validateSearch: listSearch,
  search: { middlewares: [stripSearchParams({ q: "", page: 1 })] },
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => listOrganizations({ data: deps }),
  head: () => ({ meta: [{ title: "Teams" }] }),
  component: Teams,
})

const statusNote: Record<string, string> = {
  trialing: "trial",
  past_due: "payment failed",
}

function Teams() {
  const { rows, total, pageCount } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onChange = useCallback(
    (next: ListSearch) => void navigate({ search: next, replace: true }),
    [navigate]
  )
  return (
    <Page title="Teams" description={`${total} in total`}>
      <ListControls
        search={search}
        pageCount={pageCount}
        label="Search by name"
        onChange={onChange}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Team</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Members</TableHead>
              <TableHead>Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((team) => (
              <TableRow key={team.id}>
                <TableCell className="font-medium">{team.name}</TableCell>
                <TableCell>
                  {getPlan(team.planId).name}
                  {team.status && statusNote[team.status] && (
                    <span className="text-muted-foreground">
                      {" "}
                      ({statusNote[team.status]})
                    </span>
                  )}
                </TableCell>
                <TableCell className="tabular-nums">
                  {team.memberCount}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDate(team.createdAt)}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-8 text-center text-muted-foreground"
                >
                  No team matches "{search.q}".
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </ListControls>
    </Page>
  )
}
