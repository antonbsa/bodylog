import { useEffect, useMemo, useRef, useState, type SubmitEvent } from "react"
import { useLocation, useSearchParams } from "react-router"
import { useQueryClient, type QueryClient } from "@tanstack/react-query"
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"
import { Trash } from "@phosphor-icons/react/dist/csr/Trash"

import { JOINT_LABELS } from "../../../../domain/joints"
import { formatApiErrorMessage } from "../../../../infra/errors"
import { deleteMeasurement, saveMeasurementByDate } from "../api/measurements"
import { invalidateMeasurementData, queryKeys } from "../api/queryKeys"
import {
  useRegistrationData,
  type RegistrationData,
} from "../hooks/useRegistrationData"
import { useSessionUser } from "../hooks/useSessionUser"
import { useKeyboardOpenFlag } from "../hooks/useKeyboardOpenFlag"
import { useToast } from "../hooks/useToast"
import { readOrigin, useTabNavigate } from "../hooks/useTabNavigate"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { Button } from "../components/Button"
import { LoadingText } from "../components/LoadingText"
import { ConfirmationDialog } from "./components/ConfirmationDialog"
import { FlagField } from "./components/FlagField"
import { ScaleField, type ScaleOption } from "./components/ScaleField"
import { NumberField } from "./components/NumberField"
import { RegistrationDateBar } from "./components/RegistrationDateBar"
import {
  formatDayMonth,
  getTodayIsoDate,
  isPastOrTodayIsoDate,
} from "../utils/date-format"
import {
  EMPTY_FORM,
  NUMERIC_FIELDS,
  NUMERIC_FIELD_ORDER,
  buildMeasurementInput,
  deriveFromForm,
  formFromMeasurement,
  isSameForm,
  nextFieldToFocus,
  stepSleepDigits,
  validateForm,
  withJointPain,
  type FormValues,
  type NumericFieldKey,
} from "../utils/measurement-form"
import {
  enabledMeasurementFields,
  isFieldVisible,
  shownJoints,
} from "../utils/measurement-fields"
import { formatOneDecimal } from "../utils/number-format"
import { formatMaskedDigits, numberToMaskedDigits } from "../utils/numeric-mask"
import type { OptionalMeasurementField } from "../../../../types/auth"
import type { ListedMeasurement } from "../types"

/** Awaits fresh data for what Início reads, so it never mounts on pre-write cache; failed refetches don't throw. */
async function refreshHomeData(queryClient: QueryClient) {
  const today = getTodayIsoDate()

  // Invalidation refetches only active queries; Início's queries are inactive while Registro is open.
  await Promise.all([
    invalidateMeasurementData(queryClient),
    ...[
      queryKeys.dashboard,
      queryKeys.measurementByDate(today),
      queryKeys.previousMeasurement(today),
    ].map((queryKey) =>
      queryClient.refetchQueries({ exact: true, queryKey, type: "inactive" }),
    ),
  ])
}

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
const JOINT_PAIN_OPTIONS = numberOptions([0, 1, 2, 3, 4, 5])
const ALCOHOL_OPTIONS: ScaleOption[] = [
  { detail: "0", label: "Nenhum", value: 0 },
  { detail: "1–2", label: "Pouco", value: 1 },
  { detail: "3–4", label: "Moderado", value: 2 },
  { detail: "5+", label: "Muito", value: 3 },
]

const BALANCE_OPTIONAL_FIELDS = [
  "bodyFatPercentage",
  "musclePercentage",
  "restingMetabolismKcal",
] as const

function formatPreviousValue(
  previous: ListedMeasurement | null,
  key: NumericFieldKey,
): string {
  const value = previous?.[key] ?? null

  if (value === null) {
    return ""
  }

  const { decimals } = NUMERIC_FIELDS[key]

  return `anterior: ${formatMaskedDigits(numberToMaskedDigits(value, decimals), decimals)}`
}

