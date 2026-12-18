export function AuthHeading({
  title,
  children,
}: {
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="mb-6 grid gap-1 px-4 sm:px-0">
      <h1 className="text-lg font-medium tracking-tight">{title}</h1>
      {children && (
        <p className="text-sm text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4">
          {children}
        </p>
      )}
    </div>
  )
}
