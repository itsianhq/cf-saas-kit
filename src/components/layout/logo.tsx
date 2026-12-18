import { Link } from "@tanstack/react-router"
import { StackIcon } from "@phosphor-icons/react"
import { site } from "@/config/site"

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-sm font-medium">
      <StackIcon weight="fill" className="size-4 text-primary" />
      {site.name}
    </Link>
  )
}
