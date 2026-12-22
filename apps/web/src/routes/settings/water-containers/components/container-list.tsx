import { useLanguage } from "@/hooks/use-language"
import { formatDisplayNumber } from "@/lib/number-format"
import { sortByCapacity } from "@/lib/water-containers"
import { SettingsRow } from "@/routes/settings/components/settings-row"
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
        <SettingsRow
          caret
          disabled={disabled}
          key={container.id}
          // Grows into the free space, so a long name truncates instead of squeezing the capacity.
          label={
            <span className="min-w-0 flex-1 truncate">{container.name}</span>
          }
          onClick={() => onEdit(container)}
          value={`${formatDisplayNumber(language, container.capacityMl)} ml`}
        />
      ))}
      {containers.length < WATER_CONTAINERS_MAX ? (
        <SettingsRow
          disabled={disabled}
          label={t("settings.water.containerAdd")}
          onClick={onAdd}
          tone="primary"
        />
      ) : null}
    </>
  )
}
