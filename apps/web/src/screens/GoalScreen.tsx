import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from "react"
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight"
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"

import { Card } from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { cn } from "@/lib/utils"

import type { GoalField } from "../../../../domain/goal"
import { formatApiErrorMessage } from "../../../../infra/errors"
import type {
  Goal,
  GoalMetricValues,
  GoalStartBound,
  GoalType,
} from "../../../../types/goals"
import { getGoal, getGoalAtStart, saveGoal } from "../api/goal"
import { queryKeys } from "../api/queryKeys"
import { Button } from "../components/Button"
import { LoadingText } from "../components/LoadingText"
import { useKeyboardOpenFlag } from "../hooks/useKeyboardOpenFlag"
import { useTabNavigate } from "../hooks/useTabNavigate"
import { useToast } from "../hooks/useToast"
import { formatDisplayDateFromIso, getTodayIsoDate } from "../utils/date-format"
import {
  GOAL_PACE_HINTS,
  GOAL_PACE_OPTIONS,
  GOAL_RATE_FIELD,
  GOAL_TOLERANCE_FIELD,
  GOAL_TOLERANCE_HINT,
  GOAL_TYPE_OPTIONS,
  GOAL_WEIGHT_FIELD,
  SECONDARY_TARGETS,
  currentValueHint,
  emptyGoalForm,
  goalPreview,
  goalStartHint,
  goalToForm,
  maintainBandHint,
  setGoalType,
  setPaceChoice,
  startReferenceLabel,
  validateGoalForm,
  type GoalFormState,
  type GoalPaceChoice,
} from "../utils/goal-form"
import { ConfirmationDialog } from "./components/ConfirmationDialog"
import { CalendarSheet, type CalendarRange } from "./components/DatePickerSheet"
import { NumberField } from "./components/NumberField"
import { PageTitle } from "./components/PageTitle"

const SETTINGS_PATH = "/ajustes"

const sectionTitleClass =
  "mt-6 mb-2 text-sm font-semibold text-muted-foreground"

const rowClass = "gap-0 py-2 not-first:border-t not-first:border-border"

/** The input each validation field focuses on a failed save. */
const FIELD_INPUT_ID: Partial<Record<GoalField, string>> = {
  deadline: "goal-deadline",
  startDate: "goal-start-date",
  targetBodyFatPercentage: "goal-target-bodyFatPercentage",
  targetMusclePercentage: "goal-target-musclePercentage",
  targetWaistCm: "goal-target-waistCm",
  targetWeightKg: "goal-weight",
  toleranceKg: "goal-tolerance",
  weeklyRateKg: "goal-rate",
}

/** Full-screen route that defines or edits the weight goal (ADR 0054); it loads the goal and start reference first, so the form starts from them. */
export function GoalScreen() {
  const { navigate } = useTabNavigate()
  const goalQuery = useQuery({ queryFn: getGoal, queryKey: queryKeys.goal })

  // Shares Registro's document scrolling and footer padding.
  useEffect(() => {
    document.documentElement.classList.add("reg-page")

    return () => document.documentElement.classList.remove("reg-page")
  }, [])

  if (goalQuery.isSuccess) {
    return (
      <GoalEditor
        goal={goalQuery.data.goal}
        minStart={goalQuery.data.minStart}
        startReference={goalQuery.data.startReference}
      />
    )
  }

  return (
    <GoalPage onCancel={() => navigate(SETTINGS_PATH)} title="Meta">
      {goalQuery.isError ? (
        <div className="flex items-center gap-3">
          <p className="text-sm text-destructive" role="alert">
            {formatApiErrorMessage(goalQuery.error)}
          </p>
          <Button
            onClick={() => goalQuery.refetch()}
            type="button"
            variant="secondary"
          >
            Tentar novamente
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          <LoadingText>Carregando…</LoadingText>
        </p>
      )}
    </GoalPage>
  )
}

