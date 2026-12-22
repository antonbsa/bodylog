import { useState } from "react"

import { Card } from "@/components/ui/card"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { PageTitle } from "@/components/page-title"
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
import { BackLink } from "@/routes/settings/components/back-link"
import { WaterStopTimeDialog } from "@/routes/settings/water/components/water-stop-time-dialog"
import { WaterTargetDialog } from "@/routes/settings/water/components/water-target-dialog"
import {
  SettingsRow,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"

type Editing = "target" | "stop-time" | null

/** Settings subscreen for Water (ADR 0064): the switch, and with it on the target, the stop time and a link to the containers screen. */
export function WaterSettingsScreen() {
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
      <BackLink />
      <PageTitle>{t("settings.water.section")}</PageTitle>
      <Card aria-label={t("settings.water.section")} role="region">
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
              <SettingsRow
                caret
                label={t("settings.water.target")}
                onClick={() => open("target")}
                value={
                  user?.waterTargetMl == null
                    ? "—"
                    : `${formatDisplayNumber(language, user.waterTargetMl)} ml`
                }
              />
              <SettingsRow
                caret
                label={t("settings.water.stopTime")}
                note={t("settings.water.stopTimeHint")}
                onClick={() => open("stop-time")}
                value={user?.waterStopTime ?? "—"}
              />
              <SettingsRow
                caret
                label={t("settings.water.containers")}
                to="/settings/water/containers"
                value={
                  <span className="truncate proportional-nums">
                    {containers.data?.find((container) => container.isDefault)
                      ?.name ?? "—"}
                  </span>
                }
              />
            </div>
          </CollapsibleContent>
        </Collapsible>
      </Card>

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
