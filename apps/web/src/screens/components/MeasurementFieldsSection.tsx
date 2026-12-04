import { useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import { formatApiErrorMessage } from "../../../../../infra/errors"
import type {
  OptionalMeasurementField,
  SessionUser,
} from "../../../../../types/auth"
import { updateProfile } from "../../api/auth"
import { queryKeys } from "../../api/queryKeys"
import { useSessionUser } from "../../hooks/useSessionUser"
import { useToast } from "../../hooks/useToast"
import {
  enabledMeasurementFields,
  toggleMeasurementField,
} from "../../utils/measurement-fields"
import {
  SettingsRowText,
  SettingsSection,
  settingsRowClass,
} from "./SettingsRow"

const GROUPS: Array<{
  fields: Array<{ key: OptionalMeasurementField; label: string }>
  id: string
  title: string
}> = [
  {
    fields: [
      { key: "bodyFatPercentage", label: "Gordura" },
      { key: "musclePercentage", label: "Músculo" },
      { key: "restingMetabolismKcal", label: "Metabolismo" },
    ],
    id: "scale",
    title: "Balança",
  },
  {
    fields: [{ key: "waistCm", label: "Cintura" }],
    id: "measures",
    title: "Medidas",
  },
  {
    fields: [
      { key: "sleepHours", label: "Sono" },
      { key: "disposition", label: "Disposição" },
      { key: "energy", label: "Energia" },
      { key: "jointPain", label: "Dor" },
      { key: "alcohol", label: "Álcool" },
    ],
    id: "state",
    title: "Como você está",
  },
  {
    fields: [
      { key: "offProtocol", label: "Medição fora do protocolo" },
      { key: "sick", label: "Doente / com sintomas" },
    ],
    id: "context",
    title: "Contexto",
  },
  { fields: [{ key: "notes", label: "Notas" }], id: "notes", title: "Notas" },
]

// A request that never answers would hold every later save in the queue behind it.
const SAVE_TIMEOUT_MS = 15_000

const groupTitleClass = "pt-3 text-xs font-semibold text-muted-foreground"

/** Ajustes group that picks which optional fields Registro, Início, Tendências and Histórico show (ADR 0052); each switch saves at once. */
export function MeasurementFieldsSection() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const user = useSessionUser().data ?? null
  const enabled = enabledMeasurementFields(user)
  // Saves run one after another so the server applies them in click order; only the latest one writes the cache.
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve())
  const latestSave = useRef(0)
  const confirmedFields = useRef(user?.measurementFields ?? null)

  if (user && confirmedFields.current === null) {
    confirmedFields.current = user.measurementFields
  }

  function handleToggle(field: OptionalMeasurementField, on: boolean) {
    const current = queryClient.getQueryData<SessionUser>(queryKeys.sessionUser)

    if (!current) {
      return
    }

    const next = toggleMeasurementField(
      enabledMeasurementFields(current),
      field,
      on,
    )
    const save = ++latestSave.current

    queryClient.setQueryData(queryKeys.sessionUser, {
      ...current,
      measurementFields: next,
    })

    saveQueue.current = saveQueue.current.then(() =>
      updateProfile(
        { measurementFields: next },
        AbortSignal.timeout(SAVE_TIMEOUT_MS),
      )
        .then((updated) => {
          confirmedFields.current = updated.measurementFields

          if (save === latestSave.current) {
            queryClient.setQueryData(queryKeys.sessionUser, updated)
          }
        })
        .catch((error: unknown) => {
          // A superseded failure stays silent: the later save carries its change.
          if (save !== latestSave.current) {
            return
          }

          // Only the field list reverts; other profile edits made since stay.
          queryClient.setQueryData<SessionUser>(
            queryKeys.sessionUser,
            (cached) =>
              cached && {
                ...cached,
                measurementFields: confirmedFields.current ?? [],
              },
          )
          toast.showError(formatApiErrorMessage(error))
        }),
    )
  }

  return (
    <SettingsSection
      className="divide-y-0"
      id="measurement-fields-title"
      title="Campos do registro"
    >
      {GROUPS.map((group) => (
        <div
          aria-labelledby={`fields-group-${group.id}`}
          key={group.id}
          role="group"
        >
          <h3 className={groupTitleClass} id={`fields-group-${group.id}`}>
            {group.title}
          </h3>
          {group.id === "scale" ? (
            <div className={cn(settingsRowClass, "text-muted-foreground")}>
              <SettingsRowText>Peso</SettingsRowText>
              <span className="text-sm">Sempre visível</span>
            </div>
          ) : null}
          {group.fields.map((field) => (
            <FieldRow
              checked={enabled.includes(field.key)}
              disabled={user === null}
              field={field}
              key={field.key}
              onToggle={handleToggle}
            />
          ))}
        </div>
      ))}
    </SettingsSection>
  )
}

function FieldRow({
  checked,
  disabled,
  field,
  onToggle,
}: {
  checked: boolean
  disabled: boolean
  field: { key: OptionalMeasurementField; label: string }
  onToggle: (field: OptionalMeasurementField, on: boolean) => void
}) {
  return (
    <Label
      className={cn(settingsRowClass, "cursor-pointer font-normal")}
      htmlFor={`field-switch-${field.key}`}
    >
      {field.label}
      <Switch
        checked={checked}
        disabled={disabled}
        id={`field-switch-${field.key}`}
        onCheckedChange={(on) => onToggle(field.key, on)}
      />
    </Label>
  )
}
