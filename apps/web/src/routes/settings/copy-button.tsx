import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { Copy } from "@phosphor-icons/react/dist/csr/Copy"

import { cn } from "@/lib/utils"

type CopyButtonProps = {
  className?: string
  copied: boolean
  label: string
  onCopy: () => void
}

/** A 44px icon button beside a copyable value. */
export function CopyButton({
  className,
  copied,
  label,
  onCopy,
}: CopyButtonProps) {
  return (
    <button
      aria-label={label}
      className={cn(
        "grid size-tap shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
      onClick={onCopy}
      type="button"
    >
      {copied ? (
        <Check aria-hidden size={20} />
      ) : (
        <Copy aria-hidden size={20} />
      )}
    </button>
  )
}
