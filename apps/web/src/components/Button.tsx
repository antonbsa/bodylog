import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react"
import { Button as RadixButton, Spinner } from "@radix-ui/themes"

type ButtonVariant = "primary" | "secondary" | "danger"
type ButtonSize = "default" | "compact"

type RadixButtonProps = ComponentPropsWithoutRef<typeof RadixButton>

type ButtonProps = Omit<RadixButtonProps, "color" | "size" | "variant"> & {
  busy?: boolean
  busyLabel?: string
  fullWidth?: boolean
  size?: ButtonSize
  variant?: ButtonVariant
}

const VARIANT_PROPS: Record<
  ButtonVariant,
  Pick<RadixButtonProps, "color" | "variant">
> = {
  danger: { color: "red", variant: "soft" },
  primary: { color: "green", variant: "solid" },
  secondary: { color: "gray", variant: "soft" },
}

const SIZE_PROPS: Record<ButtonSize, RadixButtonProps["size"]> = {
  compact: "1",
  default: "2",
}

/** Shows `busyLabel` after a spinner while `busy`; both labels stay in one grid cell so the width is the wider of the two. */
export function BusyLabel({
  busy,
  busyLabel,
  children,
}: {
  busy: boolean
  busyLabel: string
  children: ReactNode
}) {
  return (
    <span className="busy-label">
      <span
        className="busy-label__idle"
        style={{ visibility: busy ? "hidden" : "visible" }}
      >
        {children}
      </span>
      <span
        className="busy-label__busy"
        style={{ visibility: busy ? "visible" : "hidden" }}
      >
        <Spinner aria-hidden="true" />
        {busyLabel}
      </span>
    </span>
  )
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      busy = false,
      busyLabel,
      children,
      fullWidth = false,
      size = "default",
      style,
      variant = "primary",
      ...props
    },
    ref,
  ) {
    return (
      <RadixButton
        {...VARIANT_PROPS[variant]}
        {...props}
        radius="large"
        ref={ref}
        size={SIZE_PROPS[size]}
        style={fullWidth ? { ...style, width: "100%" } : style}
      >
        {busyLabel === undefined ? (
          children
        ) : (
          <BusyLabel busy={busy} busyLabel={busyLabel}>
            {children}
          </BusyLabel>
        )}
      </RadixButton>
    )
  },
)
