import { useState } from "react"
import { Link, useRouter } from "@tanstack/react-router"
import {
  BuildingsIcon,
  CaretUpDownIcon,
  ChartBarIcon,
  ClockCounterClockwiseIcon,
  CreditCardIcon,
  GearIcon,
  HouseIcon,
  PlusIcon,
  SignOutIcon,
  UserListIcon,
  UsersIcon,
} from "@phosphor-icons/react"
import { toast } from "sonner"
import { CreateTeamDialog } from "@/components/create-team-dialog"
import { UserAvatar } from "@/components/user-avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { getPlan } from "@/config/plans"
import { authClient, errorMessage } from "@/lib/auth-client"
import type { getAppContext } from "@/server/app"

type App = Awaited<ReturnType<typeof getAppContext>>

const teamLinks = [
  { to: "/dashboard", label: "Overview", icon: HouseIcon },
  { to: "/dashboard/team", label: "Team", icon: UsersIcon },
  { to: "/dashboard/billing", label: "Billing", icon: CreditCardIcon },
  {
    to: "/dashboard/activity",
    label: "Activity",
    icon: ClockCounterClockwiseIcon,
  },
] as const

const adminLinks = [
  { to: "/admin", label: "Stats", icon: ChartBarIcon },
  { to: "/admin/users", label: "Users", icon: UserListIcon },
  { to: "/admin/teams", label: "Teams", icon: BuildingsIcon },
] as const

export function AppSidebar({ app }: { app: App }) {
  return (
    <Sidebar>
      <SidebarHeader>
        <TeamSwitcher app={app} />
      </SidebarHeader>
      <SidebarContent>
        <NavGroup links={teamLinks} />
        {app.user.isAdmin && <NavGroup label="Admin" links={adminLinks} />}
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={app.user} />
      </SidebarFooter>
    </Sidebar>
  )
}

function NavGroup({
  label,
  links,
}: {
  label?: string
  links: typeof teamLinks | typeof adminLinks
}) {
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarGroup>
      {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {links.map(({ to, label: text, icon: Icon }) => (
            <SidebarMenuItem key={to}>
              <Link
                to={to}
                activeOptions={{
                  exact: to === "/dashboard" || to === "/admin",
                }}
                onClick={() => setOpenMobile(false)}
              >
                {({ isActive }) => (
                  <SidebarMenuButton asChild isActive={isActive}>
                    <span>
                      <Icon />
                      {text}
                    </span>
                  </SidebarMenuButton>
                )}
              </Link>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

function TeamSwitcher({ app }: { app: App }) {
  const router = useRouter()
  const [creating, setCreating] = useState(false)
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg">
              <div className="grid flex-1 text-left">
                <span className="truncate font-medium">
                  {app.organization.name}
                </span>
                <span className="truncate text-muted-foreground">
                  {getPlan(app.planId).name} plan
                </span>
              </div>
              <CaretUpDownIcon />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="start">
            <DropdownMenuLabel>Teams</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={app.organization.id}
              onValueChange={async (organizationId) => {
                const { error } = await authClient.organization.setActive({
                  organizationId,
                })
                if (error) return toast.error(errorMessage(error))
                await router.invalidate()
              }}
            >
              {app.organizations.map((org) => (
                <DropdownMenuRadioItem key={org.id} value={org.id}>
                  <span className="truncate">{org.name}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setCreating(true)}>
              <PlusIcon /> New team
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <CreateTeamDialog open={creating} onOpenChange={setCreating} />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function UserMenu({ user }: { user: App["user"] }) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg">
              <UserAvatar user={user} />
              <div className="grid flex-1 text-left">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-muted-foreground">
                  {user.email}
                </span>
              </div>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="start" side="top">
            <DropdownMenuItem asChild>
              <Link to="/dashboard/settings">
                <GearIcon /> Account settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={async () => {
                const { error } = await authClient.signOut()
                if (error) return toast.error(errorMessage(error))
                window.location.assign("/")
              }}
            >
              <SignOutIcon /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
