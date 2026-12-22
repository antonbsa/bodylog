import { useState } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import { Link } from "react-router"

import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useLanguage } from "@/hooks/use-language"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useSevenDayRecords } from "@/hooks/use-measurements"
import { useSessionUser } from "@/hooks/use-session-user"
import { useToast } from "@/hooks/use-toast"
import { useSaveWaterSettings, useWaterContainers } from "@/hooks/use-water"
import { getTodayIsoDate } from "@/lib/date-format"
import { formatApiErrorMessage } from "@/lib/error-text"
import { formatDisplayNumber } from "@/lib/number-format"
import { needsServerAnswer } from "@/lib/profile-queue"
import { latestWeightKg } from "@/lib/water-amount"
import { cn } from "@/lib/utils"
import { WaterStopTimeDialog } from "@/routes/settings/components/water-stop-time-dialog"
import { WaterTargetDialog } from "@/routes/settings/components/water-target-dialog"
import {
  SettingsRowText,
  SettingsSection,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"

type Editing = "target" | "stop-time" | null

/** Settings group for Water (ADR 0064): the switch, and with it on the target, the stop time and a link to the containers screen. */
export function WaterSection() {
  const { language, t } = useLanguage()
  const toast = useToast()
  const online = useOnlineStatus()
  const user = useSessionUser().data ?? null
  const enabled = user?.waterEnabled === true
  const containers = useWaterContainers(enabled)
  const records = useSevenDayRecords(getTodayIsoDate())
  const saveProfile = useSaveWaterSettings()
  const [editing, setEditing] = useState<Editing>(null)

  function open(next: Editing) {
    saveProfile.reset()
    setEditing(next)
  }

  function close(isSaving: boolean) {
    return (isOpen: boolean) => {
      if (!isOpen && !isSaving) {
        setEditing(null)
      }
    }
  }

  function handleToggle(checked: boolean) {
    saveProfile.mutate(
      { waterEnabled: checked },
      {
        onError: (error) =>
          toast.showError(formatApiErrorMessage(language, error)),
      },
    )
  }

  function saveWindowOrTarget(
    update: { waterStopTime: string } | { waterTargetMl: number },
  ) {
    saveProfile.mutate(update, { onSuccess: () => setEditing(null) })
  }

  return (
    <>
      <SettingsSection
        className="divide-y-0"
        id="water-title"
        title={t("settings.water.section")}
      >
        <Label
          className={cn(settingsRowClass, "cursor-pointer font-normal")}
          htmlFor="water-switch"
        >
          {t("settings.water.label")}
          <Switch
            checked={enabled}
            disabled={
              user === null ||
              saveProfile.isPending ||
              (!online && needsServerAnswer({ waterEnabled: !enabled }, user))
            }
            id="water-switch"
            onCheckedChange={handleToggle}
          />
        </Label>
        <Collapsible open={enabled}>
          <CollapsibleContent>
            <div className="divide-y divide-border border-t border-border">
              <button
                className={settingsRowClass}
                onClick={() => open("target")}
                type="button"
              >
                {t("settings.water.target")}
                <span className="flex items-center gap-1 text-muted-foreground tabular-nums">
                  {user?.waterTargetMl == null
                    ? "—"
                    : `${formatDisplayNumber(language, user.waterTargetMl)} ml`}
                  <CaretRight aria-hidden size={20} weight="bold" />
                </span>
              </button>
              <button
                className={settingsRowClass}
                onClick={() => open("stop-time")}
                type="button"
              >
                <SettingsRowText note={t("settings.water.stopTimeHint")}>
                  {t("settings.water.stopTime")}
                </SettingsRowText>
                <span className="flex items-center gap-1 text-muted-foreground tabular-nums">
                  {user?.waterStopTime ?? "—"}
                  <CaretRight aria-hidden size={20} weight="bold" />
                </span>
              </button>
              <Link
                className={settingsRowClass}
                to="/settings/water/containers"
              >
                {t("settings.water.containers")}
                <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
                  <span className="truncate">
                    {containers.data?.find((container) => container.isDefault)
                      ?.name ?? "—"}
                  </span>
                  <CaretRight
                    aria-hidden
                    className="flex-none"
                    size={20}
                    weight="bold"
                  />
                </span>
              </Link>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </SettingsSection>

      <WaterTargetDialog
        error={
          saveProfile.isError
            ? formatApiErrorMessage(language, saveProfile.error)
            : ""
        }
        isSaving={saveProfile.isPending}
        latestWeightKg={latestWeightKg(records.data ?? [])}
        onOpenChange={close(saveProfile.isPending)}
        onSave={(waterTargetMl) => saveWindowOrTarget({ waterTargetMl })}
        open={editing === "target"}
        targetMl={user?.waterTargetMl ?? 0}
      />
      <WaterStopTimeDialog
        error={
          saveProfile.isError
            ? formatApiErrorMessage(language, saveProfile.error)
            : ""
        }
        isSaving={saveProfile.isPending}
        onOpenChange={close(saveProfile.isPending)}
        onSave={(waterStopTime) => saveWindowOrTarget({ waterStopTime })}
        open={editing === "stop-time"}
        stopTime={user?.waterStopTime ?? ""}
      />
    </>
  )
}
