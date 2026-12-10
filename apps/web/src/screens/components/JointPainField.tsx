import { useState } from "react"
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"

import { Button } from "@/components/ui/button"
import { FieldDescription } from "@/components/ui/field"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import {
  JOINT_KEYS,
  JOINT_LABELS,
  JOINT_PAIN_LABEL,
} from "../../../../../domain/joints"
import type {
  JointKey,
  JointPain,
  JointPainInput,
} from "../../../../../contracts/measurements"
import {
  pickedJoints,
  withJointPain,
  withJointPicked,
} from "../../utils/measurement-form"
import { ScaleField, type ScaleOption } from "./ScaleField"

const SHEET_TITLE = "Articulações com dor"

const LEVEL_OPTIONS: ScaleOption[] = [1, 2, 3, 4, 5].map((value) => ({
  label: String(value),
  value,
}))

type JointPainFieldProps = {
  onChange: (jointPain: JointPainInput) => void
  /** The previous record's levels, for the "anterior" hint. */
  previous: JointPain | undefined
  value: JointPainInput
}

/** "Dor articular": a sheet picks any number of joints, and each picked joint gets its own 1–5 scale (ADR 0058). */
export function JointPainField({
  onChange,
  previous,
  value,
}: JointPainFieldProps) {
  const [open, setOpen] = useState(false)
  const picked = pickedJoints(value)

  return (
    <div className="flex flex-col py-2 not-first:border-t not-first:border-border">
      <div className="flex min-h-control items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="text-base font-medium text-foreground">
            {JOINT_PAIN_LABEL}
          </span>
          <FieldDescription>últimas 24h</FieldDescription>
        </div>
        <Sheet onOpenChange={setOpen} open={open}>
          <SheetTrigger asChild>
            <Button
              aria-haspopup="dialog"
              aria-label="Escolher articulações"
              type="button"
              variant="secondary"
            >
              {picked.length > 0 ? (
                <PencilSimple aria-hidden size={18} />
              ) : (
                <Plus aria-hidden size={18} />
              )}
              {picked.length > 0 ? "Editar" : "Adicionar"}
            </Button>
          </SheetTrigger>
          <SheetContent aria-describedby={undefined}>
            <SheetTitle>{SHEET_TITLE}</SheetTitle>
            <div
              aria-label={SHEET_TITLE}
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
                    {JOINT_LABELS[joint]}
                  </Button>
                )
              })}
            </div>
            <SheetClose asChild>
              <Button type="button">Pronto</Button>
            </SheetClose>
          </SheetContent>
        </Sheet>
      </div>
      {picked.length > 0 ? (
        // The joints read as one field, so they skip the rule and padding between separate fields.
        <div className="mt-2 flex flex-col gap-2">
          {picked.map((joint: JointKey) => (
            <ScaleField
              className="py-0 not-first:border-t-0 [&_[data-slot=field-label]]:text-sm"
              endLabels={{ high: "Forte", low: "Leve" }}
              hint={
                previous?.[joint] != null ? `anterior: ${previous[joint]}` : ""
              }
              id={`joint-pain-${joint}`}
              key={joint}
              label={JOINT_LABELS[joint]}
              onChange={(level) => onChange(withJointPain(value, joint, level))}
              options={LEVEL_OPTIONS}
              value={value[joint] ?? null}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
