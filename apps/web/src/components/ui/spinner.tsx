import { SpinnerIcon } from "@phosphor-icons/react/dist/csr/Spinner"

import { cn } from "@/lib/utils"

/** Decorative: callers keep the text beside it as the accessible name. */
function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <SpinnerIcon
      aria-hidden="true"
      className={cn(
        "size-4 animate-spin motion-reduce:animate-none",
        className,
      )}
      data-slot="spinner"
      {...props}
    />
  )
}

export { Spinner }