export function RegistrationScreen() {
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const { navigate, replace } = useTabNavigate()
  const queryClient = useQueryClient()
  const today = getTodayIsoDate()
  const requestedDate = searchParams.get("data")
  const date = isPastOrTodayIsoDate(requestedDate) ? requestedDate : today

  const { data: liveData, error: loadError, reload } = useRegistrationData(date)
  // Frozen during a save/delete so the post-write refetch doesn't redraw Registro before it leaves.
  const [writeSnapshot, setWriteSnapshot] = useState<RegistrationData | null>(
    null,
  )
  const data = writeSnapshot ?? liveData
  const toast = useToast()
  const sessionUser = useSessionUser().data
  const enabledFields = enabledMeasurementFields(sessionUser)
  const [form, setForm] = useState<FormValues>(EMPTY_FORM)
  const [touched, setTouched] = useState<
    Partial<Record<NumericFieldKey, true>>
  >({})
  const [showAllErrors, setShowAllErrors] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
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
      !isSameForm(form, formFromMeasurement(syncedData.measurement))

    setSyncedData(data)

    if (!isSameDate || !hasEdits) {
      setForm(formFromMeasurement(data?.measurement ?? null))
      setTouched({})
      changedFields.current.clear()
      setShowAllErrors(false)
    }
  }

  const baseline = useMemo(
    () => formFromMeasurement(data?.measurement ?? null),
    [data],
  )
  const isDirty = data !== null && !isSameForm(form, baseline)
  const isLoading = data === null && loadError === null
  const isEditing = data?.measurement != null
  const isUnchangedEdit = isEditing && !isDirty
  const isBusy = isLoading || isSubmitting || isDeleting
  const errors = validateForm(form)
  const previous = data?.previous ?? null
  const showDerived = isEditing
  const derived = isEditing
    ? deriveFromForm(form, data?.heightCm ?? null)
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
  const joints = shownJoints(
    sessionUser?.trackedJoints ?? [],
    data?.measurement,
  )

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
    // The origin entry was replaced, so history back can't reach it; a deep link has no origin and lands on Início.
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

    // Keeps the origin state, which setSearchParams would otherwise drop, so Cancelar still finds the tab.
    afterDiscardCheck(() =>
      setSearchParams({ data: next }, { replace, state: location.state }),
    )
  }

  function fieldProps(key: NumericFieldKey) {
    return {
      config: NUMERIC_FIELDS[key],
      digits: form.digits[key],
      error: visibleError(key),
      hint: formatPreviousValue(previous, key),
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

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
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

    const input = buildMeasurementInput(form)

    if (!input) {
      return
    }

    setIsSubmitting(true)
    setWriteSnapshot(data)

    try {
      await saveMeasurementByDate(date, input)
      await refreshHomeData(queryClient)
      toast.showSuccess(`Medida de ${formatDayMonth(date)} salva`)
      navigate("/")
    } catch (error) {
      toast.showError(formatApiErrorMessage(error))
      setWriteSnapshot(null)
      setIsSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!data?.measurement) {
      return
    }

    setIsDeleting(true)
    setWriteSnapshot(data)

    try {
      await deleteMeasurement(data.measurement.id)
      await refreshHomeData(queryClient)
      toast.showSuccess(`Medida de ${formatDayMonth(date)} excluída`)
      navigate("/")
    } catch (error) {
      toast.showError(formatApiErrorMessage(error))
      setWriteSnapshot(null)
      setIsDeleting(false)
      setDialog(null)
    }
  }

  const badge = isLoading ? (
    <span className={badgeClass(true)} role="status">
      <LoadingText>Carregando…</LoadingText>
    </span>
  ) : loadError ? null : isEditing ? (
    <span className={badgeClass(true)} role="status">
      <PencilSimple aria-hidden="true" size={14} weight="bold" />
      Editando
    </span>
  ) : (
    <span className={badgeClass(false)} role="status">
      <Plus aria-hidden="true" size={14} weight="bold" />
      Nova medida
    </span>
  )

  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-form bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-gutter pt-safe-top pb-2">
        <h1 className="sr-only">Registrar medida</h1>
        <div className="flex items-center justify-between gap-3">
          <Button
            className="-ml-4"
            disabled={isSubmitting || isDeleting}
            onClick={() => afterDiscardCheck(leave)}
            type="button"
            variant="plain"
          >
            Cancelar
          </Button>
          {badge}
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
                  Tentar novamente
                </Button>
              </div>
            ) : null}

            <h2 className={sectionTitleClass}>Balança</h2>
            <Card>
              <NumberField {...fieldProps("weightKg")} />
              {BALANCE_OPTIONAL_FIELDS.filter(isShown).map((key) => (
                <NumberField key={key} {...fieldProps(key)} />
              ))}
            </Card>

            {showDerived ? (
              <>
                <h2 className={sectionTitleClass}>Calculados</h2>
                <Card>
                  <div
                    aria-label="Valores calculados, somente leitura"
                    className="grid grid-cols-3 gap-2 py-3"
                    role="group"
                  >
                    <div>
                      <span className="block text-xs text-muted-foreground">
                        IMC
                      </span>
                      <DerivedValue value={derived?.bmi ?? null} />
                    </div>
                    {showBodyFat ? (
                      <div>
                        <span className="block text-xs text-muted-foreground">
                          Gordura
                        </span>
                        <DerivedValue
                          unit="kg"
                          value={derived?.bodyFatKg ?? null}
                        />
                      </div>
                    ) : null}
                    {showMuscle ? (
                      <div>
                        <span className="block text-xs text-muted-foreground">
                          Músculo
                        </span>
                        <DerivedValue
                          unit="kg"
                          value={derived?.muscleKg ?? null}
                        />
                      </div>
                    ) : null}
                  </div>
                </Card>
              </>
            ) : null}

            {showWaist ? (
              <>
                <h2 className={sectionTitleClass}>Medidas</h2>
                <Card>
                  <NumberField {...fieldProps("waistCm")} />
                </Card>
              </>
            ) : null}

            {showSleep ||
            showDisposition ||
            showEnergy ||
            showAlcohol ||
            joints.length > 0 ? (
              <>
                <h2 className={sectionTitleClass}>Como você está</h2>
                <Card>
                  {showSleep ? (
                    <NumberField
                      {...fieldProps("sleepHours")}
                      caption="noite passada"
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
                      caption="agora, ao acordar"
                      endLabels={{ high: "Disposto", low: "Indisposto" }}
                      hint={
                        previous?.disposition != null
                          ? `anterior: ${previous.disposition}`
                          : ""
                      }
                      id="disposition"
                      label="Disposição"
                      onChange={(disposition) =>
                        setForm((current) => ({ ...current, disposition }))
                      }
                      options={DISPOSITION_OPTIONS}
                      value={form.disposition}
                    />
                  ) : null}
                  {showEnergy ? (
                    <ScaleField
                      caption="ontem, ao longo do dia"
                      endLabels={{ high: "Com energia", low: "Sem energia" }}
                      hint={
                        previous?.energy != null
                          ? `anterior: ${previous.energy}`
                          : ""
                      }
                      id="energy"
                      label="Energia"
                      onChange={(energy) =>
                        setForm((current) => ({ ...current, energy }))
                      }
                      options={ENERGY_OPTIONS}
                      value={form.energy}
                    />
                  ) : null}
                  {showAlcohol ? (
                    <ScaleField
                      caption="ontem; 1 dose = lata de cerveja, taça de vinho ou dose de destilado"
                      hint={
                        previous?.alcohol != null
                          ? `anterior: ${ALCOHOL_OPTIONS.find((option) => option.value === previous.alcohol)?.label ?? previous.alcohol}`
                          : ""
                      }
                      id="alcohol"
                      label="Álcool"
                      onChange={(alcohol) =>
                        setForm((current) => ({ ...current, alcohol }))
                      }
                      options={ALCOHOL_OPTIONS}
                      value={form.alcohol}
                    />
                  ) : null}
                  {joints.map((joint) => (
                    <ScaleField
                      caption="últimas 24h"
                      endLabels={{ high: "Dor forte", low: "Sem dor" }}
                      hint={
                        previous?.jointPain[joint] != null
                          ? `anterior: ${previous.jointPain[joint]}`
                          : ""
                      }
                      id={`joint-pain-${joint}`}
                      key={joint}
                      label={`Dor · ${JOINT_LABELS[joint]}`}
                      onChange={(level) =>
                        setForm((current) => ({
                          ...current,
                          jointPain: withJointPain(
                            current.jointPain,
                            joint,
                            level,
                          ),
                        }))
                      }
                      options={JOINT_PAIN_OPTIONS}
                      value={form.jointPain[joint] ?? null}
                    />
                  ))}
                </Card>
              </>
            ) : null}

            {showOffProtocol || showSick ? (
              <>
                <h2 className={sectionTitleClass}>Contexto</h2>
                <Card>
                  {showOffProtocol ? (
                    <FlagField
                      caption="outro horário, após comer/beber/treinar ou outra balança"
                      id="field-off-protocol"
                      label="Pesagem fora do padrão"
                      onChange={(offProtocol) =>
                        setForm((current) => ({ ...current, offProtocol }))
                      }
                      value={form.offProtocol}
                    />
                  ) : null}
                  {showSick ? (
                    <FlagField
                      id="field-sick"
                      label="Doente / com sintomas"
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
                  <label htmlFor="field-notes">Notas</label>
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
                    placeholder="Opcional"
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
                  Excluir medida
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
          busyLabel={isEditing ? "Atualizando…" : "Salvando…"}
          disabled={isBusy || data === null || isUnchangedEdit}
          form="registration-form"
          className="w-full"
          type="submit"
        >
          {isEditing ? "Atualizar" : "Salvar"}
        </Button>
      </footer>

      <ConfirmationDialog
        cancelLabel="Continuar editando"
        confirmLabel="Descartar"
        description="Os valores digitados nesta medida serão perdidos."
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
        title="Descartar alterações?"
      />
      <ConfirmationDialog
        confirmLabel="Excluir"
        confirmingLabel="Excluindo…"
        description="Esta medida será removida do histórico."
        isConfirming={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDialog(null)
          }
        }}
        open={dialog?.kind === "delete"}
        title={
          <>
            Excluir medida de <strong>{formatDayMonth(date)}</strong>?
          </>
        }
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
  return (
    <span className="text-base font-medium tabular-nums">
      {value === null ? (
        "—"
      ) : (
        <>
          {formatOneDecimal(value)}
          {unit ? (
            <small className="ml-1 text-xs text-muted-foreground">{unit}</small>
          ) : null}
        </>
      )}
    </span>
  )
}
