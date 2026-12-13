import { useState } from "react"

import { cn } from "@/lib/utils"

import { formatApiErrorMessage } from "@/lib/error-text"
import { LoadingText } from "@/components/loading-text"
import { useEndGoal, useGoal } from "@/hooks/use-goal"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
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
  const goalQuery = useGoal()
  const goal = goalQuery.data?.goal ?? null
  const { navigate } = useTabNavigate()
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false)
  const endMutation = useEndGoal()
  const isEnding = endMutation.isPending

  function handleConfirmEnd() {
    endMutation.mutate(undefined, {
      onError: (error) => toast.showError(formatApiErrorMessage(error)),
      onSettled: () => setIsEndDialogOpen(false),
      onSuccess: () => toast.showSuccess("Meta encerrada."),
    })
  }

  function handleEndDialogOpenChange(open: boolean) {
    if (!isEnding) {
      setIsEndDialogOpen(open)
    }
  }

  return (
    <>
      <SettingsSection id="goal-title" title="Meta">
        {goalQuery.isPending && (
          <p className="py-3 text-sm text-muted-foreground">
            <LoadingText>Carregando…</LoadingText>
          </p>
        )}
        {goalQuery.isError && (
          <p className="py-3 text-sm text-destructive" role="alert">
            {formatApiErrorMessage(goalQuery.error)}
          </p>
        )}

        {goalQuery.isSuccess && goal === null && (
          <button
            className={cn(settingsRowClass, "text-primary")}
            onClick={() => navigate("/meta")}
            type="button"
          >
            Definir meta
          </button>
        )}

        {goal &&
          goalSummaryRows(goal).map((row) => (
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
              onClick={() => navigate("/meta")}
              type="button"
            >
              Editar
            </button>
            <button
              className={cn(settingsRowClass, "text-destructive")}
              onClick={() => setIsEndDialogOpen(true)}
              type="button"
            >
              Encerrar meta
            </button>
          </>
        )}
      </SettingsSection>

      <ConfirmationDialog
        confirmLabel="Encerrar"
        confirmingLabel="Encerrando…"
        description="A meta deixa de valer a partir de hoje. O histórico das metas anteriores é mantido."
        isConfirming={isEnding}
        onConfirm={handleConfirmEnd}
        onOpenChange={handleEndDialogOpenChange}
        open={isEndDialogOpen}
        title="Encerrar meta?"
      />
    </>
  )
}
