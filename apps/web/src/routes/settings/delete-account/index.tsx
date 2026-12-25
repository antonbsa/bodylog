import { useState } from "react"
import { useMutation } from "@tanstack/react-query"

import { ConfirmationDialog } from "@/components/confirmation-dialog"
import { PageTitle } from "@/components/page-title"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useLanguage } from "@/hooks/use-language"
import { useIsExportingMeasurementsCsv } from "@/hooks/use-measurements"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useSession } from "@/hooks/use-session"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { useToast } from "@/hooks/use-toast"
import { formatApiErrorMessage } from "@/lib/error-text"
import { BackLink } from "@/routes/settings/components/back-link"
import { ExportCsvRow } from "@/routes/settings/components/export-csv-row"

/** Settings subscreen that says what deleting the account removes, offers the CSV export and deletes it after a confirmation. */
export function DeleteAccountScreen() {
  const { deleteAccount } = useSession()
  const online = useOnlineStatus()
  const isExporting = useIsExportingMeasurementsCsv()
  const { language, t } = useLanguage()
  const { navigate } = useTabNavigate()
  const toast = useToast()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const { isPending, mutateAsync } = useMutation({ mutationFn: deleteAccount })

  function handleConfirm() {
    // On the promise, not in mutate's callbacks: those are dropped once the login screen replaces this one.
    mutateAsync().then(
      () => {
        navigate("/")
        toast.showSuccess(t("settings.deleteAccount.done"))
      },
      (error) => {
        setIsDialogOpen(false)
        toast.showError(formatApiErrorMessage(language, error))
      },
    )
  }

  return (
    <>
      <BackLink />
      <PageTitle>{t("settings.deleteAccount.label")}</PageTitle>
      <p className="text-base text-muted-foreground">
        {t("settings.deleteAccount.intro")}
      </p>

      <Card className="mt-4">
        <ExportCsvRow note={t("settings.deleteAccount.exportNote")} />
      </Card>

      <Button
        className="mt-4 w-full"
        // Deleting mid-export would lose the data the user is trying to keep.
        disabled={!online || isExporting}
        onClick={() => setIsDialogOpen(true)}
        type="button"
        variant="danger"
      >
        {t("settings.deleteAccount.label")}
      </Button>

      <ConfirmationDialog
        confirmLabel={t("settings.deleteAccount.label")}
        confirmingLabel={t("settings.deleteAccount.confirming")}
        description={t("settings.deleteAccount.description")}
        isConfirming={isPending}
        onConfirm={handleConfirm}
        onOpenChange={(open) => {
          if (!isPending) {
            setIsDialogOpen(open)
          }
        }}
        open={isDialogOpen}
        title={t("settings.deleteAccount.title")}
      />
    </>
  )
}
