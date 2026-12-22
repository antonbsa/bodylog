import { useRef, useState, useSyncExternalStore } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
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
import { formatApiErrorMessage } from "@/lib/error-text"
import { BusyLabel } from "@/components/busy-button"
import { PageTitle } from "@/components/page-title"
import {
  useExportMeasurementsCsv,
  useImportMeasurementsCsv,
  usePreviewMeasurementsCsv,
} from "@/hooks/use-measurements"
import type { CsvImportPreview } from "@contracts/measurements"
import { AiAgentsSection } from "@/routes/settings/components/ai-agents-section"
import { ConfirmationDialog } from "@/components/confirmation-dialog"
import { CsvFormatDialog } from "@/routes/settings/components/csv-format-dialog"
import { GoalSection } from "@/routes/settings/components/goal-section"
import { HeightDialog } from "@/routes/settings/components/height-dialog"
import { ImportPreviewDialog } from "@/routes/settings/components/import-preview-dialog"
import { LanguageSection } from "@/routes/settings/components/language-section"
import { WaterSection } from "@/routes/settings/components/water-section"
import { ReminderSection } from "@/routes/settings/components/reminder-section"
import {
  SettingsRowText,
  SettingsSection,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"
import { useOutboxEntries, usePendingProfileCount } from "@/hooks/use-outbox"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useWaterQueueEntries } from "@/hooks/use-water-queue"
import { useSession } from "@/hooks/use-session"
import { useSaveHeight, useSessionUser } from "@/hooks/use-session-user"
import { useLanguage } from "@/hooks/use-language"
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
import { formatImportResultMessage } from "@/routes/settings/lib/csv-import-summary"
import { formatHeight } from "@/routes/settings/lib/height"
import { useUnits } from "@/hooks/use-units"
import { enabledMeasurementFields } from "@/lib/measurement-fields"
import type { MessageKey } from "@/lib/language"

const THEME_OPTIONS: Array<{ labelKey: MessageKey; value: ThemePreference }> = [
  { labelKey: "settings.theme.system", value: "system" },
  { labelKey: "settings.theme.light", value: "light" },
  { labelKey: "settings.theme.dark", value: "dark" },
]

