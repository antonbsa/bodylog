import { IconButton } from "@/components/ui/icon-button"
import { CopyIcon } from "@/routes/settings/components/copy-icon"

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
      <CopyIcon copied={copied} />
    </IconButton>
  )
}
