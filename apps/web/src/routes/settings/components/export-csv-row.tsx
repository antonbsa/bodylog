import type { ReactNode } from "react"

import { BusyLabel } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import { useExportMeasurementsCsv } from "@/hooks/use-measurements"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useToast } from "@/hooks/use-toast"
import { formatApiErrorMessage } from "@/lib/error-text"
import { SettingsRow } from "@/routes/settings/components/settings-row"

/** A settings row that downloads every measurement as a CSV file. */
export function ExportCsvRow({ note }: { note?: ReactNode }) {
  const online = useOnlineStatus()
  const { language, t } = useLanguage()
  const toast = useToast()
  const { isPending, mutate } = useExportMeasurementsCsv()

  function handleExport() {
    mutate(undefined, {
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

  return (
    <SettingsRow
      disabled={!online || isPending}
      label={
        <BusyLabel
          busy={isPending}
          busyLabel={t("settings.data.exporting")}
          className="justify-items-start"
        >
          {t("settings.data.export")}
        </BusyLabel>
      }
      note={note}
      onClick={handleExport}
    />
  )
}
