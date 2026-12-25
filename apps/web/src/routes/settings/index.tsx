import { useState } from "react"

import { ConfirmationDialog } from "@/components/confirmation-dialog"
import { PageTitle } from "@/components/page-title"
import { Card } from "@/components/ui/card"
import { OPTIONAL_MEASUREMENT_FIELDS } from "@domain/measurement-fields"
import { DEFAULT_REMINDER_TIME } from "@domain/reminder"
import { useApiTokens } from "@/hooks/use-api-tokens"
import { useGoal } from "@/hooks/use-goal"
import { useLanguage } from "@/hooks/use-language"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useOutboxEntries, usePendingProfileCount } from "@/hooks/use-outbox"
import { useSession } from "@/hooks/use-session"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { useUnits } from "@/hooks/use-units"
import { useWaterQueueEntries } from "@/hooks/use-water-queue"
import { goalTargetSummary } from "@/lib/goal-summary"
import { enabledMeasurementFields } from "@/lib/measurement-fields"
import { formatDisplayNumber } from "@/lib/number-format"
import { SettingsRow } from "@/routes/settings/components/settings-row"
import { usePushReminder } from "@/routes/settings/hooks/use-push-reminder"

const UNKNOWN = "—"

/** The Settings index: each row shows the current state and opens the screen that changes it. */
export function SettingsScreen() {
  const { logout } = useSession()
  const queuedChanges =
    useOutboxEntries().length +
    useWaterQueueEntries().length +
    usePendingProfileCount()
  const online = useOnlineStatus()
  const { language, t } = useLanguage()
  const { navigate } = useTabNavigate()
  const units = useUnits()
  const goal = useGoal().data?.goal
  const tokenCount = useApiTokens().data?.length ?? 0
  const { isOn, user } = usePushReminder()
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  function goalValue() {
    if (goal === undefined) {
      return UNKNOWN
    }

    return goal
      ? goalTargetSummary(language, goal, t, units)
      : t("settings.goal.none")
  }

  function waterValue() {
    if (user === null) {
      return UNKNOWN
    }

    return user.waterEnabled
      ? `${formatDisplayNumber(language, user.waterTargetMl ?? 0)} ml`
      : t("settings.water.off")
  }

  function remindersValue() {
    if (isOn === null || user === null) {
      return UNKNOWN
    }

    if (isOn.daily) {
      return user.reminderTime ?? DEFAULT_REMINDER_TIME
    }

    if (isOn.water && user.waterEnabled) {
      return t(
        isOn.weekly
          ? "settings.reminder.waterAndWeekly"
          : "settings.reminder.onlyWater",
      )
    }

    return isOn.weekly
      ? t("settings.reminder.onlyWeekly")
      : t("settings.reminder.off")
  }

  function handleLogoutDialogOpenChange(open: boolean) {
    if (isLoggingOut) {
      return
    }

    setIsLogoutDialogOpen(open)
  }

  function handleConfirmLogout() {
    setIsLoggingOut(true)
    logout().catch(() => setIsLoggingOut(false))
  }

  return (
    <>
      <PageTitle>{t("settings.title")}</PageTitle>

      <Card className="divide-y divide-border">
        <SettingsRow
          caret
          disabled={!online}
          label={t("settings.goal.section")}
          onClick={() => navigate("/meta")}
          value={goalValue()}
        />
        <SettingsRow
          caret
          label={t("settings.water.section")}
          to="/settings/water"
          value={waterValue()}
        />
        <SettingsRow
          caret
          label={t("settings.reminder.section")}
          to="/settings/reminders"
          value={remindersValue()}
        />
        <SettingsRow
          caret
          label={t("settings.fields.title")}
          to="/settings/fields"
          value={
            user
              ? t("settings.fields.count", {
                  enabled: enabledMeasurementFields(user).length,
                  total: OPTIONAL_MEASUREMENT_FIELDS.length,
                })
              : UNKNOWN
          }
        />
      </Card>

      <Card className="mt-4 divide-y divide-border">
        <SettingsRow
          caret
          label={t("settings.preferences.title")}
          note={
            user?.heightCm === null
              ? t("settings.height.prompt")
              : t("settings.preferences.note")
          }
          to="/settings/preferences"
        />
        <SettingsRow
          caret
          label={t("settings.data.section")}
          to="/settings/data"
        />
        <SettingsRow
          caret
          label={t("settings.aiAgents.section")}
          to="/settings/ai-agents"
          value={
            tokenCount > 0
              ? t("settings.tokens.count", { count: tokenCount })
              : undefined
          }
        />
      </Card>

      <Card className="mt-4 divide-y divide-border">
        <SettingsRow
          label={t("settings.logout.label")}
          onClick={() => setIsLogoutDialogOpen(true)}
          tone="destructive"
        />
        <SettingsRow
          caret
          label={t("settings.deleteAccount.label")}
          to="/settings/delete-account"
          tone="destructive"
        />
      </Card>

      <ConfirmationDialog
        cancelLabel={t("common.cancel")}
        confirmLabel={t("settings.logout.label")}
        confirmVariant="danger"
        confirmingLabel={t("settings.logout.confirming")}
        description={
          queuedChanges > 0
            ? t("settings.logout.descriptionPending", { count: queuedChanges })
            : t("settings.logout.description")
        }
        isConfirming={isLoggingOut}
        onConfirm={handleConfirmLogout}
        onOpenChange={handleLogoutDialogOpenChange}
        open={isLogoutDialogOpen}
        title={t("settings.logout.title")}
      />
    </>
  )
}