function GoalEditor({
  goal,
  minStart,
  startReference: todayReference,
}: {
  goal: Goal | null
  minStart: GoalStartBound | null
  /** The start reference of today; the form refetches it when the start date moves. */
  startReference: GoalMetricValues
}) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const { navigate } = useTabNavigate()
  const today = getTodayIsoDate()
  const [initial] = useState<GoalFormState>(() =>
    goal ? goalToForm(goal) : emptyGoalForm(today),
  )
  const [state, setState] = useState(initial)
  const referenceQuery = useQuery({
    enabled: state.startDate !== today,
    placeholderData: keepPreviousData,
    queryFn: () => getGoalAtStart(state.startDate),
    queryKey: queryKeys.goalAtStart(state.startDate),
  })
  const startReference =
    state.startDate === today
      ? todayReference
      : (referenceQuery.data?.startReference ?? null)
  // Saving waits for the reference of the chosen date, which the checks and the saved goal use
  const isLoadingReference =
    state.startDate !== today &&
    (referenceQuery.isFetching || referenceQuery.isPlaceholderData)
  const [showErrors, setShowErrors] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isDiscardOpen, setIsDiscardOpen] = useState(false)
  const footerRef = useRef<HTMLElement | null>(null)
  const currentWeightKg = startReference?.weightKg ?? null
  const result = validateGoalForm(
    state,
    today,
    startReference,
    minStart,
    goal?.deadline ?? null,
  )
  const errorFor = (field: GoalField) =>
    showErrors && !result.ok && result.field === field ? result.message : ""
  const startHint = goalStartHint(goal, result)
  const isDirty = JSON.stringify(state) !== JSON.stringify(initial)
  const isUnchangedEdit = goal !== null && !isDirty
  const preview = goalPreview(state, currentWeightKg)

  useKeyboardOpenFlag(footerRef)

  function leave() {
    navigate(SETTINGS_PATH)
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSaving) {
      return
    }

    setShowErrors(true)

    if (!result.ok) {
      const input = document.getElementById(FIELD_INPUT_ID[result.field] ?? "")

      input?.focus()
      input?.scrollIntoView({ block: "center" })
      return
    }

    setIsSaving(true)

    try {
      await saveGoal(result.value)
      await queryClient.invalidateQueries({ queryKey: queryKeys.goal })
      toast.showSuccess("Meta salva.")
      leave()
    } catch (error) {
      toast.showError(formatApiErrorMessage(error))
      setIsSaving(false)
    }
  }

  const numberFieldProps = {
    inputRef: null,
    onBlur: () => undefined,
  }

  return (
    <GoalPage
      cancelDisabled={isSaving}
      footer={
        <footer
          className="fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-form border-t border-border bg-background px-gutter pt-3 pb-safe-bottom data-keyboard-open:pointer-events-none data-keyboard-open:invisible"
          ref={footerRef}
        >
          <Button
            busy={isSaving}
            busyLabel="Salvando…"
            className="w-full"
            disabled={isSaving || isUnchangedEdit || isLoadingReference}
            form="goal-form"
            type="submit"
          >
            Salvar
          </Button>
        </footer>
      }
      onCancel={() => (isDirty ? setIsDiscardOpen(true) : leave())}
      title={goal ? "Editar meta" : "Definir meta"}
    >
      <form id="goal-form" noValidate onSubmit={handleSubmit}>
        <fieldset className="min-w-0" disabled={isSaving}>
          <Card aria-label="Resumo da meta" className="py-4" role="group">
            <div className="flex items-end justify-between gap-3">
              <PreviewValue
                label={startReferenceLabel(state.startDate, today)}
                value={preview.current}
              />
              <ArrowRight
                aria-hidden="true"
                className="mb-1 shrink-0 text-muted-foreground"
                size={20}
                weight="bold"
              />
              <PreviewValue align="end" label="Alvo" value={preview.target} />
            </div>
            <p className="mt-2 text-sm text-muted-foreground tabular-nums">
              {/* A non-breaking space keeps the line's height while there is nothing to show */}
              {preview.detail ?? " "}
            </p>
          </Card>

          <h2 className={sectionTitleClass} id="goal-type-label">
            Objetivo
          </h2>
          <Card className="py-3">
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
          </Card>

          <h2 className={sectionTitleClass}>Peso</h2>
          <Card>
            <NumberField
              {...numberFieldProps}
              config={GOAL_WEIGHT_FIELD}
              digits={state.weightDigits}
              error={errorFor("targetWeightKg")}
              hint={maintainBandHint(state, currentWeightKg) ?? ""}
              id="goal-weight"
              onDigitsChange={(weightDigits) =>
                setState({ ...state, weightDigits })
              }
            />
            {state.type === "maintain" ? (
              <NumberField
                {...numberFieldProps}
                config={GOAL_TOLERANCE_FIELD}
                digits={state.toleranceDigits}
                error={errorFor("toleranceKg")}
                hint={GOAL_TOLERANCE_HINT}
                id="goal-tolerance"
                onDigitsChange={(toleranceDigits) =>
                  setState({ ...state, toleranceDigits })
                }
              />
            ) : (
              <>
                <Field className={cn(rowClass, "pb-3")}>
                  <div className="flex min-h-control flex-col justify-center">
                    <FieldLabel id="goal-pace-label">Prazo ou ritmo</FieldLabel>
                    <FieldDescription className="min-h-4">
                      {GOAL_PACE_HINTS[state.paceChoice]}
                    </FieldDescription>
                  </div>
                  <SegmentedControl
                    aria-labelledby="goal-pace-label"
                    className="mt-1"
                    onValueChange={(value) =>
                      setState(setPaceChoice(state, value as GoalPaceChoice))
                    }
                    value={state.paceChoice}
                  >
                    {GOAL_PACE_OPTIONS.map((option) => (
                      <SegmentedControlItem
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </SegmentedControlItem>
                    ))}
                  </SegmentedControl>
                </Field>
                {state.paceChoice === "deadline" ? (
                  <DateField
                    error={errorFor("deadline")}
                    id="goal-deadline"
                    label="Data do prazo"
                    onChange={(deadline) => setState({ ...state, deadline })}
                    range="future"
                    today={today}
                    value={state.deadline}
                  />
                ) : null}
                {state.paceChoice === "rate" ? (
                  <NumberField
                    {...numberFieldProps}
                    config={GOAL_RATE_FIELD}
                    digits={state.rateDigits}
                    error={errorFor("weeklyRateKg")}
                    hint="kg por semana"
                    id="goal-rate"
                    onDigitsChange={(rateDigits) =>
                      setState({ ...state, rateDigits })
                    }
                  />
                ) : null}
              </>
            )}
          </Card>

          <h2 className={sectionTitleClass}>Início</h2>
          <Card>
            <DateField
              error={errorFor("startDate")}
              hint={startHint}
              id="goal-start-date"
              label="Início da meta"
              minDate={minStart?.date ?? null}
              onChange={(startDate) => setState({ ...state, startDate })}
              range="past"
              today={today}
              value={state.startDate}
            />
          </Card>

          <h2 className="mt-6 text-sm font-semibold text-muted-foreground">
            Outros alvos
          </h2>
          <p className="mb-2 text-xs text-muted-foreground">
            Opcionais, com o mesmo prazo do peso.
          </p>
          <Card>
            {SECONDARY_TARGETS.map(({ field, goalField, key }) => (
              <NumberField
                {...numberFieldProps}
                config={field}
                digits={state.secondaryDigits[key]}
                error={errorFor(goalField)}
                hint={currentValueHint(startReference?.[key], field.decimals)}
                id={`goal-target-${key}`}
                key={key}
                onDigitsChange={(digits) =>
                  setState({
                    ...state,
                    secondaryDigits: {
                      ...state.secondaryDigits,
                      [key]: digits,
                    },
                  })
                }
              />
            ))}
          </Card>
        </fieldset>
      </form>

      <ConfirmationDialog
        cancelLabel="Continuar editando"
        confirmLabel="Descartar"
        description="Os dados digitados nesta meta serão perdidos."
        onConfirm={() => {
          setIsDiscardOpen(false)
          leave()
        }}
        onOpenChange={setIsDiscardOpen}
        open={isDiscardOpen}
        title="Descartar alterações?"
      />
    </GoalPage>
  )
}

