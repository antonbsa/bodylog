import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { cn } from "@/lib/utils"

import { formatApiErrorMessage } from "../../../../../infra/errors"
import type { GoalInput } from "../../../../../types/goals"
import { endGoal, getGoal, saveGoal } from "../../api/goal"
import { queryKeys } from "../../api/queryKeys"
import { LoadingText } from "../../components/LoadingText"
import { useToast } from "../../hooks/useToast"
import { goalSummaryRows } from "../../utils/goal-form"
import { ConfirmationDialog } from "./ConfirmationDialog"
import { GoalDialog } from "./GoalDialog"
import { SettingsSection, settingsRowClass } from "./SettingsRow"

/** Ajustes group for the weight goal: define it, read its summary, edit it or end it (ADR 0054). */
export function GoalSection() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const goalQuery = useQuery({ queryFn: getGoal, queryKey: queryKeys.goal })
  const goal = goalQuery.data?.goal ?? null
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false)
  const [isEnding, setIsEnding] = useState(false)

  function handleSave(input: GoalInput) {
    setIsSaving(true)
    setSaveError(null)

    saveGoal(input)
      .then(async () => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.goal })
        setIsDialogOpen(false)
        toast.showSuccess("Meta salva.")
      })
      .catch((error: unknown) => setSaveError(formatApiErrorMessage(error)))
      .finally(() => setIsSaving(false))
  }

  function handleDialogOpenChange(open: boolean) {
    if (!isSaving) {
      setIsDialogOpen(open)
      setSaveError(null)
    }
  }

  function handleConfirmEnd() {
    setIsEnding(true)

    endGoal()
      .then(async () => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.goal })
        toast.showSuccess("Meta encerrada.")
      })
      .catch((error: unknown) => toast.showError(formatApiErrorMessage(error)))
      .finally(() => {
        setIsEnding(false)
        setIsEndDialogOpen(false)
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
            onClick={() => setIsDialogOpen(true)}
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
              onClick={() => setIsDialogOpen(true)}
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

      <GoalDialog
        goal={goal}
        isSaving={isSaving}
        onOpenChange={handleDialogOpenChange}
        onSave={handleSave}
        open={isDialogOpen}
        saveError={saveError}
        startReference={goalQuery.data?.startReference ?? null}
      />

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
