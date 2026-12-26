import { CloudArrowUp } from "@phosphor-icons/react/dist/csr/CloudArrowUp"
import { Flag } from "@phosphor-icons/react/dist/csr/Flag"
import { Thermometer } from "@phosphor-icons/react/dist/csr/Thermometer"
import { Trash } from "@phosphor-icons/react/dist/csr/Trash"
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle"

import { useLanguage } from "@/hooks/use-language"
import type { MarkedMeasurement } from "@/lib/outbox-overlay"
import { cn } from "@/lib/utils"

export const FLAG_ICONS = { offProtocol: Flag, sick: Thermometer }

const PENDING_MARKS = {
  delete: { Icon: Trash, labelKey: "sync.pendingDelete" },
  failed: { Icon: WarningCircle, labelKey: "sync.failedMark" },
  save: { Icon: CloudArrowUp, labelKey: "sync.pendingSave" },
} as const

/** Shows that the day is a change from the outbox: waiting to sync, waiting to be deleted, or not synced. */
export function PendingMarkIcon({
  className,
  mark,
  size,
}: {
  className?: string
  mark: NonNullable<MarkedMeasurement["pending"]>
  size: number
}) {
  const { t } = useLanguage()
  const { Icon, labelKey } = PENDING_MARKS[mark]

  return (
    <span
      className={cn("inline-block align-middle", className)}
      data-slot="pending-mark"
      data-mark={mark}
      title={t(labelKey)}
    >
      <Icon aria-hidden size={size} />
      <span className="sr-only">{t(labelKey)}</span>
    </span>
  )
}
