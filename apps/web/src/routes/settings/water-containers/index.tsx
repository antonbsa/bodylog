import { useState } from "react"
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { Link, Navigate } from "react-router"

import { ConfirmationDialog } from "@/components/confirmation-dialog"
import { PageTitle } from "@/components/page-title"
import { Card } from "@/components/ui/card"
import { useLanguage } from "@/hooks/use-language"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useSessionUser } from "@/hooks/use-session-user"
import { useToast } from "@/hooks/use-toast"
import {
  useCreateWaterContainer,
  useDeleteWaterContainer,
  useMakeWaterContainerDefault,
  useUpdateWaterContainer,
  useWaterContainers,
} from "@/hooks/use-water"
import { formatApiErrorMessage } from "@/lib/error-text"
import { containerChoices } from "@/lib/water-containers"
import { ChoiceRow } from "@/routes/settings/components/choice-row"
import { SettingsSection } from "@/routes/settings/components/settings-row"
import { ContainerList } from "@/routes/settings/water-containers/components/container-list"
import { WaterContainerDialog } from "@/routes/settings/water-containers/components/water-container-dialog"
import type { WaterContainer } from "@contracts/water"

/** Settings subscreen for the water containers (ADR 0064): pick the default, add, edit and delete; needs a connection. */
export function WaterContainersScreen() {
  const { language, t } = useLanguage()
  const toast = useToast()
  const online = useOnlineStatus()
  const user = useSessionUser().data ?? null
  const containers = useWaterContainers(user?.waterEnabled === true)
  const createContainer = useCreateWaterContainer()
  const updateContainer = useUpdateWaterContainer()
  const makeDefault = useMakeWaterContainerDefault()
  const deleteContainer = useDeleteWaterContainer()
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  // Null while adding; kept after closing, so the form doesn't change while it slides out.
  const [editedContainer, setEditedContainer] = useState<WaterContainer | null>(
    null,
  )
  const [pendingDelete, setPendingDelete] = useState<WaterContainer | null>(
    null,
  )
  const showError = (error: unknown) =>
    toast.showError(formatApiErrorMessage(language, error))
  const isSaving = createContainer.isPending || updateContainer.isPending
  const saveError = createContainer.error ?? updateContainer.error
  const items = containers.data ?? []
  const defaultId = items.find((container) => container.isDefault)?.id ?? ""
  const isBusy =
    isSaving || makeDefault.isPending || deleteContainer.isPending || !online

  if (user !== null && !user.waterEnabled) {
    return <Navigate replace to="/settings" />
  }

  function openEditor(container: WaterContainer | null) {
    createContainer.reset()
    updateContainer.reset()
    setEditedContainer(container)
    setIsEditorOpen(true)
  }

  function saveContainer(input: { capacityMl: number; name: string }) {
    const onSuccess = () => setIsEditorOpen(false)

    if (editedContainer) {
      updateContainer.mutate(
        { id: editedContainer.id, update: input },
        { onSuccess },
      )
    } else {
      createContainer.mutate(input, { onSuccess })
    }
  }

  function confirmDelete() {
    if (!pendingDelete) {
      return
    }

    deleteContainer.mutate(pendingDelete.id, {
      onError: (error) => {
        setPendingDelete(null)
        showError(error)
      },
      onSuccess: () => setPendingDelete(null),
    })
  }

  return (
    <>
      <Link
        aria-label={t("settings.water.back")}
        className="mt-2 grid size-tap place-items-center rounded-full border border-border bg-card text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        to="/settings"
      >
        <CaretLeft aria-hidden="true" size={22} weight="bold" />
      </Link>
      <PageTitle>{t("settings.water.containers")}</PageTitle>
      <Card className="mt-2">
        <ChoiceRow
          choices={containerChoices(language, items)}
          current={defaultId}
          disabled={isBusy || items.length === 0}
          label={t("settings.water.default")}
          onChoose={(id) =>
            id !== defaultId && makeDefault.mutate(id, { onError: showError })
          }
        />
      </Card>
      <SettingsSection
        id="water-containers-title"
        title={t("settings.water.containerSizes")}
      >
        {containers.isError && containers.data === undefined ? (
          <p className="py-3 text-sm text-destructive" role="alert">
            {formatApiErrorMessage(language, containers.error)}
          </p>
        ) : (
          <ContainerList
            containers={items}
            disabled={isBusy}
            onAdd={() => openEditor(null)}
            onEdit={openEditor}
          />
        )}
      </SettingsSection>

      <WaterContainerDialog
        canDelete={editedContainer !== null && items.length > 1}
        container={editedContainer}
        error={saveError}
        isBusy={isSaving}
        onDelete={() => {
          setPendingDelete(editedContainer)
          setIsEditorOpen(false)
        }}
        onOpenChange={(open) => !open && !isSaving && setIsEditorOpen(false)}
        onSave={saveContainer}
        open={isEditorOpen}
      />
      <ConfirmationDialog
        confirmLabel={t("common.delete")}
        confirmingLabel={t("common.deleting")}
        description={t("settings.water.containerDeleteDescription")}
        isConfirming={deleteContainer.isPending}
        onConfirm={confirmDelete}
        onOpenChange={(open) =>
          !open && !deleteContainer.isPending && setPendingDelete(null)
        }
        open={pendingDelete !== null}
        title={t("settings.water.containerDeleteTitle", {
          name: pendingDelete?.name ?? "",
        })}
      />
    </>
  )
}
