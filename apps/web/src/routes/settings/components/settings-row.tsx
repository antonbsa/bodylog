import type { ComponentProps, ReactNode } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import { Link } from "react-router"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { SectionTitle } from "@/components/section-title"

/** A 48px row: label (with an optional note under it) on the left, value or control on the right. */
export const settingsRowClass =
  "flex min-h-control w-full items-center justify-between gap-3 rounded-none py-2 text-left text-base outline-none select-none touch-callout-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset disabled:text-muted-foreground"

/** A group title (16px above, 8px below) and its card of rows. */
export function SettingsSection({
  children,
  className,
  id,
  title,
}: {
  children: ReactNode
  className?: string
  id: string
  title: string
}) {
  return (
    <>
      <SectionTitle id={id}>{title}</SectionTitle>
      <Card
        aria-labelledby={id}
        className={cn("divide-y divide-border", className)}
        role="region"
      >
        {children}
      </Card>
    </>
  )
}

/** A row label with an optional 12px note under it. */
export function SettingsRowText({
  children,
  note,
}: {
  children: ReactNode
  note?: ReactNode
}) {
  return (
    <span className="grid min-w-0 flex-1 gap-1">
      <span>{children}</span>
      {note ? (
        <span className="text-xs text-muted-foreground">{note}</span>
      ) : null}
    </span>
  )
}

const toneClass = {
  default: "",
  primary: "text-primary",
  destructive: "text-destructive",
}

type SettingsRowProps = {
  caret?: boolean
  label: ReactNode
  note?: ReactNode
  tone?: keyof typeof toneClass
  value?: ReactNode
} & (
  | (Omit<ComponentProps<"button">, "children" | "type" | "value"> & {
      to?: never
    })
  | Omit<ComponentProps<typeof Link>, "children">
)

/** A tappable settings row: a link when it has `to`, otherwise a button, which can be the trigger of a sheet or dialog. */
export function SettingsRow({
  caret = false,
  className,
  label,
  note,
  tone = "default",
  value,
  ...props
}: SettingsRowProps) {
  const rowClass = cn(
    settingsRowClass,
    "transition-opacity not-disabled:active:opacity-60",
    toneClass[tone],
    className,
  )
  const content = (
    <>
      {note ? <SettingsRowText note={note}>{label}</SettingsRowText> : label}
      {value !== undefined || caret ? (
        <span className="flex min-w-0 items-center gap-1 text-muted-foreground tabular-nums">
          {value}
          {caret ? (
            <CaretRight
              aria-hidden
              className="flex-none"
              size={20}
              weight="bold"
            />
          ) : null}
        </span>
      ) : null}
    </>
  )

  return props.to === undefined ? (
    // eslint-disable-next-line no-restricted-syntax -- SettingsRow is the shared button for Settings rows
    <button {...props} className={rowClass} type="button">
      {content}
    </button>
  ) : (
    <Link {...props} className={rowClass}>
      {content}
    </Link>
  )
}
