import { useState } from "react"

import { cn } from "@/lib/utils"

import { formatApiErrorMessage } from "@/lib/error-text"
import { MAX_API_TOKENS_PER_USER } from "@domain/api-token"
import type { ApiTokenSummary } from "@contracts/api-tokens"
import { useApiTokens, useRevokeApiToken } from "@/hooks/use-api-tokens"
import { LoadingText } from "@/components/loading-text"
import { Button } from "@/components/busy-button"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useLanguage } from "@/hooks/use-language"
import { useToast } from "@/hooks/use-toast"
import { formatApiTokenDetails } from "@/routes/settings/lib/api-token-details"
import { ConfirmationDialog } from "@/components/confirmation-dialog"
import { CreateApiTokenDialog } from "@/routes/settings/components/create-api-token-dialog"
import { settingsRowClass } from "@/routes/settings/components/settings-row"

/** Rows of the AI agents card where the user lists, creates and revokes personal API tokens. */
export function ApiTokenList() {
  const toast = useToast()
  const { language, t } = useLanguage()
  const tokensQuery = useApiTokens()
  const online = useOnlineStatus()
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [pendingRevoke, setPendingRevoke] = useState<ApiTokenSummary | null>(
    null,
  )
  const revokeMutation = useRevokeApiToken()
  const isRevoking = revokeMutation.isPending
  const tokens = tokensQuery.data ?? []
  const isAtLimit = tokens.length >= MAX_API_TOKENS_PER_USER

  function handleConfirmRevoke() {
    if (!pendingRevoke) {
      return
    }

    revokeMutation.mutate(pendingRevoke.id, {
      onError: (error) =>
        toast.showError(formatApiErrorMessage(language, error)),
      onSettled: () => setPendingRevoke(null),
      onSuccess: () => toast.showSuccess(t("settings.tokens.revoked")),
    })
  }

  return (
    <>
      {tokensQuery.isPending && (
        <p className="py-3 text-sm text-muted-foreground">
          <LoadingText>{t("common.loading")}</LoadingText>
        </p>
      )}
      {tokensQuery.isError && tokensQuery.data === undefined && (
        <p className="py-3 text-sm text-destructive" role="alert">
          {formatApiErrorMessage(language, tokensQuery.error)}
        </p>
      )}

      {tokens.length > 0 && (
        <ul
          aria-label={t("settings.tokens.list")}
          className="divide-y divide-border"
        >
          {tokens.map((token) => (
            <li
              className="flex min-h-control items-center gap-3 py-2"
              key={token.id}
            >
              <span className="grid min-w-0 flex-1">
                <strong className="truncate text-base font-medium">
                  {token.name}
                </strong>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatApiTokenDetails(language, token, t)}
                </span>
              </span>
              {/* The negative margins keep the row's height and the label on the card's inset. */}
              <Button
                aria-label={t("settings.tokens.revokeLabel", {
                  name: token.name,
                })}
                className="-my-2 -mr-4 -ml-3"
                disabled={!online}
                onClick={() => setPendingRevoke(token)}
                type="button"
                variant="plain-danger"
              >
                {t("settings.tokens.revoke")}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {tokensQuery.data !== undefined &&
        (isAtLimit ? (
          <p className="py-3 text-xs text-muted-foreground">
            {t("settings.tokens.limit", { max: MAX_API_TOKENS_PER_USER })}
          </p>
        ) : (
          <button
            className={cn(settingsRowClass, "text-primary")}
            disabled={!online}
            onClick={() => setIsCreateOpen(true)}
            type="button"
          >
            {t("settings.tokens.create")}
          </button>
        ))}

      <CreateApiTokenDialog
        existingNames={tokens.map((token) => token.name)}
        onOpenChange={setIsCreateOpen}
        open={isCreateOpen}
      />

      <ConfirmationDialog
        cancelLabel={t("common.cancel")}
        confirmLabel={t("settings.tokens.revoke")}
        confirmingLabel={t("settings.tokens.revoking")}
        description={t("settings.tokens.revokeDescription", {
          name: pendingRevoke?.name ?? "",
        })}
        isConfirming={isRevoking}
        onConfirm={handleConfirmRevoke}
        onOpenChange={(open) => {
          if (!open && !isRevoking) {
            setPendingRevoke(null)
          }
        }}
        open={pendingRevoke !== null}
        title={t("settings.tokens.revokeTitle")}
      />
    </>
  )
}
