import type { Language, OptionalMeasurementField } from "@contracts/auth"
import { useEffect, useMemo, useRef, useState, type SubmitEvent } from "react"
import { useLanguage } from "@/hooks/use-language"
import { useLocation, useSearchParams } from "react-router"
import { CloudSlash } from "@phosphor-icons/react/dist/csr/CloudSlash"
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"
import { Trash } from "@phosphor-icons/react/dist/csr/Trash"

import { formatApiErrorMessage } from "@/lib/error-text"
import {
  useDeleteMeasurement,
  useRegistrationData,
  useSaveMeasurement,
  type RegistrationData,
} from "@/hooks/use-measurements"
import { useUnsavedEditsFlag } from "@/hooks/use-unsaved-edits-flag"
import { useSessionUser } from "@/hooks/use-session-user"
import { useKeyboardOpenFlag } from "@/hooks/use-keyboard-open-flag"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useToast } from "@/hooks/use-toast"
import { readOrigin, useTabNavigate } from "@/hooks/use-tab-navigate"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { Button } from "@/components/busy-button"
import { LoadingText } from "@/components/loading-text"
import { ConfirmationDialog } from "@/components/confirmation-dialog"
import { FlagField } from "@/routes/registration/components/flag-field"
import { JointPainField } from "@/routes/registration/components/joint-pain-field"
import {
  ScaleField,
  type ScaleOption,
} from "@/routes/registration/components/scale-field"
import { NumberField } from "@/components/number-field"
import { RegistrationDateBar } from "@/routes/registration/components/registration-date-bar"
import {
  formatDayMonth,
  getTodayIsoDate,
  isPastOrTodayIsoDate,
} from "@/lib/date-format"
import {
  EMPTY_FORM,
  NUMERIC_FIELD_ORDER,
  buildMeasurementInput,
  deriveFromForm,
  formFromMeasurement,
  isSameForm,
  nextFieldToFocus,
  stepSleepDigits,
  validateForm,
  type FormValues,
  type NumericFieldKey,
} from "@/lib/measurement-form"
import {
  enabledMeasurementFields,
  isFieldVisible,
} from "@/lib/measurement-fields"
import type { Translate } from "@/lib/language"
import { formatOneDecimal } from "@/lib/number-format"
import { toDisplayValueOrNull, type Units } from "@/lib/units"
import { useUnits } from "@/hooks/use-units"
import { numericField } from "@/lib/numeric-field"
import type { ListedMeasurement } from "@contracts/measurements"

const sectionTitleClass =
  "mt-4 mb-2 text-sm font-semibold text-muted-foreground"

function badgeClass(neutral: boolean) {
  return cn(
    "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium text-foreground",
    neutral ? "bg-card" : "bg-primary/10",
  )
}

type Dialog = { kind: "delete" } | { kind: "discard"; proceed: () => void }

const numberOptions = (values: number[]): ScaleOption[] =>
  values.map((value) => ({ label: String(value), value }))

const DISPOSITION_OPTIONS = numberOptions([1, 2, 3, 4, 5])
const ENERGY_OPTIONS = numberOptions([1, 2, 3, 4, 5])

const alcoholOptions = (t: Translate): ScaleOption[] => [
  { detail: "0", label: t("entry.alcohol.none"), value: 0 },
  { detail: "1–2", label: t("entry.alcohol.low"), value: 1 },
  { detail: "3–4", label: t("entry.alcohol.moderate"), value: 2 },
  { detail: "5+", label: t("entry.alcohol.high"), value: 3 },
]

const BALANCE_OPTIONAL_FIELDS = [
  "bodyFatPercentage",
  "musclePercentage",
  "restingMetabolismKcal",
] as const

function formatPreviousValue(
  language: Language,
  t: Translate,
  previous: ListedMeasurement | null,
  key: NumericFieldKey,
  units: Units,
): string {
  const value = numericField(key, units).format(previous?.[key], language)

  return value === "" ? "" : t("entry.previous", { value })
}

