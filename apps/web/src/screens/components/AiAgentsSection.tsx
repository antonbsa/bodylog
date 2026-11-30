import { Input } from "@/components/ui/input"
import { useCopyFeedback } from "../../hooks/useCopyFeedback"
import { ApiTokenList } from "./ApiTokenList"
import { ConnectAgentDialog } from "./ConnectAgentDialog"
import { CopyButton } from "./CopyButton"
import { CopyStatus } from "./CopyStatus"
import { SettingsSection } from "./SettingsRow"

/** Ajustes group with everything an AI agent needs to read the user's measurements: the MCP URL, the API tokens and the setup guide. */
export function AiAgentsSection() {
  const mcpUrl = `${window.location.origin}/mcp`
  const { copy, copyStatus, isFading, isJustCopied } = useCopyFeedback()

  return (
    <SettingsSection id="ai-agents-title" title="Agentes de IA">
      <div className="grid gap-2 py-3">
        <p className="text-sm text-muted-foreground">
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
            onCopy={() => copy(mcpUrl)}
          />
        </div>
        <CopyStatus
          copiedText="URL copiada."
          failedText="Não foi possível copiar. Selecione a URL e copie."
          isFading={isFading}
          status={copyStatus}
        />
      </div>

      <ApiTokenList />
      <ConnectAgentDialog mcpUrl={mcpUrl} />
    </SettingsSection>
  )
}
