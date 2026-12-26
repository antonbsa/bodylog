import { useLanguage } from "@/hooks/use-language"
import type { EventMetric } from "@/lib/event-bars"
import { getEventTones } from "@/lib/event-tones"
import { cn } from "@/lib/utils"

/** What the tones mean; a flag has one tone, so it needs none. */
export function EventLegend({
  className,
  metric,
}: {
  className?: string
  metric: EventMetric
}) {
  const { t } = useLanguage()
  const swatches = getEventTones(metric.maxLevel).map(({ background }) => (
    <i
      className={`inline-block size-2 rounded-full ${background}`}
      key={background}
    />
  ))

  if (metric.key === "jointPain") {
    return (
      <div
        className={cn(
          "flex items-center gap-1 text-xs text-muted-foreground",
          className,
        )}
      >
        <span className="mr-1">{t("entry.joint.mild")}</span>
        {swatches}
        <span className="ml-1">{t("entry.joint.strong")}</span>
      </div>
    )
  }

  if (metric.key === "alcohol") {
    const labels = [
      t("entry.alcohol.low"),
      t("entry.alcohol.moderate"),
      t("entry.alcohol.high"),
    ]

    return (
      <div
        className={cn(
          "flex items-center gap-4 text-xs text-muted-foreground",
          className,
        )}
      >
        {labels.map((label, index) => (
          <span className="flex items-center gap-2" key={label}>
            {swatches[index]}
            {label}
          </span>
        ))}
      </div>
    )
  }

  return null
}