export function RegistrationScreen() {
  const { language, t } = useLanguage()
  const units = useUnits()
  const alcoholChoices = alcoholOptions(t)
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const { navigate, replace } = useTabNavigate()
  const today = getTodayIsoDate()
  const requestedDate = searchParams.get("date")
  const date = isPastOrTodayIsoDate(requestedDate) ? requestedDate : today

  const { data: liveData, error: loadError, reload } = useRegistrationData(date)
  // Frozen during a save/delete so the post-write refetch doesn't redraw Entry before it leaves.
  const [writeSnapshot, setWriteSnapshot] = useState<RegistrationData | null>(
    null,
  )
  const data = writeSnapshot ?? liveData
  const toast = useToast()
  const enabledFields = enabledMeasurementFields(useSessionUser().data)
  const [form, setForm] = useState<FormValues>(EMPTY_FORM)
  const [touched, setTouched] = useState<
    Partial<Record<NumericFieldKey, true>>
  >({})
  const [showAllErrors, setShowAllErrors] = useState(false)
  const saveMutation = useSaveMeasurement()
  const deleteMutation = useDeleteMeasurement()
  const isSubmitting = saveMutation.isPending
  const isDeleting = deleteMutation.isPending
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [syncedData, setSyncedData] = useState<RegistrationData | null>(null)
  const footerRef = useRef<HTMLElement | null>(null)
  const changedFields = useRef<Set<NumericFieldKey>>(new Set())
  const inputRefs = useRef<
    Partial<Record<NumericFieldKey, HTMLInputElement | null>>
  >({})

  useKeyboardOpenFlag(footerRef)

  // Scopes the document-level scroll padding to this screen so the tab screens are unaffected.
  useEffect(() => {
    document.documentElement.classList.add("reg-page")

    return () => document.documentElement.classList.remove("reg-page")
  }, [])

  // Reset before paint when another date's data arrives (or loads), so its values never show;
  // a background refetch of the same date resets only a pristine form, never edits in progress.
  if (data !== syncedData) {
    const isSameDate =
      data !== null && syncedData !== null && data.date === syncedData.date
    const hasEdits =
      syncedData !== null &&
      !isSameForm(form, formFromMeasurement(syncedData.measurement, units))

    setSyncedData(data)

    if (!isSameDate || !hasEdits) {
      setForm(formFromMeasurement(data?.measurement ?? null, units))
      setTouched({})
      changedFields.current.clear()
      setShowAllErrors(false)
    }
  }

  const baseline = useMemo(
    () => formFromMeasurement(data?.measurement ?? null, units),
    [data, units],
  )
  const isDirty = data !== null && !isSameForm(form, baseline)
  const isLoading = data === null && loadError === null
  const isEditing = data?.measurement != null
  useUnsavedEditsFlag(isDirty && !isSubmitting && !isDeleting)
  const isUnchangedEdit = isEditing && !isDirty
  const isBusy = isLoading || isSubmitting || isDeleting
  const errors = validateForm(form, t, units)
  const previous = data?.previous ?? null
  const showDerived = isEditing
  const derived = isEditing
    ? deriveFromForm(form, data?.heightCm ?? null, units)
    : null

  // The stored record decides, so a field doesn't vanish while its value is being cleared.
  const isShown = (key: OptionalMeasurementField | "weightKg") =>
    key === "weightKg" || isFieldVisible(enabledFields, key, data?.measurement)
  const showBodyFat = isShown("bodyFatPercentage")
  const showMuscle = isShown("musclePercentage")
  const showWaist = isShown("waistCm")
  const showSleep = isShown("sleepHours")
  const showDisposition = isShown("disposition")
  const showEnergy = isShown("energy")
  const showAlcohol = isShown("alcohol")
  const showOffProtocol = isShown("offProtocol")
  const showSick = isShown("sick")
  const showNotes = isShown("notes")
  const showJointPain = isShown("jointPain")

  function visibleError(key: NumericFieldKey): string {
    return touched[key] || showAllErrors ? (errors[key] ?? "") : ""
  }

  function updateDigits(key: NumericFieldKey, digits: string) {
    changedFields.current.add(key)
    setForm((current) => ({
      ...current,
      digits: { ...current.digits, [key]: digits },
    }))

    // Focus moves inside the input event so the iOS keyboard stays open; the blur then marks `key` touched.
    const next = nextFieldToFocus(
      key,
      form.digits[key],
      digits,
      !touched[key],
      isShown,
    )

    if (next) {
      inputRefs.current[next]?.focus()
    }
  }

  function leave() {
    // The origin entry was replaced, so history back can't reach it; a deep link has no origin and lands on Home.
    navigate(readOrigin(location.state))
  }

  /** Runs `action` now, or after the user confirms discarding unsaved changes. */
  function afterDiscardCheck(action: () => void) {
    if (isDirty) {
      setDialog({ kind: "discard", proceed: action })
      return
    }

    action()
  }

  function changeDate(next: string) {
    if (next === date || !isPastOrTodayIsoDate(next)) {
      return
    }

    // Keeps the origin state, which setSearchParams would otherwise drop, so Cancel still finds the tab.
    afterDiscardCheck(() =>
      setSearchParams({ date: next }, { replace, state: location.state }),
    )
  }

  function fieldProps(key: NumericFieldKey) {
    return {
      config: numericField(key, units).input,
      digits: form.digits[key],
      error: visibleError(key),
      hint: formatPreviousValue(language, t, previous, key, units),
      id: `field-${key}`,
      inputRef: (element: HTMLInputElement | null) => {
        inputRefs.current[key] = element
      },
      onBlur: () => {
        // Leaving an untouched field shows nothing; once shown, an error stays live while retyping.
        if (changedFields.current.has(key)) {
          setTouched((current) => ({ ...current, [key]: true }))
        }
      },
      onDigitsChange: (digits: string) => updateDigits(key, digits),
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isBusy || isUnchangedEdit) {
      return
    }

    setShowAllErrors(true)

    const firstInvalid = NUMERIC_FIELD_ORDER.find((key) => errors[key])

    if (firstInvalid) {
      const input = inputRefs.current[firstInvalid]

      input?.focus()
      input?.scrollIntoView({ block: "center" })
      return
    }

    const input = buildMeasurementInput(form, units, data?.measurement ?? null)

    if (!input) {
      return
    }

    setWriteSnapshot(data)
    saveMutation.mutate(
      { date, input },
      {
        onError: (error) => {
          toast.showError(formatApiErrorMessage(language, error))
          setWriteSnapshot(null)
        },
        onSuccess: (result) => {
          toast.showSuccess(
            t(result === "queued" ? "entry.savedOffline" : "entry.saved", {
              date: formatDayMonth(language, date),
            }),
          )
          navigate("/")
        },
      },
    )
  }

  function handleDelete() {
    if (!data?.measurement) {
      return
    }

    setWriteSnapshot(data)
    deleteMutation.mutate(
      { date, id: data.measurement.id },
      {
        onError: (error) => {
          toast.showError(formatApiErrorMessage(language, error))
          setWriteSnapshot(null)
          setDialog(null)
        },
        onSuccess: (result) => {
          toast.showSuccess(
            t(result === "queued" ? "entry.deletedOffline" : "entry.deleted", {
              date: formatDayMonth(language, date),
            }),
          )
          navigate("/")
        },
      },
    )
  }

  const online = useOnlineStatus()

  const badge = isLoading ? (
    <span className={badgeClass(true)} role="status">
      <LoadingText>{t("common.loading")}</LoadingText>
    </span>
  ) : loadError ? null : isEditing ? (
    <span className={badgeClass(true)} role="status">
      <PencilSimple aria-hidden="true" size={14} weight="bold" />
      {t("entry.badge.editing")}
    </span>
  ) : (
    <span className={badgeClass(false)} role="status">
      <Plus aria-hidden="true" size={14} weight="bold" />
      {t("entry.badge.new")}
    </span>
  )

  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-form bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-gutter pt-safe-top pb-2">
        <h1 className="sr-only">{t("entry.title")}</h1>
        <div className="flex items-center justify-between gap-3">
          <Button
            className="-ml-4"
            disabled={isSubmitting || isDeleting}
            onClick={() => afterDiscardCheck(leave)}
            type="button"
            variant="plain"
          >
            {t("common.cancel")}
          </Button>
          <div className="flex items-center gap-2">
            {online ? null : (
              <span className={badgeClass(true)} role="status">
                <CloudSlash aria-hidden="true" size={14} weight="bold" />
                {t("sync.strip.offline")}
              </span>
            )}
            {badge}
          </div>
        </div>
        <RegistrationDateBar
          date={date}
          onDateChange={changeDate}
          today={today}
        />
      </header>

      <main className="px-gutter pb-clear-footer">
        <form id="registration-form" noValidate onSubmit={handleSubmit}>
          <fieldset className="min-w-0" disabled={isBusy}>
            {loadError ? (
              <div className="flex min-h-8 items-center gap-3 pt-4">
                <p className="text-sm text-destructive" role="alert">
                  {loadError}
                </p>
                <Button onClick={reload} type="button" variant="secondary">
                  {t("common.retry")}
                </Button>
              </div>
            ) : null}

            {data?.mayAlreadyExist ? (
              <p
                className="pt-4 text-sm text-muted-foreground"
                data-slot="may-already-exist"
                role="status"
              >
                {t("entry.mayAlreadyExist")}
              </p>
            ) : null}

            <h2 className={sectionTitleClass}>
              {t("settings.fields.group.scale")}
            </h2>
            <Card>
              <NumberField {...fieldProps("weightKg")} />
              {BALANCE_OPTIONAL_FIELDS.filter(isShown).map((key) => (
                <NumberField key={key} {...fieldProps(key)} />
              ))}
            </Card>

            {showDerived ? (
              <>
                <h2 className={sectionTitleClass}>
                  {t("entry.section.calculated")}
                </h2>
                <Card>
                  <div
                    aria-label={t("entry.derived.label")}
                    className="grid grid-cols-3 gap-2 py-3"
                    role="group"
                  >
                    <div>
                      <span className="block text-xs text-muted-foreground">
                        {t("entry.derived.bmi")}
                      </span>
                      <DerivedValue value={derived?.bmi ?? null} />
                    </div>
                    {showBodyFat ? (
                      <div>
                        <span className="block text-xs text-muted-foreground">
                          {t("settings.fields.field.bodyFatPercentage")}
                        </span>
                        <DerivedValue
                          unit={units.weight}
                          value={toDisplayValueOrNull(
                            "bodyFatKg",
                            derived?.bodyFatKg,
                            units,
                          )}
                        />
                      </div>
                    ) : null}
                    {showMuscle ? (
                      <div>
                        <span className="block text-xs text-muted-foreground">
                          {t("settings.fields.field.musclePercentage")}
                        </span>
                        <DerivedValue
                          unit={units.weight}
                          value={toDisplayValueOrNull(
                            "muscleKg",
                            derived?.muscleKg,
                            units,
                          )}
                        />
                      </div>
                    ) : null}
                  </div>
                </Card>
              </>
            ) : null}

            {showWaist ? (
              <>
                <h2 className={sectionTitleClass}>
                  {t("entry.section.measures")}
                </h2>
                <Card>
                  <NumberField {...fieldProps("waistCm")} />
                </Card>
              </>
            ) : null}

            {showSleep ||
            showDisposition ||
            showEnergy ||
            showAlcohol ||
            showJointPain ? (
              <>
                <h2 className={sectionTitleClass}>
                  {t("settings.fields.group.state")}
                </h2>
                <Card>
                  {showSleep ? (
                    <NumberField
                      {...fieldProps("sleepHours")}
                      caption={t("entry.caption.sleep")}
                      onStep={(direction) => {
                        updateDigits(
                          "sleepHours",
                          stepSleepDigits(
                            form.digits.sleepHours,
                            direction,
                            previous?.sleepHours ?? null,
                          ),
                        )
                        setTouched((current) => ({
                          ...current,
                          sleepHours: true,
                        }))
                      }}
                    />
                  ) : null}
                  {showDisposition ? (
                    <ScaleField
                      caption={t("entry.caption.disposition")}
                      endLabels={{
                        high: t("entry.disposition.high"),
                        low: t("entry.disposition.low"),
                      }}
                      hint={
                        previous?.disposition != null
                          ? t("entry.previous", { value: previous.disposition })
                          : ""
                      }
                      id="disposition"
                      label={t("settings.fields.field.disposition")}
                      onChange={(disposition) =>
                        setForm((current) => ({ ...current, disposition }))
                      }
                      options={DISPOSITION_OPTIONS}
                      value={form.disposition}
                    />
                  ) : null}
                  {showEnergy ? (
                    <ScaleField
                      caption={t("entry.caption.energy")}
                      endLabels={{
                        high: t("entry.energy.high"),
                        low: t("entry.energy.low"),
                      }}
                      hint={
                        previous?.energy != null
                          ? t("entry.previous", { value: previous.energy })
                          : ""
                      }
                      id="energy"
                      label={t("settings.fields.field.energy")}
                      onChange={(energy) =>
                        setForm((current) => ({ ...current, energy }))
                      }
                      options={ENERGY_OPTIONS}
                      value={form.energy}
                    />
                  ) : null}
                  {showAlcohol ? (
                    <ScaleField
                      caption={t("entry.caption.alcohol")}
                      hint={
                        previous?.alcohol != null
                          ? t("entry.previous", {
                              value:
                                alcoholChoices.find(
                                  (option) => option.value === previous.alcohol,
                                )?.label ?? previous.alcohol,
                            })
                          : ""
                      }
                      id="alcohol"
                      label={t("settings.fields.field.alcohol")}
                      onChange={(alcohol) =>
                        setForm((current) => ({ ...current, alcohol }))
                      }
                      options={alcoholChoices}
                      value={form.alcohol}
                    />
                  ) : null}
                  {showJointPain ? (
                    <JointPainField
                      onChange={(jointPain) =>
                        setForm((current) => ({ ...current, jointPain }))
                      }
                      previous={previous?.jointPain}
                      value={form.jointPain}
                    />
                  ) : null}
                </Card>
              </>
            ) : null}

            {showOffProtocol || showSick ? (
              <>
                <h2 className={sectionTitleClass}>
                  {t("settings.fields.group.context")}
                </h2>
                <Card>
                  {showOffProtocol ? (
                    <FlagField
                      caption={t("entry.caption.offProtocol")}
                      id="field-off-protocol"
                      label={t("settings.fields.field.offProtocol")}
                      onChange={(offProtocol) =>
                        setForm((current) => ({ ...current, offProtocol }))
                      }
                      value={form.offProtocol}
                    />
                  ) : null}
                  {showSick ? (
                    <FlagField
                      id="field-sick"
                      label={t("settings.fields.field.sick")}
                      onChange={(sick) =>
                        setForm((current) => ({ ...current, sick }))
                      }
                      value={form.sick}
                    />
                  ) : null}
                </Card>
              </>
            ) : null}

            {showNotes ? (
              <>
                <h2 className={sectionTitleClass}>
                  <label htmlFor="field-notes">
                    {t("settings.fields.field.notes")}
                  </label>
                </h2>
                <Card>
                  <Textarea
                    className="my-3 resize-none border-transparent bg-muted px-3"
                    id="field-notes"
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        notes: event.target.value,
                      }))
                    }
                    placeholder={t("entry.notesPlaceholder")}
                    rows={3}
                    value={form.notes}
                  />
                </Card>
              </>
            ) : null}

            {isEditing ? (
              <div className="mt-4 flex justify-center">
                <Button
                  onClick={() => setDialog({ kind: "delete" })}
                  type="button"
                  variant="plain-danger"
                >
                  <Trash aria-hidden="true" size={20} />
                  {t("entry.delete.button")}
                </Button>
              </div>
            ) : null}
          </fieldset>
        </form>
      </main>

      <footer
        className="fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-form border-t border-border bg-background px-gutter pt-3 pb-safe-bottom data-keyboard-open:pointer-events-none data-keyboard-open:invisible"
        ref={footerRef}
      >
        <Button
          busy={isSubmitting}
          busyLabel={isEditing ? t("entry.updating") : t("common.saving")}
          disabled={isBusy || data === null || isUnchangedEdit}
          form="registration-form"
          className="w-full"
          type="submit"
        >
          {isEditing ? t("entry.update") : t("common.save")}
        </Button>
      </footer>

      <ConfirmationDialog
        cancelLabel={t("common.keepEditing")}
        confirmLabel={t("common.discard")}
        description={t("entry.discard.description")}
        onConfirm={() => {
          if (dialog?.kind === "discard") {
            dialog.proceed()
          }

          setDialog(null)
        }}
        onOpenChange={(open) => {
          if (!open) {
            setDialog(null)
          }
        }}
        open={dialog?.kind === "discard"}
        title={t("common.discardTitle")}
      />
      <ConfirmationDialog
        confirmLabel={t("common.delete")}
        confirmingLabel={t("common.deleting")}
        description={t("entry.delete.description")}
        isConfirming={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDialog(null)
          }
        }}
        open={dialog?.kind === "delete"}
        title={t("entry.delete.title", {
          date: formatDayMonth(language, date),
        })}
      />
    </div>
  )
}

function DerivedValue({
  unit,
  value,
}: {
  unit?: string
  value: number | null
}) {
  const { language } = useLanguage()
  return (
    <span className="text-base font-medium tabular-nums">
      {value === null ? (
        "—"
      ) : (
        <>
          {formatOneDecimal(language, value)}
          {unit ? (
            <small className="ml-1 text-xs text-muted-foreground">{unit}</small>
          ) : null}
        </>
      )}
    </span>
  )
}
