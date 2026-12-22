import { useRef, useState, type ReactNode, type SubmitEvent } from "react"
import { useUnits } from "@/hooks/use-units"
import { useLanguage } from "@/hooks/use-language"
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight"
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"

import { Card } from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldHeading,
  FieldLabel,
} from "@/components/ui/field"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { cn } from "@/lib/utils"

import type { GoalField } from "@domain/goal"
import { formatApiErrorMessage, resolveErrorText } from "@/lib/error-text"
import type {
  Goal,
  GoalMetricValues,
  GoalStartBound,
  GoalType,
} from "@contracts/goals"
import { Button } from "@/components/busy-button"
import { LoadingText } from "@/components/loading-text"
import { useGoal, useGoalAtStart, useSaveGoal } from "@/hooks/use-goal"
import { useDocumentScroll } from "@/hooks/use-document-scroll"
import { useKeyboardOpenFlag } from "@/hooks/use-keyboard-open-flag"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { useToast } from "@/hooks/use-toast"
import { useUnsavedEditsFlag } from "@/hooks/use-unsaved-edits-flag"
import { formatDisplayDateFromIso, getTodayIsoDate } from "@/lib/date-format"
import {
  GOAL_PACE_HINTS,
  GOAL_PACE_OPTIONS,
  GOAL_TYPE_OPTIONS,
  earliestStart,
  emptyGoalForm,
  goalErrorParams,
  goalStartHint,
  goalToForm,
  isGoalDirty,
  resolveStartReference,
  setGoalType,
  setPaceChoice,
  validateGoalForm,
  type GoalFormState,
  type GoalPaceChoice,
} from "@/lib/goal-draft"
import { goalField, secondaryTargets } from "@/lib/goal-fields"
import {
  currentValueHint,
  goalPreview,
  maintainBandHint,
  startReferenceLabel,
} from "@/lib/goal-preview"
import { ConfirmationDialog } from "@/components/confirmation-dialog"
import {
  CalendarSheet,
  type CalendarRange,
} from "@/components/date-picker-sheet"
import { NumberField } from "@/components/number-field"
import { ScreenHeader } from "@/components/screen-header"
import { useFocusOnMount } from "@/hooks/use-focus-on-mount"

