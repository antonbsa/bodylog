import type { Language, OptionalMeasurementField } from "@contracts/auth"
import { useRef, useState, type SubmitEvent } from "react"
import { useLanguage } from "@/hooks/use-language"
import { useLocation, useSearchParams } from "react-router"
import { CloudSlash } from "@phosphor-icons/react/dist/csr/CloudSlash"
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"
import { Trash } from "@phosphor-icons/react/dist/csr/Trash"

import { formatApiErrorMessage } from "@/lib/error-text"
import {
  useDeleteMeasurement,
  useLastWaist,
  useRegistrationData,
  useSaveMeasurement,
  type RegistrationData,
} from "@/hooks/use-measurements"
import { useUnsavedEditsFlag } from "@/hooks/use-unsaved-edits-flag"
import { useSessionUser } from "@/hooks/use-session-user"
import { useDocumentScroll } from "@/hooks/use-document-scroll"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useToast } from "@/hooks/use-toast"
import { readOrigin, useTabNavigate } from "@/hooks/use-tab-navigate"
import { Card } from "@/components/ui/card"
import { ScreenFooter } from "@/components/screen-footer"
import { screenEnterClass } from "@/components/shell/screen-enter-class"
import { ScreenHeader } from "@/components/screen-header"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { Button } from "@/components/busy-button"
import { LoadError } from "@/components/load-error"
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
import { formErrorMessage, type NumericFieldKey } from "@/lib/measurement-form"
import {
  EMPTY_DRAFT,
  blurField,
  derivedFromDraft,
  editDigits,
  isDraftDirty,
  setFields,
  stepSleep,
  submitDraft,
  syncDraft,
  visibleErrors,
} from "@/routes/registration/lib/entry-draft"
import {
  enabledMeasurementFields,
  isFieldVisible,
} from "@/lib/measurement-fields"
import type { Translate } from "@domain/messages"
import { formatOneDecimal } from "@/lib/number-format"
import { toDisplayValueOrNull, type Units } from "@/lib/units"
import { useUnits } from "@/hooks/use-units"
import { isWaistDue } from "@/lib/last-waist"
import { numericField } from "@/lib/numeric-field"
import type { ListedMeasurement } from "@contracts/measurements"
import { SectionTitle } from "@/components/section-title"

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
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const form = draft.form
  const saveMutation = useSaveMeasurement()
  const deleteMutation = useDeleteMeasurement()
  const isSubmitting = saveMutation.isPending
  const isDeleting = deleteMutation.isPending
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const inputRefs = useRef<
    Partial<Record<NumericFieldKey, HTMLInputElement | null>>
  >({})

  useDocumentScroll()

  // Synced before paint, so another date's values never show.
  if (data !== draft.base) {
    setDraft(syncDraft(draft, data, units))
  }

  const isDirty = data !== null && isDraftDirty(draft, units)
  const isLoading = data === null && loadError === null
  const isEditing = data?.measurement != null
  useUnsavedEditsFlag(isDirty && !isSubmitting && !isDeleting)
  const isUnchangedEdit = isEditing && !isDirty
  const isBusy = isLoading || isSubmitting || isDeleting
  const errors = visibleErrors(draft, units)
  const previous = data?.previous ?? null
  const tracksWaist = enabledFields.includes("waistCm")
  const lastWaist = useLastWaist(date, tracksWaist && writeSnapshot === null)
  const waistDue =
    tracksWaist &&
    data !== null &&
    form.digits.waistCm === "" &&
    isWaistDue(lastWaist)
  const showDerived = isEditing
  const derived = derivedFromDraft(draft, data?.heightCm ?? null, units)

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

  function updateDigits(key: NumericFieldKey, digits: string) {
    const edit = editDigits(draft, key, digits, isShown)

    setDraft(edit.draft)

    if (edit.focus) {
      inputRefs.current[edit.focus]?.focus()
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
      error: errors[key] ? formErrorMessage(errors[key], t) : "",
      hint: formatPreviousValue(language, t, previous, key, units),
      id: `field-${key}`,
      inputRef: (element: HTMLInputElement | null) => {
        inputRefs.current[key] = element
      },
      metric: key,
      onBlur: () => setDraft((current) => blurField(current, key)),
      onDigitsChange: (digits: string) => updateDigits(key, digits),
    }
  }

  /** Waist is measured about once a week, so its hint reaches past the previous record; an account that hid it keeps the plain hint. */
  function waistProps() {
    const props = fieldProps("waistCm")

    if (!tracksWaist) {
      return props
    }

    return {
      ...props,
      due: waistDue,
      hint: lastWaist
        ? t("entry.lastWaist", {
            count: lastWaist.ageInDays,
            value: numericField("waistCm", units).format(
              lastWaist.waistCm,
              language,
            ),
          })
        : "",
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isBusy || isUnchangedEdit) {
      return
    }

    const result = submitDraft(draft, units)

    setDraft(result.draft)

    if (result.kind === "invalid") {
      const input = inputRefs.current[result.firstInvalid]

      input?.focus()
      input?.scrollIntoView({ block: "center" })
      return
    }

    setWriteSnapshot(data)
    saveMutation.mutate(
      { date, input: result.input },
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
      { date },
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
      <ScreenHeader
        action={
          <>
            {online ? null : (
              <span className={badgeClass(true)} role="status">
                <CloudSlash aria-hidden="true" size={14} weight="bold" />
              </span>
            )}
            {badge}
          </>
        }
        cancel={
          <Button
            disabled={isSubmitting || isDeleting}
            onClick={() => afterDiscardCheck(leave)}
            type="button"
            variant="plain"
          >
            {t("common.cancel")}
          </Button>
        }
        sticky
        title={<h1 className="sr-only">{t("entry.title")}</h1>}
      >
        <div className="-mt-1 px-gutter pb-2">
          <RegistrationDateBar
            date={date}
            onDateChange={changeDate}
            today={today}
          />
        </div>
      </ScreenHeader>

      <main className={cn("px-gutter pb-clear-footer", screenEnterClass)}>
        <form id="registration-form" noValidate onSubmit={handleSubmit}>
          <fieldset className="min-w-0" disabled={isBusy}>
            {loadError ? (
              <LoadError
                className="pt-4"
                message={loadError}
                onRetry={reload}
              />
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

            <SectionTitle>{t("settings.fields.group.scale")}</SectionTitle>
            <Card>
              <NumberField {...fieldProps("weightKg")} />
              {BALANCE_OPTIONAL_FIELDS.filter(isShown).map((key) => (
                <NumberField key={key} {...fieldProps(key)} />
              ))}
            </Card>

            {showDerived ? (
              <>
                <SectionTitle>{t("entry.section.calculated")}</SectionTitle>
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
                <SectionTitle>{t("entry.section.measures")}</SectionTitle>
                <Card
                  className={cn(
                    waistDue && "bg-due ring-1 ring-due-border ring-inset",
                  )}
                >
                  <NumberField {...waistProps()} />
                </Card>
              </>
            ) : null}

            {showSleep ||
            showDisposition ||
            showEnergy ||
            showAlcohol ||
            showJointPain ? (
              <>
                <SectionTitle>{t("settings.fields.group.state")}</SectionTitle>
                <Card>
                  {showSleep ? (
                    <NumberField
                      {...fieldProps("sleepHours")}
                      caption={t("entry.caption.sleep")}
                      onStep={(direction) => {
                        setDraft(
                          stepSleep(
                            draft,
                            direction,
                            previous?.sleepHours ?? null,
                          ),
                        )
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
                      metric="disposition"
                      onChange={(disposition) =>
                        setDraft((current) =>
                          setFields(current, { disposition }),
                        )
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
                      metric="energy"
                      onChange={(energy) =>
                        setDraft((current) => setFields(current, { energy }))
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
                      metric="alcohol"
                      onChange={(alcohol) =>
                        setDraft((current) => setFields(current, { alcohol }))
                      }
                      options={alcoholChoices}
                      value={form.alcohol}
                    />
                  ) : null}
                  {showJointPain ? (
                    <JointPainField
                      onChange={(jointPain) =>
                        setDraft((current) => setFields(current, { jointPain }))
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
                <SectionTitle>
                  {t("settings.fields.group.context")}
                </SectionTitle>
                <Card>
                  {showOffProtocol ? (
                    <FlagField
                      caption={t("entry.caption.offProtocol")}
                      id="field-off-protocol"
                      label={t("settings.fields.field.offProtocol")}
                      metric="offProtocol"
                      onChange={(offProtocol) =>
                        setDraft((current) =>
                          setFields(current, { offProtocol }),
                        )
                      }
                      value={form.offProtocol}
                    />
                  ) : null}
                  {showSick ? (
                    <FlagField
                      id="field-sick"
                      label={t("settings.fields.field.sick")}
                      metric="sick"
                      onChange={(sick) =>
                        setDraft((current) => setFields(current, { sick }))
                      }
                      value={form.sick}
                    />
                  ) : null}
                </Card>
              </>
            ) : null}

            {showNotes ? (
              <>
                <SectionTitle>
                  <label htmlFor="field-notes">
                    {t("settings.fields.field.notes")}
                  </label>
                </SectionTitle>
                <Card>
                  <Textarea
                    className="my-3 resize-none border-transparent bg-muted px-3"
                    id="field-notes"
                    onChange={(event) =>
                      setDraft((current) =>
                        setFields(current, { notes: event.target.value }),
                      )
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

      <ScreenFooter>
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
      </ScreenFooter>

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
