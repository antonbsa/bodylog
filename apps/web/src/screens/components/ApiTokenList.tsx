import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { cn } from "@/lib/utils"

import { formatApiErrorMessage } from "../../../../../infra/errors"
import { MAX_API_TOKENS_PER_USER } from "../../../../../domain/api-token"
import type { ApiTokenSummary } from "../../../../../contracts/api-tokens"
import { listApiTokens, revokeApiToken } from "../../api/api-tokens"
import { queryKeys } from "../../api/queryKeys"
import { LoadingText } from "../../components/LoadingText"
import { useToast } from "../../hooks/useToast"
import { formatApiTokenDetails } from "../../utils/api-tokens"
import { ConfirmationDialog } from "./ConfirmationDialog"
import { CreateApiTokenDialog } from "./CreateApiTokenDialog"
import { settingsRowClass } from "./SettingsRow"

/** Rows of the Agentes de IA card where the user lists, creates and revokes personal API tokens. */
export function ApiTokenList() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const tokensQuery = useQuery({
    queryFn: listApiTokens,
    queryKey: queryKeys.apiTokens,
  })
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [pendingRevoke, setPendingRevoke] = useState<ApiTokenSummary | null>(
    null,
  )
  const [isRevoking, setIsRevoking] = useState(false)
  const tokens = tokensQuery.data ?? []
  const isAtLimit = tokens.length >= MAX_API_TOKENS_PER_USER

  function handleConfirmRevoke() {
    if (!pendingRevoke) {
      return
    }

    setIsRevoking(true)

    revokeApiToken(pendingRevoke.id)
      .then(async () => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.apiTokens })
        toast.showSuccess("Token revogado")
      })
      .catch((error: unknown) => toast.showError(formatApiErrorMessage(error)))
      .finally(() => {
        setIsRevoking(false)
        setPendingRevoke(null)
      })
  }

  return (
    <>
      {tokensQuery.isPending && (
        <p className="py-3 text-sm text-muted-foreground">
          <LoadingText>Carregando…</LoadingText>
        </p>
      )}
      {tokensQuery.isError && (
        <p className="py-3 text-sm text-destructive" role="alert">
          {formatApiErrorMessage(tokensQuery.error)}
        </p>
      )}

      {tokens.length > 0 && (
        <ul aria-label="Tokens de API" className="divide-y divide-border">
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
                  {formatApiTokenDetails(token)}
                </span>
              </span>
              <button
                aria-label={`Revogar ${token.name}`}
                className="min-h-tap shrink-0 rounded-md px-1 text-base text-destructive outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                onClick={() => setPendingRevoke(token)}
                type="button"
              >
                Revogar
              </button>
            </li>
          ))}
        </ul>
      )}

      {tokensQuery.isSuccess &&
        (isAtLimit ? (
          <p className="py-3 text-xs text-muted-foreground">
            Você já tem {MAX_API_TOKENS_PER_USER} tokens. Revogue um para criar
            outro.
          </p>
        ) : (
          <button
            className={cn(settingsRowClass, "text-primary")}
            onClick={() => setIsCreateOpen(true)}
            type="button"
          >
            Criar token
          </button>
        ))}

      <CreateApiTokenDialog
        existingNames={tokens.map((token) => token.name)}
        onOpenChange={setIsCreateOpen}
        open={isCreateOpen}
      />

      <ConfirmationDialog
        confirmLabel="Revogar"
        confirmingLabel="Revogando…"
        description={`Clientes que usam "${pendingRevoke?.name ?? ""}" perdem o acesso na hora. Esta ação não pode ser desfeita.`}
        isConfirming={isRevoking}
        onConfirm={handleConfirmRevoke}
        onOpenChange={(open) => {
          if (!open && !isRevoking) {
            setPendingRevoke(null)
          }
        }}
        open={pendingRevoke !== null}
        title="Revogar token"
      />
    </>
  )
}
