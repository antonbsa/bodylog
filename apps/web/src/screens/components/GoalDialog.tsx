import { useState, type SubmitEvent } from "react"
import { X } from "@phosphor-icons/react/dist/csr/X"

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input, inputClass } from "@/components/ui/input"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { cn } from "@/lib/utils"

import type { GoalField } from "../../../../../domain/goal"
import type {
  Goal,
  GoalInput,
  GoalMetricValues,
  GoalType,
} from "../../../../../types/goals"
import { Button } from "../../components/Button"
import { MaskedNumberInput } from "../../components/MaskedNumberInput"
import { getTodayIsoDate } from "../../utils/date-format"
import {
  GOAL_PACE_HINTS,
  GOAL_PACE_OPTIONS,
  GOAL_RATE_FIELD,
  GOAL_TOLERANCE_FIELD,
  GOAL_TOLERANCE_HINT,
  GOAL_TYPE_OPTIONS,
  GOAL_WEIGHT_FIELD,
  SECONDARY_TARGETS,
  addSecondaryTarget,
  availableSecondaryTargets,
  emptyGoalForm,
  goalToForm,
  maintainBandHint,
  maskDeadlineInput,
  removeSecondaryTarget,
  setGoalType,
  setPaceChoice,
  validateGoalForm,
  type GoalFormState,
  type GoalPaceChoice,
} from "../../utils/goal-form"
import type { NumericFieldConfig } from "../../utils/measurement-form"

type GoalDialogProps = {
  goal: Goal | null
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (input: GoalInput) => void
  open: boolean
  /** The API's message for the last failed save, shown in the dialog because the modal hides the toast from screen readers. */
  saveError: string | null
  startReference: GoalMetricValues | null
}

