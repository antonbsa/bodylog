import { McpServer } from "@modelcontextprotocol/server"
import * as z from "zod"

import { buildImportAgentPrompt } from "../../../../../domain/import-agent-prompt"
import { ValidationError } from "../../../../../infra/errors"
import { GoalListResponse } from "../../../../../contracts/goals"
import { CollectorMeasurementsResponse } from "../../../../../contracts/measurements"
import type { User } from "../../db/repositories/users"
import type { RequestRepositories } from "../../http/request-repositories"
import { listCollectorMeasurements } from "../collector/list-measurements"
import { listGoals } from "../goals/list-goals"
import { renderImportFormat } from "../import-format/render-import-format"

const IMPORT_FORMAT_URI = "bodylog://import-format"

/** Builds the read-only server for one request; the tools only ever see what `repositories` (scoped to `user`) return. */
export function createMcpServer(
  repositories: RequestRepositories,
  user: User,
): McpServer {
  const server = new McpServer({
    name: "bodylog",
    title: "BodyLog",
    description:
      "Consulta, somente leitura, das medidas corporais registradas no BodyLog.",
    version: "1.0.0",
  })

  server.registerTool(
    "list_measurements",
    {
      title: "Listar medidas",
      description:
        "Lista as medidas corporais do usuário em ordem crescente de data, com os valores derivados (IMC, gordura e músculo em kg). Sem filtros, devolve todas.",
      inputSchema: z.object({
        from: z
          .string()
          .optional()
          .describe("Data inicial, inclusiva, no formato YYYY-MM-DD."),
        to: z
          .string()
          .optional()
          .describe("Data final, inclusiva, no formato YYYY-MM-DD."),
      }),
      outputSchema: CollectorMeasurementsResponse,
      annotations: { readOnlyHint: true },
    },
    async ({ from, to }) => {
      try {
        const body = await listCollectorMeasurements(
          repositories.measurements,
          user.heightCm,
          {
            from: from ?? null,
            to: to ?? null,
          },
        )

        return {
          content: [{ type: "text", text: JSON.stringify(body) }],
          structuredContent: body,
        }
      } catch (error) {
        // A bad date is the caller's mistake, so the model gets to read it and retry instead of seeing a protocol error.
        if (error instanceof ValidationError) {
          return {
            content: [
              { type: "text", text: `${error.message} ${error.action}` },
            ],
            isError: true,
          }
        }

        throw error
      }
    },
  )

  server.registerTool(
    "list_goals",
    {
      title: "Listar metas",
      description:
        "Lista as metas de peso do usuário em vigor no período, em ordem crescente de início, com os alvos, o ritmo, as referências iniciais e o período de validade de cada uma. Sem filtros, devolve todas.",
      inputSchema: z.object({
        from: z
          .string()
          .optional()
          .describe("Data inicial, inclusiva, no formato YYYY-MM-DD."),
        to: z
          .string()
          .optional()
          .describe("Data final, inclusiva, no formato YYYY-MM-DD."),
      }),
      outputSchema: GoalListResponse,
      annotations: { readOnlyHint: true },
    },
    async ({ from, to }) => {
      try {
        const body = await listGoals(repositories.goals, {
          from: from ?? null,
          to: to ?? null,
        })

        return {
          content: [{ type: "text", text: JSON.stringify(body) }],
          structuredContent: body,
        }
      } catch (error) {
        // Same as list_measurements: a bad range is the caller's mistake, so the model reads it and retries.
        if (error instanceof ValidationError) {
          return {
            content: [
              { type: "text", text: `${error.message} ${error.action}` },
            ],
            isError: true,
          }
        }

        throw error
      }
    },
  )

  server.registerResource(
    "import-format",
    IMPORT_FORMAT_URI,
    {
      title: "Formato de importação",
      description:
        "Instruções do formato de CSV que o BodyLog importa, para converter uma planilha.",
      mimeType: "text/markdown",
    },
    () => ({
      contents: [
        {
          uri: IMPORT_FORMAT_URI,
          mimeType: "text/markdown",
          text: renderImportFormat(),
        },
      ],
    }),
  )

  server.registerPrompt(
    "convert_spreadsheet",
    {
      title: "Converter planilha",
      description:
        "Converte a planilha do usuário em um CSV no formato de importação do BodyLog.",
    },
    () => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: buildImportAgentPrompt(
              "do formato de importação incluído abaixo",
            ),
          },
        },
        {
          role: "user",
          content: {
            type: "resource",
            resource: {
              uri: IMPORT_FORMAT_URI,
              mimeType: "text/markdown",
              text: renderImportFormat(),
            },
          },
        },
      ],
    }),
  )

  return server
}
