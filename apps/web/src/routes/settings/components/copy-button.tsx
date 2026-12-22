import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { Copy } from "@phosphor-icons/react/dist/csr/Copy"

import { IconButton } from "@/components/ui/icon-button"

type CopyButtonProps = {
  className?: string
  copied: boolean
  label: string
  onCopy: () => void
}

/** An icon button beside a copyable value. */
export function CopyButton({
  className,
  copied,
  label,
  onCopy,
}: CopyButtonProps) {
  return (
    <IconButton aria-label={label} className={className} onClick={onCopy}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
    </IconButton>
  )
}
