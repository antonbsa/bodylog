import type { ReactNode } from "react"

export const authTitleClass =
  "text-3xl font-bold tracking-tight text-foreground"
export const linkClass = "text-primary underline underline-offset-2"

/** The page frame Login, Privacy and 404 share: a column that scrolls on its own and centers when short. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-0 w-full max-w-form flex-1 flex-col overflow-y-auto px-gutter py-8">
      {/* my-auto centers short pages without clipping the top of a long one, which justify-center would. */}
      <div className="my-auto">{children}</div>
    </main>
  )
}

export function Eyebrow() {
  return <p className="text-sm font-bold text-primary">BodyLog</p>
}