const SETTINGS_PATH = "/settings"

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
  const { language, t } = useLanguage()
  const goalQuery = useGoal()

  useDocumentScroll()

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
    <GoalPage
      onCancel={() => navigate(SETTINGS_PATH)}
      title={t("settings.goal.section")}
    >
      {goalQuery.isError ? (
        <div className="flex items-center gap-3">
          <p className="text-sm text-destructive" role="alert">
            {formatApiErrorMessage(language, goalQuery.error)}
          </p>
          <Button
            onClick={() => goalQuery.refetch()}
            type="button"
            variant="secondary"
          >
            {t("common.retry")}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          <LoadingText>{t("common.loading")}</LoadingText>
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
  const { language, t } = useLanguage()
  const units = useUnits()
  const toast = useToast()
  const { navigate } = useTabNavigate()
  const today = getTodayIsoDate()
  const [initial] = useState<GoalFormState>(() =>
    goal ? goalToForm(goal, units) : emptyGoalForm(today),
  )
  const [state, setState] = useState(initial)
  const referenceQuery = useGoalAtStart(
    state.startDate,
    state.startDate !== today,
  )
  const saveMutation = useSaveGoal()
  const isSaving = saveMutation.isPending
  const { isLoading: isLoadingReference, startReference } =
    resolveStartReference({
      atStart: {
        data: referenceQuery.data?.startReference,
        isFetching: referenceQuery.isFetching,
        isPlaceholderData: referenceQuery.isPlaceholderData,
      },
      startDate: state.startDate,
      today,
      todayReference,
    })
  const [showErrors, setShowErrors] = useState(false)
  const [isDiscardOpen, setIsDiscardOpen] = useState(false)
  const footerRef = useRef<HTMLElement | null>(null)
  const currentWeightKg = startReference?.weightKg ?? null
  const result = validateGoalForm(
    state,
    today,
    startReference,
    minStart,
    goal,
    units,
  )
  const errorFor = (field: GoalField) =>
    showErrors && !result.ok && result.field === field
      ? resolveErrorText(language, result.code, goalErrorParams(result, units))
          .message
      : ""
  const startHint = goalStartHint(goal, result, t)
  const isDirty = isGoalDirty(state, initial)
  const isUnchangedEdit = goal !== null && !isDirty
  const preview = goalPreview(language, state, currentWeightKg, t, units)

  useKeyboardOpenFlag(footerRef)
  useUnsavedEditsFlag(isDirty)

  function leave() {
    navigate(SETTINGS_PATH)
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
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

    saveMutation.mutate(result.value, {
      onError: (error) =>
        toast.showError(formatApiErrorMessage(language, error)),
      onSuccess: () => {
        toast.showSuccess(t("goal.saved"))
        leave()
      },
    })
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
            busyLabel={t("common.saving")}
            className="w-full"
            disabled={isSaving || isUnchangedEdit || isLoadingReference}
            form="goal-form"
            type="submit"
          >
            {t("common.save")}
          </Button>
        </footer>
      }
      onCancel={() => (isDirty ? setIsDiscardOpen(true) : leave())}
      title={goal ? t("goal.title.edit") : t("settings.goal.set")}
    >
      <form id="goal-form" noValidate onSubmit={handleSubmit}>
        <fieldset className="min-w-0" disabled={isSaving}>
          <Card
            aria-label={t("goal.preview.label")}
            className="py-4"
            role="group"
          >
            <div className="flex items-end justify-between gap-3">
              <PreviewValue
                label={startReferenceLabel(language, state.startDate, today, t)}
                unit={units.weight}
                value={preview.current}
              />
              <ArrowRight
                aria-hidden="true"
                className="mb-1 shrink-0 text-muted-foreground"
                size={20}
                weight="bold"
              />
              <PreviewValue
                align="end"
                label={t("goal.preview.target")}
                unit={units.weight}
                value={preview.target}
              />
            </div>
            <p className="mt-2 text-sm text-muted-foreground tabular-nums">
              {/* A non-breaking space keeps the line's height while there is nothing to show */}
              {preview.detail ?? " "}
            </p>
          </Card>

          <h2 className={sectionTitleClass} id="goal-type-label">
            {t("goal.type.label")}
          </h2>
          <Card className="py-3">
            <SegmentedControl
              aria-labelledby="goal-type-label"
              onValueChange={(value) =>
                setState(
                  setGoalType(state, value as GoalType, currentWeightKg, units),
                )
              }
              value={state.type}
            >
              {GOAL_TYPE_OPTIONS.map((option) => (
                <SegmentedControlItem key={option.value} value={option.value}>
                  {t(option.label)}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </Card>

          <h2 className={sectionTitleClass}>
            {t("settings.fields.field.weightKg")}
          </h2>
          <Card>
            <NumberField
              {...numberFieldProps}
              config={goalField("weightKg", units).input}
              digits={state.weightDigits}
              error={errorFor("targetWeightKg")}
              hint={
                maintainBandHint(language, state, currentWeightKg, t, units) ??
                ""
              }
              id="goal-weight"
              onDigitsChange={(weightDigits) =>
                setState({ ...state, weightDigits })
              }
            />
            {state.type === "maintain" ? (
              <NumberField
                {...numberFieldProps}
                config={goalField("toleranceKg", units).input}
                digits={state.toleranceDigits}
                error={errorFor("toleranceKg")}
                hint={t("goal.tolerance.hint")}
                id="goal-tolerance"
                onDigitsChange={(toleranceDigits) =>
                  setState({ ...state, toleranceDigits })
                }
              />
            ) : (
              <>
                <Field className={cn(rowClass, "pb-3")}>
                  <FieldHeading className="min-h-control justify-center">
                    <FieldLabel id="goal-pace-label">
                      {t("goal.pace.label")}
                    </FieldLabel>
                    <FieldDescription className="min-h-4">
                      {t(GOAL_PACE_HINTS[state.paceChoice])}
                    </FieldDescription>
                  </FieldHeading>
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
                        {t(option.label)}
                      </SegmentedControlItem>
                    ))}
                  </SegmentedControl>
                </Field>
                {state.paceChoice === "deadline" ? (
                  <DateField
                    error={errorFor("deadline")}
                    id="goal-deadline"
                    label={t("goal.deadline.label")}
                    onChange={(deadline) => setState({ ...state, deadline })}
                    range="future"
                    today={today}
                    value={state.deadline}
                  />
                ) : null}
                {state.paceChoice === "rate" ? (
                  <NumberField
                    {...numberFieldProps}
                    config={goalField("weeklyRateKg", units).input}
                    digits={state.rateDigits}
                    error={errorFor("weeklyRateKg")}
                    hint={t("goal.rate.hint", { unit: units.weight })}
                    id="goal-rate"
                    onDigitsChange={(rateDigits) =>
                      setState({ ...state, rateDigits })
                    }
                  />
                ) : null}
              </>
            )}
          </Card>

          <h2 className={sectionTitleClass}>{t("goal.start.section")}</h2>
          <Card>
            <DateField
              error={errorFor("startDate")}
              hint={startHint}
              id="goal-start-date"
              label={t("goal.start.label")}
              minDate={earliestStart(minStart, goal)}
              onChange={(startDate) => setState({ ...state, startDate })}
              range="past"
              today={today}
              value={state.startDate}
            />
          </Card>

          <h2 className="mt-6 text-sm font-semibold text-muted-foreground">
            {t("goal.others.title")}
          </h2>
          <p className="mb-2 text-xs text-muted-foreground">
            {t("goal.others.hint")}
          </p>
          <Card>
            {secondaryTargets(units).map(({ field, goalField, key }) => (
              <NumberField
                {...numberFieldProps}
                config={field.input}
                digits={state.secondaryDigits[key]}
                error={errorFor(goalField)}
                hint={currentValueHint(
                  language,
                  field,
                  startReference?.[key],
                  t,
                )}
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
        cancelLabel={t("common.keepEditing")}
        confirmLabel={t("common.discard")}
        description={t("goal.discard.description")}
        onConfirm={() => {
          setIsDiscardOpen(false)
          leave()
        }}
        onOpenChange={setIsDiscardOpen}
        open={isDiscardOpen}
        title={t("common.discardTitle")}
      />
    </GoalPage>
  )
}

/** The page frame: a sticky header with Cancel and the title, the content and an optional fixed footer. */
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
  const { t } = useLanguage()
  const titleRef = useFocusOnMount<HTMLHeadingElement>()

  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-form bg-background text-foreground">
      <ScreenHeader
        cancel={
          <Button
            disabled={cancelDisabled}
            onClick={onCancel}
            type="button"
            variant="plain"
          >
            {t("common.cancel")}
          </Button>
        }
        sticky
        title={
          <h1 className="outline-none" ref={titleRef} tabIndex={-1}>
            {title}
          </h1>
        }
      />
      <main className="px-gutter pt-4 pb-clear-footer">{children}</main>
      {footer}
    </div>
  )
}

function PreviewValue({
  align = "start",
  label,
  unit,
  value,
}: {
  align?: "start" | "end"
  label: string
  unit: string
  value: string
}) {
  return (
    <div className={cn("flex flex-col", align === "end" && "items-end")}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xl font-semibold tabular-nums">
        {value}{" "}
        <span className="text-xs font-normal text-muted-foreground">
          {unit}
        </span>
      </span>
    </div>
  )
}

/** A date as a row like the number fields, whose value opens the same bottom-sheet calendar as Entry: future days for a deadline, up to today (and from `minDate`) for a start. */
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
  const { language, t } = useLanguage()
  const display = value ? formatDisplayDateFromIso(language, value) : null

  return (
    <Field className={rowClass}>
      <div className="flex min-h-control items-center justify-between gap-3">
        <FieldHeading>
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
        </FieldHeading>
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
              aria-label={t("goal.date.openLabel", {
                label,
                value: display ?? t("goal.date.notChosen"),
              })}
              className="inline-flex h-control shrink-0 items-center gap-2 rounded-md border border-transparent bg-muted px-3 text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20"
              // aria-invalid isn't valid on a button, so the error is announced through aria-describedby
              data-invalid={error ? "" : undefined}
              id={id}
              type="button"
            >
              {display ?? (
                <span className="text-muted-foreground">
                  {t("goal.date.choose")}
                </span>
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
