import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { Link } from "react-router"

import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import { formatApiErrorMessage } from "@/lib/error-text"
import type { OptionalMeasurementField } from "@contracts/auth"
import {
  useSessionUser,
  useToggleMeasurementField,
} from "@/hooks/use-session-user"
import { useLanguage } from "@/hooks/use-language"
import { useToast } from "@/hooks/use-toast"
import { enabledMeasurementFields } from "@/lib/measurement-fields"
import { PageTitle } from "@/components/page-title"
import {
  SettingsRowText,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"

const GROUPS: Array<{
  fields: OptionalMeasurementField[]
  id: "scale" | "state" | "context" | "other"
}> = [
  {
    fields: ["bodyFatPercentage", "musclePercentage", "restingMetabolismKcal"],
    id: "scale",
  },
  {
    fields: ["sleepHours", "disposition", "energy", "alcohol", "jointPain"],
    id: "state",
  },
  { fields: ["offProtocol", "sick"], id: "context" },
  { fields: ["waistCm", "notes"], id: "other" },
]

const groupTitleClass = "pt-3 text-xs font-semibold text-muted-foreground"

/** Settings subscreen that picks which optional fields Entry, Home, Trends and History show (ADR 0052); each switch saves at once. */
export function MeasurementFieldsScreen() {
  const toast = useToast()
  const { language, t } = useLanguage()
  const user = useSessionUser().data ?? null
  const enabled = enabledMeasurementFields(user)
  const handleToggle = useToggleMeasurementField((error) =>
    toast.showError(formatApiErrorMessage(language, error)),
  )

  return (
    <>
      <Link
        aria-label={t("settings.fields.back")}
        className="mt-2 grid size-tap place-items-center rounded-full border border-border bg-card text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        to="/settings"
      >
        <CaretLeft aria-hidden="true" size={22} weight="bold" />
      </Link>
      <PageTitle>{t("settings.fields.title")}</PageTitle>
      <Card
        aria-label={t("settings.fields.title")}
        className="py-0 pb-3"
        role="region"
      >
        {GROUPS.map((group) => (
          <div
            aria-labelledby={`fields-group-${group.id}`}
            key={group.id}
            role="group"
          >
            <h2 className={groupTitleClass} id={`fields-group-${group.id}`}>
              {t(`settings.fields.group.${group.id}`)}
            </h2>
            {group.id === "scale" ? (
              <div className={cn(settingsRowClass, "text-muted-foreground")}>
                <SettingsRowText>
                  {t("settings.fields.field.weightKg")}
                </SettingsRowText>
                <span className="text-sm">
                  {t("settings.fields.alwaysVisible")}
                </span>
              </div>
            ) : null}
            {group.fields.map((field) => (
              <FieldRow
                checked={enabled.includes(field)}
                disabled={user === null}
                field={field}
                key={field}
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
  field: OptionalMeasurementField
  onToggle: (field: OptionalMeasurementField, on: boolean) => void
}) {
  const { t } = useLanguage()

  return (
    <Label
      className={cn(settingsRowClass, "cursor-pointer font-normal")}
      htmlFor={`field-switch-${field}`}
    >
      {t(`settings.fields.field.${field}`)}
      <Switch
        checked={checked}
        disabled={disabled}
        id={`field-switch-${field}`}
        onCheckedChange={(on) => onToggle(field, on)}
      />
    </Label>
  )
}
