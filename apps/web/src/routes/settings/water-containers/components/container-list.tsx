import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"

import { useLanguage } from "@/hooks/use-language"
import { formatDisplayNumber } from "@/lib/number-format"
import { cn } from "@/lib/utils"
import { sortByCapacity } from "@/lib/water-containers"
import { settingsRowClass } from "@/routes/settings/components/settings-row"
import type { WaterContainer } from "@contracts/water"
import { WATER_CONTAINERS_MAX } from "@domain/water"

/** The rows of the containers screen: each container by capacity, then Add while there is room for another. */
export function ContainerList({
  containers,
  disabled,
  onAdd,
  onEdit,
}: {
  containers: readonly WaterContainer[]
  disabled: boolean
  onAdd: () => void
  onEdit: (container: WaterContainer) => void
}) {
  const { language, t } = useLanguage()

  return (
    <>
      {sortByCapacity(containers).map((container) => (
        <button
          className={settingsRowClass}
          disabled={disabled}
          key={container.id}
          onClick={() => onEdit(container)}
          type="button"
        >
          <span className="min-w-0 truncate">{container.name}</span>
          <span className="flex flex-none items-center gap-1 text-muted-foreground tabular-nums">
            {formatDisplayNumber(language, container.capacityMl)} ml
            <CaretRight aria-hidden size={20} weight="bold" />
          </span>
        </button>
      ))}
      {containers.length < WATER_CONTAINERS_MAX ? (
        <button
          className={cn(settingsRowClass, "text-primary")}
          disabled={disabled}
          onClick={onAdd}
          type="button"
        >
          {t("settings.water.containerAdd")}
        </button>
      ) : null}
    </>
  )
}
