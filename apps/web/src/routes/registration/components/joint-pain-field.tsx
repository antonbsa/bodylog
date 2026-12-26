import { useState } from "react"
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"

import { Button } from "@/components/ui/button"
import { FieldDescription, FieldHeading, FieldRow } from "@/components/ui/field"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { MetricIcon } from "@/components/metric-icon"
import { Reveal } from "@/components/reveal"
import { cn } from "@/lib/utils"
import { JOINT_KEYS } from "@domain/joints"
import { useLanguage } from "@/hooks/use-language"
import type { JointPain, JointPainInput } from "@contracts/measurements"
import {
  pickedJoints,
  withJointPain,
  withJointPicked,
} from "@/lib/measurement-form"
import {
  ScaleField,
  type ScaleOption,
} from "@/routes/registration/components/scale-field"

const LEVEL_OPTIONS: ScaleOption[] = [1, 2, 3, 4, 5].map((value) => ({
  label: String(value),
  value,
}))

type JointPainFieldProps = {
  onChange: (jointPain: JointPainInput) => void
  /** The previous record's levels, for the "previous" hint. */
  previous: JointPain | undefined
  value: JointPainInput
}

/** Joint pain: a sheet picks any number of joints, and each picked joint gets its own 1–5 scale (ADR 0058). */
export function JointPainField({
  onChange,
  previous,
  value,
}: JointPainFieldProps) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const picked = pickedJoints(value)

  return (
    <FieldRow>
      <div className="flex min-h-control items-center justify-between gap-3">
        <FieldHeading>
          <span className="flex items-baseline gap-2 text-base font-medium text-foreground">
            <MetricIcon metric="jointPain" />
            {t("settings.fields.field.jointPain")}
          </span>
          <FieldDescription>{t("entry.caption.jointPain")}</FieldDescription>
        </FieldHeading>
        <Sheet onOpenChange={setOpen} open={open} wide="dialog">
          <SheetTrigger asChild>
            <Button
              aria-haspopup="dialog"
              aria-label={t("entry.joint.choose")}
              type="button"
              variant="secondary"
            >
              {picked.length > 0 ? (
                <PencilSimple aria-hidden size={18} />
              ) : (
                <Plus aria-hidden size={18} />
              )}
              {picked.length > 0 ? t("common.edit") : t("common.add")}
            </Button>
          </SheetTrigger>
          <SheetContent aria-describedby={undefined}>
            <SheetTitle>{t("entry.joint.sheetTitle")}</SheetTitle>
            <div
              aria-label={t("entry.joint.sheetTitle")}
              className="grid grid-cols-2 gap-2"
              role="group"
            >
              {JOINT_KEYS.map((joint) => {
                const isPicked = joint in value

                return (
                  <Button
                    aria-checked={isPicked}
                    className={cn(
                      "px-2 text-sm",
                      // Sided joints pair up left and right on one row; neck and lower back take a row each.
                      !/(Left|Right)$/.test(joint) && "col-span-2",
                    )}
                    key={joint}
                    onClick={() =>
                      onChange(withJointPicked(value, joint, !isPicked))
                    }
                    role="checkbox"
                    type="button"
                    variant={isPicked ? "primary" : "secondary"}
                  >
                    {t(`joint.${joint}`)}
                  </Button>
                )
              })}
            </div>
            <SheetFooter>
              <SheetClose asChild>
                <Button type="button">{t("common.done")}</Button>
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>
      {/* The joints read as one field, so they skip the rule and padding between separate fields. */}
      {JOINT_KEYS.map((joint) => (
        <Reveal key={joint} open={joint in value}>
          <div className="pt-2">
            <ScaleField
              className="py-0 [&_[data-slot=field-label]]:text-sm"
              endLabels={{
                high: t("entry.joint.strong"),
                low: t("entry.joint.mild"),
              }}
              hint={
                previous?.[joint] != null
                  ? t("entry.previous", { value: previous[joint] })
                  : ""
              }
              id={`joint-pain-${joint}`}
              label={t(`joint.${joint}`)}
              onChange={(level) => onChange(withJointPain(value, joint, level))}
              options={LEVEL_OPTIONS}
              value={value[joint] ?? null}
            />
          </div>
        </Reveal>
      ))}
    </FieldRow>
  )
}
