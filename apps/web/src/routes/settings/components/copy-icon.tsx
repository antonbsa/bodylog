import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { Copy } from "@phosphor-icons/react/dist/csr/Copy"

import { cn } from "@/lib/utils"

const iconClass = "col-start-1 row-start-1"

/** The copy icon: it turns into a check when `copied`, and fades back when that ends. */
export function CopyIcon({ copied }: { copied: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="grid flex-none"
      data-copied={copied ? "" : undefined}
      data-slot="copy-icon"
    >
      <Copy
        className={cn(
          iconClass,
          copied
            ? "opacity-0 duration-200 animate-out fade-out-0 spin-out-90"
            : "transition-opacity delay-150 duration-150",
        )}
        size={20}
      />
      <Check
        className={cn(
          iconClass,
          copied
            ? "duration-200 animate-in fade-in-0 -spin-in-90"
            : "opacity-0 transition-opacity duration-150",
        )}
        size={20}
      />
    </span>
  )
}
