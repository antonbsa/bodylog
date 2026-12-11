import { useState, type FormEvent } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { formatApiErrorMessage } from "@errors"
import {
  API_TOKEN_NAME_MAX_LENGTH,
  normalizeApiTokenName,
} from "@domain/api-token"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/busy-button"
import { createApiToken } from "@/api/api-tokens"
import { queryKeys } from "@/api/query-keys"
import { useCopyFeedback } from "@/routes/settings/use-copy-feedback"
import { CopyButton } from "@/routes/settings/copy-button"
import { CopyStatus } from "@/routes/settings/copy-status"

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
  const queryClient = useQueryClient()
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const { copy, copyStatus, isFading, isJustCopied, reset } = useCopyFeedback()
  const [isCopyFromIcon, setIsCopyFromIcon] = useState(false)
  const normalizedName = normalizeApiTokenName(name)
  const isDuplicateName =
    normalizedName !== null && existingNames.includes(normalizedName)
  const nameError = isDuplicateName
    ? "Já existe um token com esse nome."
    : error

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
      setError("Informe um nome para o token.")
      return
    }

    setIsCreating(true)
    setError(null)

    createApiToken(normalizedName)
      .then(async (created) => {
        setCreatedToken(created.token)
        copyToken(created.token)
        await queryClient.invalidateQueries({ queryKey: queryKeys.apiTokens })
      })
      .catch((createError: unknown) =>
        setError(formatApiErrorMessage(createError)),
      )
      .finally(() => setIsCreating(false))
  }

  /** Copies the token; with `fromIcon`, the icon also turns into a check until the feedback fades. */
  function copyToken(token: string, fromIcon = false) {
    setIsCopyFromIcon(fromIcon)
    copy(token)
  }

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogContent aria-describedby={undefined}>
        {createdToken ? (
          <>
            <DialogHeader>
              <DialogTitle>Token criado</DialogTitle>
              <p className="text-xs text-muted-foreground">
                Copie o token agora. Ele não será mostrado novamente.
              </p>
            </DialogHeader>
            <div className="flex items-start gap-2">
              <Textarea
                aria-label="Token"
                className="field-sizing-content resize-none bg-muted font-mono break-all"
                onFocus={(event) => event.target.select()}
                readOnly
                rows={2}
                spellCheck={false}
                value={createdToken}
              />
              <CopyButton
                copied={isCopyFromIcon && isJustCopied}
                label="Copiar token"
                onCopy={() => copyToken(createdToken, true)}
              />
            </div>
            {/* Feedback stays inside the dialog: the modal hides the page's toasts from screen readers. */}
            <CopyStatus
              copiedText="Token copiado."
              failedText="Não foi possível copiar. Toque no ícone."
              isFading={isFading}
              status={copyStatus}
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button">Concluir</Button>
              </DialogClose>
            </DialogFooter>
          </>
        ) : (
          <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>Novo token</DialogTitle>
            </DialogHeader>
            <Field>
              <FieldLabel htmlFor="token-name">Nome</FieldLabel>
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
                placeholder="Ex.: Agente de IA"
                value={name}
              />
              <FieldError
                id="token-name-error"
                role={nameError ? "alert" : undefined}
              >
                {nameError}
              </FieldError>
            </Field>
            <DialogFooter>
              <DialogClose asChild>
                <Button disabled={isCreating} type="button" variant="secondary">
                  Cancelar
                </Button>
              </DialogClose>
              <Button
                busy={isCreating}
                busyLabel="Criando…"
                disabled={isCreating || isDuplicateName}
                type="submit"
              >
                Criar token
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
