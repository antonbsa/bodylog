import { cn } from "@/lib/utils"

/** A decorative placeholder block for content that is still loading; size it with utilities. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block animate-pulse rounded-md bg-muted motion-reduce:animate-none",
        className,
      )}
      data-slot="skeleton"
    />
  )
}
