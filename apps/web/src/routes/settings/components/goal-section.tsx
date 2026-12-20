import { useState } from "react"

import { cn } from "@/lib/utils"

import { formatApiErrorMessage } from "@/lib/error-text"
import { LoadingText } from "@/components/loading-text"
import { useEndGoal, useGoal } from "@/hooks/use-goal"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { useUnits } from "@/hooks/use-units"
import { useLanguage } from "@/hooks/use-language"
import { useToast } from "@/hooks/use-toast"
import { goalSummaryRows } from "@/lib/goal-form"
import { ConfirmationDialog } from "@/components/confirmation-dialog"
import {
  SettingsSection,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"

/** Settings group for the weight goal: read its summary, open the goal page to define or edit it, or end it (ADR 0054). */
export function GoalSection() {
  const toast = useToast()
  const { language, t } = useLanguage()
  const goalQuery = useGoal()
  const online = useOnlineStatus()
  const goal = goalQuery.data?.goal ?? null
  const units = useUnits()
  const { navigate } = useTabNavigate()
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false)
  const endMutation = useEndGoal()
  const isEnding = endMutation.isPending

  function handleConfirmEnd() {
    endMutation.mutate(undefined, {
      onError: (error) =>
        toast.showError(formatApiErrorMessage(language, error)),
      onSettled: () => setIsEndDialogOpen(false),
      onSuccess: () => toast.showSuccess(t("settings.goal.ended")),
    })
  }

  function handleEndDialogOpenChange(open: boolean) {
    if (!isEnding) {
      setIsEndDialogOpen(open)
    }
  }

  return (
    <>
      <SettingsSection id="goal-title" title={t("settings.goal.section")}>
        {goalQuery.data === undefined && goalQuery.isPending && (
          <p className="py-3 text-sm text-muted-foreground">
            <LoadingText>{t("common.loading")}</LoadingText>
          </p>
        )}
        {goalQuery.isError && goalQuery.data === undefined && (
          <p className="py-3 text-sm text-destructive" role="alert">
            {formatApiErrorMessage(language, goalQuery.error)}
          </p>
        )}

        {goalQuery.data !== undefined && goal === null && (
          <button
            className={cn(settingsRowClass, "text-primary")}
            disabled={!online}
            onClick={() => navigate("/meta")}
            type="button"
          >
            {t("settings.goal.set")}
          </button>
        )}

        {goal &&
          goalSummaryRows(language, goal, t, units).map((row) => (
            <div
              className="flex min-h-control items-center justify-between gap-3 py-2 text-base"
              key={row.label}
            >
              <span>{row.label}</span>
              <span className="text-right text-muted-foreground tabular-nums">
                {row.value}
              </span>
            </div>
          ))}
        {goal && (
          <>
            <button
              className={cn(settingsRowClass, "text-primary")}
              disabled={!online}
              onClick={() => navigate("/meta")}
              type="button"
            >
              {t("settings.goal.edit")}
            </button>
            <button
              className={cn(settingsRowClass, "text-destructive")}
              disabled={!online}
              onClick={() => setIsEndDialogOpen(true)}
              type="button"
            >
              {t("settings.goal.end")}
            </button>
          </>
        )}
      </SettingsSection>

      <ConfirmationDialog
        cancelLabel={t("common.cancel")}
        confirmLabel={t("settings.goal.endConfirm")}
        confirmingLabel={t("settings.goal.ending")}
        description={t("settings.goal.endDescription")}
        isConfirming={isEnding}
        onConfirm={handleConfirmEnd}
        onOpenChange={handleEndDialogOpenChange}
        open={isEndDialogOpen}
        title={t("settings.goal.endTitle")}
      />
    </>
  )
}
