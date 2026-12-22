import { McpServer } from "@modelcontextprotocol/server"
import * as z from "zod"

import { buildImportAgentPrompt } from "../../../../../domain/import-agent-prompt"
import { ValidationError } from "../../../../../infra/errors"
import { GoalListResponse } from "../../../../../contracts/goals"
import { CollectorMeasurementsResponse } from "../../../../../contracts/measurements"
import { CollectorWaterResponse } from "../../../../../contracts/water"
import type { User } from "../../db/repositories/users"
import type { RequestRepositories } from "../../http/request-repositories"
import { listCollectorMeasurements } from "../collector/list-measurements"
import { listCollectorWaterTotals } from "../collector/list-water-totals"
import { listGoals } from "../goals/list-goals"
import { renderImportFormat } from "../import-format/render-import-format"

const IMPORT_FORMAT_URI = "bodylog://import-format"

/** Answers a tool call with the body as JSON; a validation error becomes a tool error. */
async function answerTool<T extends Record<string, unknown>>(
  load: () => Promise<T>,
) {
  try {
    const body = await load()

    return {
      content: [{ type: "text" as const, text: JSON.stringify(body) }],
      structuredContent: body,
    }
  } catch (error) {
    // A bad date is the caller's mistake, so the model gets to read it and retry instead of seeing a protocol error.
    if (error instanceof ValidationError) {
      return {
        content: [
          { type: "text" as const, text: `${error.message} ${error.action}` },
        ],
        isError: true,
      }
    }

    throw error
  }
}

/** Builds the read-only server for one request; the tools only ever see what `repositories` (scoped to `user`) return. */
export function createMcpServer(
  repositories: RequestRepositories,
  user: User,
): McpServer {
  const server = new McpServer({
    name: "bodylog",
    title: "BodyLog",
    description:
      "Read-only access to the body measurements, weight goals and water intake recorded in BodyLog.",
    version: "1.0.0",
  })

  server.registerTool(
    "list_measurements",
    {
      title: "List measurements",
      description:
        "Lists the user's body measurements in ascending date order, with the derived values (BMI, fat and muscle in kg). Without filters, returns all of them.",
      inputSchema: z.object({
        from: z
          .string()
          .optional()
          .describe("Start date, inclusive, in YYYY-MM-DD format."),
        to: z
          .string()
          .optional()
          .describe("End date, inclusive, in YYYY-MM-DD format."),
      }),
      outputSchema: CollectorMeasurementsResponse,
      annotations: { readOnlyHint: true },
    },
    ({ from, to }) =>
      answerTool(() =>
        listCollectorMeasurements(repositories.measurements, user.heightCm, {
          from: from ?? null,
          to: to ?? null,
        }),
      ),
  )

  server.registerTool(
    "list_goals",
    {
      title: "List goals",
      description:
        "Lists the user's weight goals in force over the period, in ascending start order, with each goal's targets, pace, starting references and validity period. Without filters, returns all of them.",
      inputSchema: z.object({
        from: z
          .string()
          .optional()
          .describe("Start date, inclusive, in YYYY-MM-DD format."),
        to: z
          .string()
          .optional()
          .describe("End date, inclusive, in YYYY-MM-DD format."),
      }),
      outputSchema: GoalListResponse,
      annotations: { readOnlyHint: true },
    },
    ({ from, to }) =>
      answerTool(() =>
        listGoals(repositories.goals, {
          from: from ?? null,
          to: to ?? null,
        }),
      ),
  )

  server.registerTool(
    "list_water_totals",
    {
      title: "List water totals",
      description:
        "Lists the user's water intake per day in ml, in ascending date order. A date with nothing logged is absent, which is not the same as zero. Without filters, returns every date.",
      inputSchema: z.object({
        from: z
          .string()
          .optional()
          .describe("Start date, inclusive, in YYYY-MM-DD format."),
        to: z
          .string()
          .optional()
          .describe("End date, inclusive, in YYYY-MM-DD format."),
      }),
      outputSchema: CollectorWaterResponse,
      annotations: { readOnlyHint: true },
    },
    ({ from, to }) =>
      answerTool(() =>
        listCollectorWaterTotals(repositories.waterLogs, {
          from: from ?? null,
          to: to ?? null,
        }),
      ),
  )

  server.registerResource(
    "import-format",
    IMPORT_FORMAT_URI,
    {
      title: "Import format",
      description:
        "Instructions for the CSV format BodyLog imports, for converting a spreadsheet.",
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
      title: "Convert spreadsheet",
      description:
        "Converts the user's spreadsheet into a CSV in the BodyLog import format.",
    },
    () => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: buildImportAgentPrompt("in the import format included below"),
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
