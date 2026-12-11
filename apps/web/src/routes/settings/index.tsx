import { useRef, useState, useSyncExternalStore } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import { useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router"

import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import { OPTIONAL_MEASUREMENT_FIELDS } from "@domain/measurement-fields"
import { buildImportAgentPrompt } from "@domain/import-agent-prompt"
import { formatApiErrorMessage } from "@errors"
import { BusyLabel } from "@/components/busy-button"
import { PageTitle } from "@/components/page-title"
import { updateProfile } from "@/api/auth"
import { invalidateMeasurementData, queryKeys } from "@/api/query-keys"
import {
  exportMeasurementsCsv,
  importMeasurementsCsv,
  previewMeasurementsCsv,
} from "@/api/measurements"
import type { CsvImportPreview } from "@contracts/measurements"
import { AiAgentsSection } from "@/routes/settings/ai-agents-section"
import { ConfirmationDialog } from "@/components/confirmation-dialog"
import { CsvFormatDialog } from "@/routes/settings/csv-format-dialog"
import { GoalSection } from "@/routes/settings/goal-section"
import { HeightDialog } from "@/routes/settings/height-dialog"
import { ImportPreviewDialog } from "@/routes/settings/import-preview-dialog"
import { ReminderSection } from "@/routes/settings/reminder-section"
import {
  SettingsRowText,
  SettingsSection,
  settingsRowClass,
} from "@/routes/settings/settings-row"
import { useSessionUser } from "@/hooks/use-session-user"
import { useToast } from "@/hooks/use-toast"
import {
  getThemePreference,
  setThemePreference,
  subscribeToTheme,
  type ThemePreference,
} from "@/theme"
import {
  getCalendarWeekStart,
  saveCalendarWeekStart,
} from "@/lib/calendar-week-start"
import { formatImportResultMessage } from "@/routes/settings/csv-import-summary"
import { formatHeight } from "@/routes/settings/height"
import { enabledMeasurementFields } from "@/lib/measurement-fields"

const THEME_OPTIONS: Array<{ label: string; value: ThemePreference }> = [
  { label: "Sistema", value: "system" },
  { label: "Claro", value: "light" },
  { label: "Escuro", value: "dark" },
]

type SettingsScreenProps = {
  onLogout: () => Promise<void> | void
}

export function SettingsScreen({ onLogout }: SettingsScreenProps) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const user = useSessionUser().data ?? null
  const [isHeightDialogOpen, setIsHeightDialogOpen] = useState(false)
  const [isSavingHeight, setIsSavingHeight] = useState(false)
  const themePreference = useSyncExternalStore(
    subscribeToTheme,
    getThemePreference,
  )
  const [calendarWeekStart, setCalendarWeekStart] =
    useState(getCalendarWeekStart)
  const [isExporting, setIsExporting] = useState(false)
  const [isPreviewing, setIsPreviewing] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [pendingImport, setPendingImport] = useState<{
    file: File
    preview: CsvImportPreview
  } | null>(null)
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const importFileInputRef = useRef<HTMLInputElement | null>(null)

  function handleSaveHeight(heightCm: number) {
    setIsSavingHeight(true)

    updateProfile({ heightCm })
      .then(async (updatedUser) => {
        queryClient.setQueryData(queryKeys.sessionUser, updatedUser)
        // BMI on every screen comes from the height.
        await invalidateMeasurementData(queryClient)
        setIsHeightDialogOpen(false)
        toast.showSuccess("Altura salva")
      })
      .catch((error: unknown) => toast.showError(formatApiErrorMessage(error)))
      .finally(() => setIsSavingHeight(false))
  }

  function handleHeightDialogOpenChange(open: boolean) {
    if (!isSavingHeight) {
      setIsHeightDialogOpen(open)
    }
  }

  /** Copies the agent prompt; the clipboard can be missing or reject (e.g. Safari drops the click's activation). */
  function handleCopyAgentPrompt() {
    const prompt = buildImportAgentPrompt(
      `em ${window.location.origin}/import-format.md`,
    )

    Promise.resolve()
      .then(() => navigator.clipboard.writeText(prompt))
      .then(
        () => toast.showSuccess("Instruções copiadas"),
        () => toast.showError("Não foi possível copiar as instruções"),
      )
  }

  function handleExportCsv() {
    setIsExporting(true)

    exportMeasurementsCsv()
      .then((csvBlob) => {
        const url = URL.createObjectURL(csvBlob)
        const link = document.createElement("a")

        link.href = url
        link.download = "bodylog-measurements.csv"
        link.click()
        URL.revokeObjectURL(url)
        toast.showSuccess("CSV exportado")
      })
      .catch((error: unknown) => toast.showError(formatApiErrorMessage(error)))
      .finally(() => setIsExporting(false))
  }

  function handleChooseImportFile(file: File | undefined) {
    if (importFileInputRef.current) {
      importFileInputRef.current.value = ""
    }

    if (!file) {
      return
    }

    setIsPreviewing(true)

    previewMeasurementsCsv(file)
      .then((preview) => setPendingImport({ file, preview }))
      .catch((error: unknown) => toast.showError(formatApiErrorMessage(error)))
      .finally(() => setIsPreviewing(false))
  }

  function handleConfirmImport(skipInvalid: boolean) {
    if (!pendingImport) {
      return
    }

    setIsImporting(true)

    importMeasurementsCsv(pendingImport.file, { skipInvalid })
      .then(async (result) => {
        await invalidateMeasurementData(queryClient)
        toast.showSuccess(formatImportResultMessage(result))
      })
      .catch((error: unknown) => toast.showError(formatApiErrorMessage(error)))
      .finally(() => {
        setIsImporting(false)
        setPendingImport(null)
      })
  }

  function handleLogoutDialogOpenChange(open: boolean) {
    if (isLoggingOut) {
      return
    }

    setIsLogoutDialogOpen(open)
  }

  function handleConfirmLogout() {
    setIsLoggingOut(true)

    try {
      const logoutResult = onLogout()

      Promise.resolve(logoutResult).catch(() => setIsLoggingOut(false))
    } catch {
      setIsLoggingOut(false)
    }
  }

  return (
    <>
      <PageTitle>Ajustes</PageTitle>

      <Card className="divide-y divide-border">
        <div className="py-3">
          <span className="mb-2 block text-base" id="theme-label">
            Tema
          </span>
          <SegmentedControl
            aria-labelledby="theme-label"
            onValueChange={(value) =>
              setThemePreference(value as ThemePreference)
            }
            value={themePreference}
          >
            {THEME_OPTIONS.map((option) => (
              <SegmentedControlItem key={option.value} value={option.value}>
                {option.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        <Label
          className={cn(settingsRowClass, "cursor-pointer font-normal")}
          htmlFor="calendar-week-start"
        >
          Calendário começa no domingo
          <Switch
            checked={calendarWeekStart === "sunday"}
            id="calendar-week-start"
            onCheckedChange={(checked) => {
              const next = checked ? "sunday" : "monday"

              saveCalendarWeekStart(next)
              setCalendarWeekStart(next)
            }}
          />
        </Label>
        <button
          className={settingsRowClass}
          disabled={user === null}
          onClick={() => setIsHeightDialogOpen(true)}
          type="button"
        >
          <SettingsRowText
            note={
              user?.heightCm === null
                ? "Informe sua altura para calcular o IMC."
                : null
            }
          >
            Altura
          </SettingsRowText>
          <span className="flex items-center gap-1 text-muted-foreground tabular-nums">
            {user ? formatHeight(user.heightCm) : "—"}
            <CaretRight aria-hidden size={20} weight="bold" />
          </span>
        </button>
      </Card>

      <GoalSection />

      <ReminderSection />

      <SettingsSection id="measurement-fields-title" title="Campos do registro">
        <Link className={settingsRowClass} to="/ajustes/campos">
          Campos visíveis
          <span className="flex items-center gap-1 text-muted-foreground tabular-nums">
            {user
              ? `${enabledMeasurementFields(user).length} de ${OPTIONAL_MEASUREMENT_FIELDS.length}`
              : "—"}
            <CaretRight aria-hidden size={20} weight="bold" />
          </span>
        </Link>
      </SettingsSection>

      <input
        ref={importFileInputRef}
        accept=".csv,text/csv"
        hidden
        onChange={(event) => handleChooseImportFile(event.target.files?.[0])}
        type="file"
      />

      <SettingsSection id="data-title" title="Dados">
        <button
          className={settingsRowClass}
          disabled={isExporting}
          onClick={handleExportCsv}
          type="button"
        >
          <BusyLabel
            busy={isExporting}
            busyLabel="Exportando…"
            className="justify-items-start"
          >
            Exportar CSV
          </BusyLabel>
        </button>
        <div className="flex items-center">
          <button
            className={settingsRowClass}
            disabled={isPreviewing || isImporting}
            onClick={() => importFileInputRef.current?.click()}
            type="button"
          >
            <BusyLabel
              busy={isPreviewing}
              busyLabel="Analisando…"
              className="justify-items-start"
            >
              Importar CSV
            </BusyLabel>
          </button>
          <CsvFormatDialog />
        </div>
        <button
          className={settingsRowClass}
          onClick={handleCopyAgentPrompt}
          type="button"
        >
          <SettingsRowText note="Para um agente de IA converter sua planilha em CSV.">
            Copiar instruções para agente
          </SettingsRowText>
        </button>
      </SettingsSection>

      <AiAgentsSection />

      <Card className="mt-4">
        <button
          className={cn(settingsRowClass, "text-destructive")}
          onClick={() => setIsLogoutDialogOpen(true)}
          type="button"
        >
          Sair
        </button>
      </Card>

      <HeightDialog
        heightCm={user?.heightCm ?? null}
        isSaving={isSavingHeight}
        onOpenChange={handleHeightDialogOpenChange}
        onSave={handleSaveHeight}
        open={isHeightDialogOpen}
      />

      <ImportPreviewDialog
        isImporting={isImporting}
        onCancel={() => setPendingImport(null)}
        onConfirm={handleConfirmImport}
        preview={pendingImport?.preview ?? null}
      />

      <ConfirmationDialog
        confirmLabel="Sair"
        confirmVariant="danger"
        confirmingLabel="Saindo…"
        description="Deseja encerrar a sessão atual?"
        isConfirming={isLoggingOut}
        onConfirm={handleConfirmLogout}
        onOpenChange={handleLogoutDialogOpenChange}
        open={isLogoutDialogOpen}
        title="Sair do BodyLog"
      />
    </>
  )
}
