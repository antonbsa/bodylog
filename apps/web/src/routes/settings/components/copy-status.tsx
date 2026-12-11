import { cn } from "@/lib/utils"

type CopyStatusProps = {
  copiedText: string
  failedText: string
  isFading: boolean
  status: "copied" | "failed" | null
}

/** Copy feedback that stays inside its own dialog or card; it holds one line even when empty, so it never moves what is below. */
export function CopyStatus({
  copiedText,
  failedText,
  isFading,
  status,
}: CopyStatusProps) {
  return (
    <div className="min-h-6 text-sm">
      <p
        className={cn(
          status === "failed"
            ? "text-destructive"
            : "text-muted-foreground transition-opacity duration-300 motion-reduce:transition-none",
          isFading && status !== "failed" && "opacity-0",
        )}
        role="status"
      >
        {status === "copied" && copiedText}
        {status === "failed" && failedText}
      </p>
    </div>
  )
}
