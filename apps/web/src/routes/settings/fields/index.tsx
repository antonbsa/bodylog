import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { Link } from "react-router"

import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import { formatApiErrorMessage } from "@errors"
import { JOINT_PAIN_LABEL } from "@domain/joints"
import type { OptionalMeasurementField } from "@contracts/auth"
import {
  useSessionUser,
  useToggleMeasurementField,
} from "@/hooks/use-session-user"
import { useToast } from "@/hooks/use-toast"
import { enabledMeasurementFields } from "@/lib/measurement-fields"
import { PageTitle } from "@/components/page-title"
import {
  SettingsRowText,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"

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
      { key: "jointPain", label: JOINT_PAIN_LABEL },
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

const groupTitleClass = "pt-3 text-xs font-semibold text-muted-foreground"

/** Ajustes subscreen that picks which optional fields Registro, Início, Tendências and Histórico show (ADR 0052); each switch saves at once. */
export function MeasurementFieldsScreen() {
  const toast = useToast()
  const user = useSessionUser().data ?? null
  const enabled = enabledMeasurementFields(user)
  const handleToggle = useToggleMeasurementField((error) =>
    toast.showError(formatApiErrorMessage(error)),
  )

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
      </Card>
    </>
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
