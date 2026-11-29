/** A decorative placeholder block for content that is still loading; size it with a class. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={className ? `skeleton ${className}` : "skeleton"}
    />
  )
}
