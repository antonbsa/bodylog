import { useState, type FormEvent } from "react"

import { formatApiErrorMessage } from "@/lib/error-text"
import {
  API_TOKEN_NAME_MAX_LENGTH,
  normalizeApiTokenName,
} from "@domain/api-token"
import {
  FormSheet,
  FormSheetClose,
  FormSheetContent,
  FormSheetForm,
  FormSheetLayout,
  FormSheetSubmit,
} from "@/components/ui/form-sheet"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useLanguage } from "@/hooks/use-language"
import { useCreateApiToken } from "@/hooks/use-api-tokens"
import { useCopyFeedback } from "@/routes/settings/hooks/use-copy-feedback"
import { CopyButton } from "@/routes/settings/components/copy-button"
import { CopyStatus } from "@/routes/settings/components/copy-status"

type CreateApiTokenDialogProps = {
  existingNames: string[]
  onOpenChange: (open: boolean) => void
  open: boolean
}

/** Asks for a name, then shows the new token once, already copied, since the API never returns it again. */
export function CreateApiTokenDialog({
  existingNames,
  onOpenChange,
  open,
}: CreateApiTokenDialogProps) {
  const { language, t } = useLanguage()
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)
  const createMutation = useCreateApiToken()
  const isCreating = createMutation.isPending
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const { copy, copyStatus, isFading, isJustCopied, reset } = useCopyFeedback()
  const [isCopyFromIcon, setIsCopyFromIcon] = useState(false)
  const normalizedName = normalizeApiTokenName(name)
  const isDuplicateName =
    normalizedName !== null && existingNames.includes(normalizedName)
  const nameError = isDuplicateName ? t("settings.tokens.nameDuplicate") : error

  function handleOpenChange(nextOpen: boolean) {
    if (isCreating) {
      return
    }

    if (!nextOpen) {
      reset()
      setName("")
      setError(null)
      setCreatedToken(null)
      setIsCopyFromIcon(false)
    }

    onOpenChange(nextOpen)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isDuplicateName) {
      return
    }

    if (normalizedName === null) {
      setError(t("settings.tokens.nameRequired"))
      return
    }

    setError(null)
    createMutation.mutate(normalizedName, {
      onError: (createError) =>
        setError(formatApiErrorMessage(language, createError)),
      onSuccess: (created) => {
        setCreatedToken(created.token)
        copyToken(created.token)
      },
    })
  }

  /** Copies the token; with `fromIcon`, the icon also turns into a check until the feedback fades. */
  function copyToken(token: string, fromIcon = false) {
    setIsCopyFromIcon(fromIcon)
    copy(token)
  }

  return (
    <FormSheet onOpenChange={handleOpenChange} open={open}>
      <FormSheetContent aria-describedby={undefined}>
        {createdToken ? (
          <>
            <FormSheetLayout
              action={
                <FormSheetClose primary>
                  {t("settings.tokens.done")}
                </FormSheetClose>
              }
              className="gap-2"
              title={t("settings.tokens.createdTitle")}
            >
              <p className="text-xs text-muted-foreground">
                {t("settings.tokens.copyNow")}
              </p>
              <div className="flex items-start gap-2">
                <Textarea
                  aria-label={t("settings.tokens.tokenLabel")}
                  className="field-sizing-content resize-none bg-muted font-mono break-all"
                  onFocus={(event) => event.target.select()}
                  readOnly
                  rows={2}
                  spellCheck={false}
                  value={createdToken}
                />
                <CopyButton
                  copied={isCopyFromIcon && isJustCopied}
                  label={t("settings.tokens.copyToken")}
                  onCopy={() => copyToken(createdToken, true)}
                />
              </div>
              {/* Feedback stays inside the sheet: the modal hides the page's toasts from screen readers. */}
              <CopyStatus
                copiedText={t("settings.tokens.tokenCopied")}
                failedText={t("settings.tokens.tokenCopyFailed")}
                isFading={isFading}
                status={copyStatus}
              />
            </FormSheetLayout>
          </>
        ) : (
          <FormSheetForm onSubmit={handleSubmit}>
            <FormSheetLayout
              action={
                <FormSheetSubmit
                  busy={isCreating}
                  busyLabel={t("settings.tokens.creating")}
                  disabled={isCreating || isDuplicateName}
                >
                  {t("settings.tokens.create")}
                </FormSheetSubmit>
              }
              cancel={
                <FormSheetClose disabled={isCreating}>
                  {t("common.cancel")}
                </FormSheetClose>
              }
              title={t("settings.tokens.newTitle")}
            >
              <Field>
                <FieldLabel htmlFor="token-name">
                  {t("settings.tokens.name")}
                </FieldLabel>
                <Input
                  aria-describedby={nameError ? "token-name-error" : undefined}
                  aria-invalid={nameError ? true : undefined}
                  autoComplete="off"
                  disabled={isCreating}
                  id="token-name"
                  maxLength={API_TOKEN_NAME_MAX_LENGTH}
                  onChange={(event) => {
                    setName(event.target.value)
                    setError(null)
                  }}
                  placeholder={t("settings.tokens.namePlaceholder")}
                  value={name}
                />
                <FieldError
                  id="token-name-error"
                  role={nameError ? "alert" : undefined}
                >
                  {nameError}
                </FieldError>
              </Field>
            </FormSheetLayout>
          </FormSheetForm>
        )}
      </FormSheetContent>
    </FormSheet>
  )
}
