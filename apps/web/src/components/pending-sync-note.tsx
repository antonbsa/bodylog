import { CloudArrowUp } from "@phosphor-icons/react/dist/csr/CloudArrowUp"

import { useLanguage } from "@/hooks/use-language"
import { cn } from "@/lib/utils"

/** Marks weekly averages that don't include a change still waiting to sync. */
export function PendingSyncNote({ className }: { className?: string }) {
  const { t } = useLanguage()

  return (
    <p
      className={cn(
        "flex items-center gap-1.5 text-xs text-muted-foreground",
        className,
      )}
      data-slot="pending-sync-note"
    >
      <CloudArrowUp aria-hidden size={14} />
      {t("sync.updatesWhenSynced")}
    </p>
  )
}