export function SettingsScreen() {
  const { logout } = useSession()
  const queuedChanges =
    useOutboxEntries().length +
    useWaterQueueEntries().length +
    usePendingProfileCount()
  const online = useOnlineStatus()
  const { language, t } = useLanguage()
  const toast = useToast()
  const user = useSessionUser().data ?? null
  const units = useUnits()
  const [isHeightDialogOpen, setIsHeightDialogOpen] = useState(false)
  const saveHeight = useSaveHeight()
  const isSavingHeight = saveHeight.isPending
  const themePreference = useSyncExternalStore(
    subscribeToTheme,
    getThemePreference,
  )
  const [calendarWeekStart, setCalendarWeekStart] =
    useState(getCalendarWeekStart)
  const exportMutation = useExportMeasurementsCsv()
  const previewMutation = usePreviewMeasurementsCsv()
  const importMutation = useImportMeasurementsCsv()
  const isExporting = exportMutation.isPending
  const isPreviewing = previewMutation.isPending
  const isImporting = importMutation.isPending
  const [pendingImport, setPendingImport] = useState<{
    file: File
    preview: CsvImportPreview
  } | null>(null)
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const importFileInputRef = useRef<HTMLInputElement | null>(null)

  function handleSaveHeight(heightCm: number) {
    saveHeight.mutate(heightCm, {
      onSuccess: () => {
        setIsHeightDialogOpen(false)
        toast.showSuccess(t("settings.height.saved"))
      },
    })
  }

  function openHeightDialog() {
    saveHeight.reset()
    setIsHeightDialogOpen(true)
  }

  function handleHeightDialogOpenChange(open: boolean) {
    if (!isSavingHeight) {
      setIsHeightDialogOpen(open)
    }
  }

  /** Copies the agent prompt; the clipboard can be missing or reject (e.g. Safari drops the click's activation). */
  function handleCopyAgentPrompt() {
    const prompt = buildImportAgentPrompt(
      `at ${window.location.origin}/import-format.md`,
    )

    Promise.resolve()
      .then(() => navigator.clipboard.writeText(prompt))
      .then(
        () => toast.showSuccess(t("settings.data.agentPromptCopied")),
        () => toast.showError(t("settings.data.agentPromptCopyFailed")),
      )
  }

  function handleExportCsv() {
    exportMutation.mutate(undefined, {
      onError: (error) =>
        toast.showError(formatApiErrorMessage(language, error)),
      onSuccess: (csvBlob) => {
        const url = URL.createObjectURL(csvBlob)
        const link = document.createElement("a")

        link.href = url
        link.download = "bodylog-measurements.csv"
        link.click()
        URL.revokeObjectURL(url)
        toast.showSuccess(t("settings.data.exported"))
      },
    })
  }

  function handleChooseImportFile(file: File | undefined) {
    if (importFileInputRef.current) {
      importFileInputRef.current.value = ""
    }

    if (!file) {
      return
    }

    previewMutation.mutate(file, {
      onError: (error) =>
        toast.showError(formatApiErrorMessage(language, error)),
      onSuccess: (preview) => setPendingImport({ file, preview }),
    })
  }

  function handleConfirmImport(skipInvalid: boolean) {
    if (!pendingImport) {
      return
    }

    importMutation.mutate(
      { file: pendingImport.file, skipInvalid },
      {
        onError: (error) =>
          toast.showError(formatApiErrorMessage(language, error)),
        onSettled: () => setPendingImport(null),
        onSuccess: (result) =>
          toast.showSuccess(formatImportResultMessage(result, t)),
      },
    )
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
        <div className="py-3">
          <span className="mb-2 block text-base" id="theme-label">
            {t("settings.theme.label")}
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
                {t(option.labelKey)}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        <Label
          className={cn(settingsRowClass, "cursor-pointer font-normal")}
          htmlFor="calendar-week-start"
        >
          {t("settings.calendarWeekStart")}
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
          onClick={openHeightDialog}
          type="button"
        >
          <SettingsRowText
            note={user?.heightCm === null ? t("settings.height.prompt") : null}
          >
            {t("settings.height.label")}
          </SettingsRowText>
          <span className="flex items-center gap-1 text-muted-foreground tabular-nums">
            {user
              ? formatHeight(language, user.heightCm, t, units.length)
              : "—"}
            <CaretRight aria-hidden size={20} weight="bold" />
          </span>
        </button>
      </Card>

      <LanguageSection />

      <GoalSection />

      <ReminderSection />

      <WaterSection />

      <SettingsSection
        id="measurement-fields-title"
        title={t("settings.fields.title")}
      >
        <Link className={settingsRowClass} to="/settings/fields">
          {t("settings.fields.visible")}
          <span className="flex items-center gap-1 text-muted-foreground tabular-nums">
            {user
              ? t("settings.fields.count", {
                  enabled: enabledMeasurementFields(user).length,
                  total: OPTIONAL_MEASUREMENT_FIELDS.length,
                })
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

      <SettingsSection id="data-title" title={t("settings.data.section")}>
        <button
          className={settingsRowClass}
          disabled={!online || isExporting}
          onClick={handleExportCsv}
          type="button"
        >
          <BusyLabel
            busy={isExporting}
            busyLabel={t("settings.data.exporting")}
            className="justify-items-start"
          >
            {t("settings.data.export")}
          </BusyLabel>
        </button>
        <div className="flex items-center">
          <button
            className={settingsRowClass}
            disabled={!online || isPreviewing || isImporting}
            onClick={() => importFileInputRef.current?.click()}
            type="button"
          >
            <BusyLabel
              busy={isPreviewing}
              busyLabel={t("settings.data.analyzing")}
              className="justify-items-start"
            >
              {t("settings.data.import")}
            </BusyLabel>
          </button>
          <CsvFormatDialog />
        </div>
        <button
          className={settingsRowClass}
          onClick={handleCopyAgentPrompt}
          type="button"
        >
          <SettingsRowText note={t("settings.data.agentPromptNote")}>
            {t("settings.data.agentPrompt")}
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
          {t("settings.logout.label")}
        </button>
      </Card>

      <HeightDialog
        error={
          saveHeight.isError
            ? formatApiErrorMessage(language, saveHeight.error)
            : ""
        }
        heightCm={user?.heightCm ?? null}
        isSaving={isSavingHeight}
        lengthUnit={units.length}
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
