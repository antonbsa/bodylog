import type { ComponentType } from "react"
import { Fire } from "@phosphor-icons/react/dist/csr/Fire"
import { Flag } from "@phosphor-icons/react/dist/csr/Flag"
import { Lightning } from "@phosphor-icons/react/dist/csr/Lightning"
import { Moon } from "@phosphor-icons/react/dist/csr/Moon"
import { Note } from "@phosphor-icons/react/dist/csr/Note"
import { Smiley } from "@phosphor-icons/react/dist/csr/Smiley"
import { Thermometer } from "@phosphor-icons/react/dist/csr/Thermometer"
import { Wine } from "@phosphor-icons/react/dist/csr/Wine"

import {
  BathroomScale,
  BicepsFlexed,
  BodyFat,
  JointPain,
  WaistTape,
} from "@/components/metric-glyphs"
import { cn } from "@/lib/utils"
import type { OptionalMeasurementField } from "@contracts/auth"
import { isJointMetricKey, type JointMetricKey } from "@domain/joints"

type MeasurementField = OptionalMeasurementField | "weightKg"

const ICONS: Record<
  MeasurementField,
  ComponentType<{ "aria-hidden": true; className: string; size: string }>
> = {
  alcohol: Wine,
  bodyFatPercentage: BodyFat,
  disposition: Smiley,
  energy: Lightning,
  jointPain: JointPain,
  musclePercentage: BicepsFlexed,
  notes: Note,
  offProtocol: Flag,
  restingMetabolismKcal: Fire,
  sick: Thermometer,
  sleepHours: Moon,
  waistCm: WaistTape,
  weightKg: BathroomScale,
}

export type MetricIconKey = MeasurementField | JointMetricKey

/** The icon that identifies a measurement field, at the size of the text beside it; decorative, so the name always follows it in an `items-baseline` row. */
export function MetricIcon({
  className,
  metric,
}: {
  className?: string
  metric: MetricIconKey
}) {
  const Icon = ICONS[isJointMetricKey(metric) ? "jointPain" : metric]

  return (
    <Icon
      aria-hidden
      className={cn(
        "icon-on-capitals shrink-0 text-muted-foreground",
        className,
      )}
      data-metric-icon={metric}
      size="1em"
    />
  )
}
