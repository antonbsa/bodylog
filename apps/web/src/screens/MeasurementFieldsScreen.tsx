import { useRef } from "react"
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router"

import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import { JOINT_KEYS, JOINT_LABELS } from "../../../../domain/joints"
import { formatApiErrorMessage } from "../../../../infra/errors"
import type {
  OptionalMeasurementField,
  SessionUser,
  UpdateProfileRequest,
} from "../../../../types/auth"
import type { JointKey } from "../../../../types/measurements"
import { updateProfile } from "../api/auth"
import { queryKeys } from "../api/queryKeys"
import { useSessionUser } from "../hooks/useSessionUser"
import { useToast } from "../hooks/useToast"
import {
  enabledMeasurementFields,
  toggleMeasurementField,
  toggleTrackedJoint,
} from "../utils/measurement-fields"
import { PageTitle } from "./components/PageTitle"
import { SettingsRowText, settingsRowClass } from "./components/SettingsRow"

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
    fields: [
      { key: "sleepHours", label: "Sono" },
      { key: "disposition", label: "Disposição" },
      { key: "energy", label: "Energia" },
      { key: "alcohol", label: "Álcool" },
    ],
    id: "state",
    title: "Como você está",
  },
  {
    fields: [
      { key: "offProtocol", label: "Pesagem fora do padrão" },
      { key: "sick", label: "Doente / com sintomas" },
    ],
    id: "context",
    title: "Contexto",
  },
  {
    fields: [
      { key: "waistCm", label: "Cintura" },
      { key: "notes", label: "Notas" },
    ],
    id: "other",
    title: "Outros",
  },
]

/** The session lists a switch group edits; each save sends one of them whole. */
type ListKey = "measurementFields" | "trackedJoints"

// A request that never answers would hold every later save in the queue behind it.
const SAVE_TIMEOUT_MS = 15_000

const groupTitleClass = "pt-3 text-xs font-semibold text-muted-foreground"

/** Ajustes subscreen that picks which optional fields Registro, Início, Tendências and Histórico show (ADR 0052) and which joints Registro asks pain for (ADR 0058); each switch saves at once. */
export function MeasurementFieldsScreen() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const user = useSessionUser().data ?? null
  const enabled = enabledMeasurementFields(user)
  // Saves run one after another so the server applies them in click order; only the latest one writes the cache.
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve())
  const latestSave = useRef(0)
  // A save carries only its own list, so a failure is superseded only by a later save of the same list.
  const latestSaveOf = useRef<Record<ListKey, number>>({
    measurementFields: 0,
    trackedJoints: 0,
  })
  const confirmed = useRef<Pick<SessionUser, ListKey> | null>(
    user && pickLists(user),
  )

  if (user && confirmed.current === null) {
    confirmed.current = pickLists(user)
  }

  function saveList<K extends ListKey>(key: K, next: SessionUser[K]) {
    const current = queryClient.getQueryData<SessionUser>(queryKeys.sessionUser)

    if (!current) {
      return
    }

    const save = ++latestSave.current

    latestSaveOf.current[key] = save
    queryClient.setQueryData(queryKeys.sessionUser, { ...current, [key]: next })

    saveQueue.current = saveQueue.current.then(() =>
      updateProfile(
        { [key]: next } as UpdateProfileRequest,
        AbortSignal.timeout(SAVE_TIMEOUT_MS),
      )
        .then((updated) => {
          confirmed.current = pickLists(updated)

          if (save === latestSave.current) {
            queryClient.setQueryData(queryKeys.sessionUser, updated)
          }
        })
        .catch((error: unknown) => {
          // A superseded failure stays silent: the later save of the same list carries its change.
          if (save !== latestSaveOf.current[key]) {
            return
          }

          // Only this list reverts; other profile edits made since stay.
          queryClient.setQueryData<SessionUser>(
            queryKeys.sessionUser,
            (cached) =>
              cached && { ...cached, [key]: confirmed.current?.[key] ?? [] },
          )
          toast.showError(formatApiErrorMessage(error))
        }),
    )
  }

  function handleToggle(field: OptionalMeasurementField, on: boolean) {
    const current = queryClient.getQueryData<SessionUser>(queryKeys.sessionUser)

    if (current) {
      saveList(
        "measurementFields",
        toggleMeasurementField(enabledMeasurementFields(current), field, on),
      )
    }
  }

  function handleJointToggle(joint: JointKey, on: boolean) {
    const current = queryClient.getQueryData<SessionUser>(queryKeys.sessionUser)

    if (current) {
      saveList(
        "trackedJoints",
        toggleTrackedJoint(current.trackedJoints, joint, on),
      )
    }
  }

  return (
    <>
      <Link
        aria-label="Voltar"
        className="mt-2 grid size-tap place-items-center rounded-full border border-border bg-card text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        to="/ajustes"
      >
        <CaretLeft aria-hidden="true" size={22} weight="bold" />
      </Link>
      <PageTitle>Campos do registro</PageTitle>
      <Card aria-label="Campos do registro" className="py-0 pb-3" role="region">
        {GROUPS.map((group) => (
          <div
            aria-labelledby={`fields-group-${group.id}`}
            key={group.id}
            role="group"
          >
            <h2 className={groupTitleClass} id={`fields-group-${group.id}`}>
              {group.title}
            </h2>
            {group.id === "scale" ? (
              <div className={cn(settingsRowClass, "text-muted-foreground")}>
                <SettingsRowText>Peso</SettingsRowText>
                <span className="text-sm">Sempre visível</span>
              </div>
            ) : null}
            {group.fields.map((field) => (
              <SwitchRow
                checked={enabled.includes(field.key)}
                disabled={user === null}
                id={`field-switch-${field.key}`}
                key={field.key}
                label={field.label}
                onCheckedChange={(on) => handleToggle(field.key, on)}
              />
            ))}
          </div>
        ))}
        <div aria-labelledby="fields-group-joints" role="group">
          <h2 className={groupTitleClass} id="fields-group-joints">
            Dor por articulação
          </h2>
          {JOINT_KEYS.map((joint) => (
            <SwitchRow
              checked={user?.trackedJoints.includes(joint) ?? false}
              disabled={user === null}
              id={`joint-switch-${joint}`}
              key={joint}
              label={JOINT_LABELS[joint]}
              onCheckedChange={(on) => handleJointToggle(joint, on)}
            />
          ))}
        </div>
      </Card>
    </>
  )
}

function pickLists(user: SessionUser): Pick<SessionUser, ListKey> {
  return {
    measurementFields: user.measurementFields,
    trackedJoints: user.trackedJoints,
  }
}

function SwitchRow({
  checked,
  disabled,
  id,
  label,
  onCheckedChange,
}: {
  checked: boolean
  disabled: boolean
  id: string
  label: string
  onCheckedChange: (on: boolean) => void
}) {
  return (
    <Label
      className={cn(settingsRowClass, "cursor-pointer font-normal")}
      htmlFor={id}
    >
      {label}
      <Switch
        checked={checked}
        disabled={disabled}
        id={id}
        onCheckedChange={onCheckedChange}
      />
    </Label>
  )
}
