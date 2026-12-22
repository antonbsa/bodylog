import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import { cn } from "@/lib/utils"

/** A failed load: the message with "Try again" under it. */
export function LoadError({
  className,
  message,
  onRetry,
}: {
  className?: string
  message: string
  onRetry: () => void
}) {
  const { t } = useLanguage()

  return (
    <div
      className={cn("grid justify-items-start gap-3 text-base", className)}
      role="alert"
    >
      <p>{message}</p>
      <Button onClick={onRetry} type="button" variant="secondary">
        {t("common.retry")}
      </Button>
    </div>
  )
}