/** The page frame: a sticky header with Cancelar, the title, the content and an optional fixed footer. */
function GoalPage({
  cancelDisabled = false,
  children,
  footer,
  onCancel,
  title,
}: {
  cancelDisabled?: boolean
  children: ReactNode
  footer?: ReactNode
  onCancel: () => void
  title: string
}) {
  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-form bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-gutter pt-safe-top pb-2">
        <Button
          className="-ml-4"
          disabled={cancelDisabled}
          onClick={onCancel}
          type="button"
          variant="plain"
        >
          Cancelar
        </Button>
      </header>
      <main className="px-gutter pb-clear-footer">
        <PageTitle>{title}</PageTitle>
        {children}
      </main>
      {footer}
    </div>
  )
}

function PreviewValue({
  align = "start",
  label,
  value,
}: {
  align?: "start" | "end"
  label: string
  value: string
}) {
  return (
    <div className={cn("flex flex-col", align === "end" && "items-end")}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xl font-semibold tabular-nums">
        {value}{" "}
        <span className="text-xs font-normal text-muted-foreground">kg</span>
      </span>
    </div>
  )
}

/** A date as a row like the number fields, whose value opens the same bottom-sheet calendar as Registro: future days for a deadline, up to today (and from `minDate`) for a start. */
function DateField({
  error,
  hint = null,
  id,
  label,
  minDate = null,
  onChange,
  range,
  today,
  value,
}: {
  error: string
  hint?: string | null
  id: string
  label: string
  minDate?: string | null
  onChange: (date: string) => void
  range: CalendarRange
  today: string
  value: string
}) {
  const display = value ? formatDisplayDateFromIso(value) : null

  return (
    <Field className={rowClass}>
      <div className="flex min-h-control items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          {/* The hint stays in the DOM for aria-describedby, only visually hidden while an error shows. */}
          {hint ? (
            <FieldDescription
              className={error ? "sr-only" : "min-h-4"}
              id={`${id}-hint`}
            >
              {hint}
            </FieldDescription>
          ) : null}
          {error ? (
            <FieldError className="min-h-0 text-xs" id={`${id}-error`}>
              {error}
            </FieldError>
          ) : null}
        </div>
        <CalendarSheet
          date={value || null}
          minDate={minDate}
          onSelect={onChange}
          range={range}
          today={today}
          trigger={
            <button
              aria-describedby={
                [hint && `${id}-hint`, error && `${id}-error`]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              aria-haspopup="dialog"
              aria-label={`${label}, ${display ?? "não escolhida"}, abrir calendário`}
              className="inline-flex h-control shrink-0 items-center gap-2 rounded-md border border-transparent bg-muted px-3 text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20"
              // aria-invalid isn't valid on a button, so the error is announced through aria-describedby
              data-invalid={error ? "" : undefined}
              id={id}
              type="button"
            >
              {display ?? (
                <span className="text-muted-foreground">Escolher</span>
              )}
              <CaretDown
                aria-hidden="true"
                className="text-muted-foreground"
                size={16}
                weight="bold"
              />
            </button>
          }
        />
      </div>
    </Field>
  )
}