/** Defines or edits the weight goal; mounted only while open, so each opening starts from the stored goal. */
export function GoalDialog({
  goal,
  isSaving,
  onOpenChange,
  onSave,
  open,
  saveError,
  startReference,
}: GoalDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{goal ? "Editar meta" : "Definir meta"}</DialogTitle>
        </DialogHeader>
        {open ? (
          <GoalForm
            goal={goal}
            isSaving={isSaving}
            onSave={onSave}
            saveError={saveError}
            startReference={startReference}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function GoalForm({
  goal,
  isSaving,
  onSave,
  saveError,
  startReference,
}: Omit<GoalDialogProps, "onOpenChange" | "open">) {
  const [state, setState] = useState<GoalFormState>(() =>
    goal ? goalToForm(goal) : emptyGoalForm(),
  )
  const [showErrors, setShowErrors] = useState(false)
  const [isAddingTarget, setIsAddingTarget] = useState(false)
  const currentWeightKg = startReference?.weightKg ?? null
  const result = validateGoalForm(state, getTodayIsoDate(), startReference)
  const errorFor = (field: GoalField) =>
    showErrors && !result.ok && result.field === field ? result.message : ""
  const remainingTargets = availableSecondaryTargets(state)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowErrors(true)

    if (result.ok && !isSaving) {
      onSave(result.value)
    }
  }

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
      <Field>
        <FieldLabel id="goal-type-label">Objetivo</FieldLabel>
        <SegmentedControl
          aria-labelledby="goal-type-label"
          onValueChange={(value) =>
            setState(setGoalType(state, value as GoalType, currentWeightKg))
          }
          value={state.type}
        >
          {GOAL_TYPE_OPTIONS.map((option) => (
            <SegmentedControlItem key={option.value} value={option.value}>
              {option.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </Field>

      <GoalNumberField
        config={GOAL_WEIGHT_FIELD}
        digits={state.weightDigits}
        error={errorFor("targetWeightKg")}
        hint={maintainBandHint(state, currentWeightKg)}
        id="goal-weight"
        onDigitsChange={(weightDigits) => setState({ ...state, weightDigits })}
      />

      {state.type === "maintain" ? (
        <GoalNumberField
          config={GOAL_TOLERANCE_FIELD}
          digits={state.toleranceDigits}
          error={errorFor("toleranceKg")}
          hint={GOAL_TOLERANCE_HINT}
          id="goal-tolerance"
          // As tall as the pace control it replaces, so switching to Manter keeps the layout
          rowClassName="min-h-segmented"
          onDigitsChange={(toleranceDigits) =>
            setState({ ...state, toleranceDigits })
          }
        />
      ) : (
        <>
          <Field>
            <FieldLabel id="goal-pace-label">Prazo ou ritmo</FieldLabel>
            <SegmentedControl
              aria-labelledby="goal-pace-label"
              onValueChange={(value) =>
                setState(setPaceChoice(state, value as GoalPaceChoice))
              }
              value={state.paceChoice}
            >
              {GOAL_PACE_OPTIONS.map((option) => (
                <SegmentedControlItem key={option.value} value={option.value}>
                  {option.label}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            <FieldMessage error="" hint={GOAL_PACE_HINTS[state.paceChoice]} />
          </Field>
          {state.paceChoice === "deadline" ? (
            <Field>
              <FieldLabel htmlFor="goal-deadline">Data do prazo</FieldLabel>
              <Input
                aria-describedby="goal-deadline-message"
                aria-invalid={errorFor("deadline") ? true : undefined}
                autoComplete="off"
                id="goal-deadline"
                inputMode="numeric"
                maxLength={10}
                onChange={(event) =>
                  setState({
                    ...state,
                    deadline: maskDeadlineInput(event.target.value),
                  })
                }
                placeholder="dd/mm/aaaa"
                type="text"
                value={state.deadline}
              />
              <FieldMessage
                error={errorFor("deadline")}
                id="goal-deadline-message"
              />
            </Field>
          ) : null}
          {state.paceChoice === "rate" ? (
            <GoalNumberField
              config={GOAL_RATE_FIELD}
              digits={state.rateDigits}
              error={errorFor("weeklyRateKg")}
              id="goal-rate"
              onDigitsChange={(rateDigits) =>
                setState({ ...state, rateDigits })
              }
            />
          ) : null}
        </>
      )}

      {SECONDARY_TARGETS.map(({ field, goalField, key, name }) => {
        const digits = state.secondaryDigits[key]

        return digits === undefined ? null : (
          <GoalNumberField
            config={field}
            digits={digits}
            error={errorFor(goalField)}
            id={`goal-target-${key}`}
            key={key}
            onDigitsChange={(next) =>
              setState({
                ...state,
                secondaryDigits: { ...state.secondaryDigits, [key]: next },
              })
            }
            onRemove={{
              label: `Remover alvo de ${name}`,
              onClick: () => setState(removeSecondaryTarget(state, key)),
            }}
          />
        )
      })}

      {remainingTargets.length > 0 ? (
        <div className="grid gap-2">
          <button
            aria-expanded={isAddingTarget}
            className="min-h-tap rounded-md text-left text-base text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={() => setIsAddingTarget(!isAddingTarget)}
            type="button"
          >
            + Adicionar alvo
          </button>
          {isAddingTarget ? (
            <div className="grid gap-2">
              {remainingTargets.map(({ field, key }) => (
                <Button
                  key={key}
                  onClick={() => {
                    setState(addSecondaryTarget(state, key))
                    setIsAddingTarget(false)
                  }}
                  type="button"
                  variant="secondary"
                >
                  {field.label}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {saveError ? (
        <p className="text-xs text-destructive" role="alert">
          {saveError}
        </p>
      ) : null}

      <DialogFooter>
        <DialogClose asChild>
          <Button disabled={isSaving} type="button" variant="secondary">
            Cancelar
          </Button>
        </DialogClose>
        <Button
          busy={isSaving}
          busyLabel="Salvando…"
          disabled={isSaving}
          type="submit"
          variant="primary"
        >
          Salvar
        </Button>
      </DialogFooter>
    </form>
  )
}

type GoalNumberFieldProps = {
  config: NumericFieldConfig
  digits: string
  error: string
  hint?: string | null
  id: string
  onDigitsChange: (digits: string) => void
  onRemove?: { label: string; onClick: () => void }
  rowClassName?: string
}

/** A labeled masked number with its unit, one reserved message line and an optional remove button. */
function GoalNumberField({
  config,
  digits,
  error,
  hint,
  id,
  onDigitsChange,
  onRemove,
  rowClassName,
}: GoalNumberFieldProps) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{config.label}</FieldLabel>
      <div className={cn("flex items-center gap-2", rowClassName)}>
        <MaskedNumberInput
          aria-describedby={`${id}-message`}
          aria-invalid={error ? true : undefined}
          className={cn("h-control text-right tabular-nums", inputClass)}
          decimals={config.decimals}
          digits={digits}
          id={id}
          maxDigits={config.maxDigits}
          onDigitsChange={onDigitsChange}
        />
        <span aria-hidden="true" className="text-base text-muted-foreground">
          {config.unit}
        </span>
        {onRemove ? (
          <button
            aria-label={onRemove.label}
            className="grid min-h-tap min-w-tap place-items-center rounded-md text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={onRemove.onClick}
            type="button"
          >
            <X aria-hidden size={20} weight="bold" />
          </button>
        ) : null}
      </div>
      <FieldMessage error={error} hint={hint} id={`${id}-message`} />
    </Field>
  )
}

/** One reserved line under a control: the error while there is one, else the hint, so an error never adds a line. */
function FieldMessage({
  error,
  hint,
  id,
}: {
  error: string
  hint?: string | null
  id?: string
}) {
  return (
    <p
      className={cn(
        "min-h-4 text-xs",
        error ? "text-destructive" : "text-muted-foreground",
      )}
      id={id}
    >
      {error || hint}
    </p>
  )
}
