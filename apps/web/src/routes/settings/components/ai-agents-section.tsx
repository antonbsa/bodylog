import { Input } from "@/components/ui/input"
import { useCopyFeedback } from "@/routes/settings/hooks/use-copy-feedback"
import { useToast } from "@/hooks/use-toast"
import { ApiTokenList } from "@/routes/settings/components/api-token-list"
import { ConnectAgentDialog } from "@/routes/settings/components/connect-agent-dialog"
import { CopyButton } from "@/routes/settings/components/copy-button"
import { SettingsSection } from "@/routes/settings/components/settings-row"

/** Settings group with everything an AI agent needs to read the user's measurements: the MCP URL, the API tokens and the setup guide. */
export function AiAgentsSection() {
  const mcpUrl = `${window.location.origin}/mcp`
  const { copy, isJustCopied } = useCopyFeedback()
  const toast = useToast()

  // A toast, not an inline line: this section is not in a modal, so the toast region stays announced.
  function copyUrl() {
    copy(mcpUrl).then((copied) =>
      copied
        ? toast.showSuccess("URL copiada.")
        : toast.showError("Não foi possível copiar. Selecione a URL e copie."),
    )
  }

  return (
    <SettingsSection id="ai-agents-title" title="Agentes de IA">
      <div className="grid gap-2 py-3">
        <p className="text-xs text-muted-foreground">
          Conecte um agente com esta URL e um token. Ele só lê suas medidas.
        </p>
        <div className="flex items-center gap-2">
          <Input
            aria-label="URL do servidor MCP"
            className="bg-muted px-3 font-mono"
            onFocus={(event) => event.target.select()}
            readOnly
            spellCheck={false}
            value={mcpUrl}
          />
          <CopyButton
            copied={isJustCopied}
            label="Copiar URL"
            onCopy={copyUrl}
          />
        </div>
      </div>

      <ApiTokenList />
      <ConnectAgentDialog mcpUrl={mcpUrl} />
    </SettingsSection>
  )
}
