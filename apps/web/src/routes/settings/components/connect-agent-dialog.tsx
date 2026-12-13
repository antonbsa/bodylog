import { useState } from "react"
import { cn } from "@/lib/utils"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { Button } from "@/components/busy-button"
import { useCopyFeedback } from "@/routes/settings/hooks/use-copy-feedback"
import { CopyButton } from "@/routes/settings/components/copy-button"
import { CopyStatus } from "@/routes/settings/components/copy-status"
import { settingsRowClass } from "@/routes/settings/components/settings-row"

const CLIENTS = [
  { label: "Claude.ai", value: "claude-ai" },
  { label: "Claude Code", value: "claude-code" },
] as const

const codeClass = "font-mono text-sm wrap-anywhere"

type Client = (typeof CLIENTS)[number]["value"]

/** "Como conectar" row that opens the per-client steps for adding the MCP server, keeping the long instructions out of Settings. */
export function ConnectAgentDialog({ mcpUrl }: { mcpUrl: string }) {
  const [client, setClient] = useState<Client>("claude-ai")
  const { copy, copyStatus, isFading, isJustCopied, reset } = useCopyFeedback()
  const command = `claude mcp add --transport http bodylog ${mcpUrl} --header "Authorization: Bearer <token>"`

  return (
    <Dialog onOpenChange={(open) => !open && reset()}>
      <DialogTrigger asChild>
        <button className={settingsRowClass} type="button">
          Como conectar
          <CaretRight
            aria-hidden
            className="text-muted-foreground"
            size={20}
            weight="bold"
          />
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-w-dialog-wide">
        <DialogHeader>
          <DialogTitle>Como conectar</DialogTitle>
        </DialogHeader>
        <SegmentedControl
          aria-label="Cliente"
          onValueChange={(value) => {
            setClient(value as Client)
            reset()
          }}
          value={client}
        >
          {CLIENTS.map((option) => (
            <SegmentedControlItem key={option.value} value={option.value}>
              {option.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>

        {client === "claude-ai" ? (
          <>
            <ol className="grid list-decimal gap-2 pl-6 text-base marker:text-muted-foreground">
              <li>
                Em Configurações, abra Conectores e adicione um conector
                personalizado.
              </li>
              <li>
                Em URL, use <code className={codeClass}>{mcpUrl}</code>.
              </li>
              <li>
                No cabeçalho de requisição, use{" "}
                <code className={codeClass}>
                  Authorization: Bearer &lt;token&gt;
                </code>{" "}
                com um token seu.
              </li>
            </ol>
            <p className="text-xs text-muted-foreground">
              Em planos Team e Enterprise, o proprietário define o cabeçalho e
              todos os membros compartilham o mesmo acesso.
            </p>
          </>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              Rode no terminal, trocando &lt;token&gt; por um token seu.
            </p>
            <div className="flex items-start gap-2">
              <pre
                className={cn(
                  codeClass,
                  "min-w-0 flex-1 rounded-md bg-muted px-3 py-3 whitespace-pre-wrap",
                )}
              >
                {command}
              </pre>
              <CopyButton
                copied={isJustCopied}
                label="Copiar comando"
                onCopy={() => copy(command)}
              />
            </div>
            <CopyStatus
              copiedText="Comando copiado."
              failedText="Não foi possível copiar. Selecione o comando e copie."
              isFading={isFading}
              status={copyStatus}
            />
          </>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Fechar
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
