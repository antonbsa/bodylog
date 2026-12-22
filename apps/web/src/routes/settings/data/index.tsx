import { useRef, useState } from "react"

import { BusyLabel } from "@/components/busy-button"
import { PageTitle } from "@/components/page-title"
import { Card } from "@/components/ui/card"
import type { CsvImportPreview } from "@contracts/measurements"
import { buildImportAgentPrompt } from "@domain/import-agent-prompt"
import { useLanguage } from "@/hooks/use-language"
import {
  useExportMeasurementsCsv,
  useImportMeasurementsCsv,
  usePreviewMeasurementsCsv,
} from "@/hooks/use-measurements"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useToast } from "@/hooks/use-toast"
import { formatApiErrorMessage } from "@/lib/error-text"
import { BackLink } from "@/routes/settings/components/back-link"
import { CopyIcon } from "@/routes/settings/components/copy-icon"
import { SettingsRow } from "@/routes/settings/components/settings-row"
import { CsvFormatDialog } from "@/routes/settings/data/components/csv-format-dialog"
import { ImportPreviewDialog } from "@/routes/settings/data/components/import-preview-dialog"
import { formatImportResultMessage } from "@/routes/settings/data/lib/csv-import-summary"
import { useCopyFeedback } from "@/routes/settings/hooks/use-copy-feedback"

/** Settings subscreen that moves records in and out: CSV export, CSV import and the prompt for an agent to prepare the file. */
export function DataScreen() {
  const online = useOnlineStatus()
  const { language, t } = useLanguage()
  const toast = useToast()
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
  const agentPrompt = useCopyFeedback()
  const importFileInputRef = useRef<HTMLInputElement | null>(null)

  function handleCopyAgentPrompt() {
    const prompt = buildImportAgentPrompt(
      `at ${window.location.origin}/import-format.md`,
    )

    agentPrompt
      .copy(prompt)
      .then((copied) =>
        copied
          ? toast.showSuccess(t("settings.data.agentPromptCopied"))
          : toast.showError(t("settings.data.agentPromptCopyFailed")),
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
        link.download = "weekilo-measurements.csv"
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

  return (
    <>
      <BackLink />
      <PageTitle>{t("settings.data.section")}</PageTitle>
      <input
        ref={importFileInputRef}
        accept=".csv,text/csv"
        hidden
        onChange={(event) => handleChooseImportFile(event.target.files?.[0])}
        type="file"
      />

      <Card
        aria-label={t("settings.data.section")}
        className="divide-y divide-border"
        role="region"
      >
        <SettingsRow
          disabled={!online || isExporting}
          label={
            <BusyLabel
              busy={isExporting}
              busyLabel={t("settings.data.exporting")}
              className="justify-items-start"
            >
              {t("settings.data.export")}
            </BusyLabel>
          }
          onClick={handleExportCsv}
        />
        <div className="flex items-center">
          <SettingsRow
            disabled={!online || isPreviewing || isImporting}
            label={
              <BusyLabel
                busy={isPreviewing}
                busyLabel={t("settings.data.analyzing")}
                className="justify-items-start"
              >
                {t("settings.data.import")}
              </BusyLabel>
            }
            onClick={() => importFileInputRef.current?.click()}
          />
          <CsvFormatDialog />
        </div>
        <SettingsRow
          label={t("settings.data.agentPrompt")}
          note={t("settings.data.agentPromptNote")}
          onClick={handleCopyAgentPrompt}
          value={<CopyIcon copied={agentPrompt.isJustCopied} />}
        />
      </Card>

      <ImportPreviewDialog
        isImporting={isImporting}
        onCancel={() => setPendingImport(null)}
        onConfirm={handleConfirmImport}
        preview={pendingImport?.preview ?? null}
      />
    </>
  )
}
