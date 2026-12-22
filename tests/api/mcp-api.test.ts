import { describe, expect, it } from "vitest"

import { app } from "../../apps/api/src/app"
import { buildImportAgentPrompt } from "../../domain/import-agent-prompt"
import { renderImportFormat } from "../../apps/api/src/features/import-format/render-import-format"
import { GoalListResponse } from "../../contracts/goals"
import { CollectorMeasurementsResponse } from "../../contracts/measurements"
import type { CollectorWaterResponse } from "../../contracts/water"
import { readBody } from "./contracts"
import { createTestEnv, TEST_ORIGIN } from "./test-env"

type ToolResult<T = CollectorMeasurementsResponse> = {
  content: { text: string; type: string }[]
  isError?: boolean
  structuredContent?: T
}

/** The stateless legacy (2025) leg frames the JSON-RPC message as one SSE `data:` frame; a plain JSON body is also accepted. */
async function readRpc<T>(response: Response) {
  const text = await response.text()
  const data = text.startsWith("{")
    ? text
    : text
        .split("\n")
        .find((line) => line.startsWith("data:"))!
        .slice(5)

  return JSON.parse(data) as T
}

/** Ana (180 cm) and Bia each own measurements and one token. */
async function setup() {
  const testEnv = createTestEnv()

  testEnv.createUser("ana", "Ana", { heightCm: 180 })
  testEnv.createUser("bia", "Bia")
  const anaCookie = testEnv.createSession("ana")
  const biaCookie = testEnv.createSession("bia")

  for (const [date, weight] of [
    ["2026-06-12", 72.4],
    ["2026-06-10", 72.9],
    ["2026-06-11", 72.6],
  ] as const) {
    testEnv.insertMeasurement("ana", { date, weight_kg: weight })
  }

  testEnv.insertMeasurement("bia", { date: "2026-06-11", weight_kg: 60 })

  const createToken = async (cookie: string) =>
    readBody(
      await app.request(
        "/api/tokens",
        {
          body: JSON.stringify({ name: "Agente" }),
          headers: { cookie, "content-type": "application/json" },
          method: "POST",
        },
        testEnv.env,
      ),
      "POST /api/tokens",
      201,
    )

  const anaToken = await createToken(anaCookie)
  const biaToken = await createToken(biaCookie)

  const rpc = (
    headers: Record<string, string>,
    method: string,
    params: unknown = {},
  ) =>
    app.request(
      "/mcp",
      {
        body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
        headers: {
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
          ...headers,
        },
        method: "POST",
      },
      testEnv.env,
    )

  const callTool = async (
    token: string,
    args: Record<string, unknown> = {},
  ) => {
    const response = await rpc(bearer(token), "tools/call", {
      arguments: args,
      name: "list_measurements",
    })
    const body = await readRpc<{ result: ToolResult }>(response)

    return body.result
  }

  const callGoalsTool = async (
    token: string,
    args: Record<string, unknown> = {},
  ) => {
    const response = await rpc(bearer(token), "tools/call", {
      arguments: args,
      name: "list_goals",
    })
    const body = await readRpc<{ result: ToolResult<GoalListResponse> }>(
      response,
    )

    return body.result
  }

  const callWaterTool = async (
    token: string,
    args: Record<string, unknown> = {},
  ) => {
    const response = await rpc(bearer(token), "tools/call", {
      arguments: args,
      name: "list_water_totals",
    })
    const body = await readRpc<{ result: ToolResult<CollectorWaterResponse> }>(
      response,
    )

    return body.result
  }

  const collect = async (token: string, query = "") =>
    readBody(
      await app.request(
        `/api/collector/measurements${query}`,
        { headers: bearer(token) },
        testEnv.env,
      ),
      "GET /api/collector/measurements",
      200,
    )

  return {
    ...testEnv,
    anaCookie,
    anaToken,
    biaToken,
    callGoalsTool,
    callTool,
    callWaterTool,
    collect,
    rpc,
  }
}

/** Ana hides body fat in Settings, the way the app does. */
async function hideBodyFat(testEnv: Awaited<ReturnType<typeof setup>>) {
  const response = await app.request(
    "/api/me",
    {
      body: JSON.stringify({ measurementFields: ["musclePercentage"] }),
      headers: {
        cookie: testEnv.anaCookie,
        "content-type": "application/json",
      },
      method: "PATCH",
    },
    testEnv.env,
  )

  expect(response.status).toBe(200)
}

const bearer = (token: string) => ({ authorization: `Bearer ${token}` })

describe("POST /mcp", () => {
  it("initializes the server with its title", async () => {
    const { anaToken, rpc } = await setup()
    const response = await rpc(bearer(anaToken.token), "initialize", {
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
      protocolVersion: "2025-06-18",
    })
    const body = await readRpc<{
      result: { serverInfo: { name: string; title: string } }
    }>(response)

    expect(response.status).toBe(200)
    expect(body.result.serverInfo).toMatchObject({
      name: "weekilo",
      title: "Weekilo",
    })
  })

  it("lists list_measurements with its input and output schemas", async () => {
    const { anaToken, rpc } = await setup()
    const body = await readRpc<{
      result: {
        tools: {
          annotations?: { readOnlyHint?: boolean }
          inputSchema: { properties: Record<string, unknown> }
          name: string
          outputSchema?: unknown
          title: string
        }[]
      }
    }>(await rpc(bearer(anaToken.token), "tools/list"))

    expect(body.result.tools.map((tool) => tool.name)).toEqual([
      "list_measurements",
      "list_goals",
      "list_water_totals",
    ])
    expect(body.result.tools[0]).toMatchObject({
      annotations: { readOnlyHint: true },
      name: "list_measurements",
      title: "List measurements",
    })
    expect(Object.keys(body.result.tools[0].inputSchema.properties)).toEqual([
      "from",
      "to",
    ])
    expect(body.result.tools[0].outputSchema).toBeDefined()
  })

  it("lists list_goals as read-only with from and to", async () => {
    const { anaToken, rpc } = await setup()
    const body = await readRpc<{
      result: {
        tools: {
          annotations?: { readOnlyHint?: boolean }
          inputSchema: { properties: Record<string, unknown> }
          name: string
          outputSchema?: unknown
          title: string
        }[]
      }
    }>(await rpc(bearer(anaToken.token), "tools/list"))
    const tool = body.result.tools.find((item) => item.name === "list_goals")

    expect(tool).toMatchObject({
      annotations: { readOnlyHint: true },
      title: "List goals",
    })
    expect(Object.keys(tool?.inputSchema.properties ?? {})).toEqual([
      "from",
      "to",
    ])
    expect(tool?.outputSchema).toBeDefined()
  })

  it("lists list_water_totals as read-only with from and to", async () => {
    const { anaToken, rpc } = await setup()
    const body = await readRpc<{
      result: {
        tools: {
          annotations?: { readOnlyHint?: boolean }
          inputSchema: { properties: Record<string, unknown> }
          name: string
          outputSchema?: unknown
          title: string
        }[]
      }
    }>(await rpc(bearer(anaToken.token), "tools/list"))
    const tool = body.result.tools.find(
      (item) => item.name === "list_water_totals",
    )

    expect(tool).toMatchObject({
      annotations: { readOnlyHint: true },
      title: "List water totals",
    })
    expect(Object.keys(tool?.inputSchema.properties ?? {})).toEqual([
      "from",
      "to",
    ])
    expect(tool?.outputSchema).toBeDefined()
  })

  it("returns the owner's daily water totals in range, equal to the HTTP collector", async () => {
    const testEnv = await setup()

    testEnv.insertWaterLog("ana", "2026-06-10", 500)
    testEnv.insertWaterLog("ana", "2026-06-10", 300)
    testEnv.insertWaterLog("ana", "2026-06-12", 200)
    testEnv.insertWaterLog("bia", "2026-06-10", 900)

    const result = await testEnv.callWaterTool(testEnv.anaToken.token, {
      to: "2026-06-11",
    })
    const http = await app.request(
      "/api/collector/water?to=2026-06-11",
      { headers: bearer(testEnv.anaToken.token) },
      testEnv.env,
    )

    expect(result.isError).toBeUndefined()
    expect(result.structuredContent?.items).toEqual([
      { date: "2026-06-10", totalMl: 800 },
    ])
    expect(result.structuredContent).toEqual(
      await readBody(http, "GET /api/collector/water", 200),
    )
    expect(JSON.parse(result.content[0].text)).toEqual(result.structuredContent)
  })

  it("answers an invalid water date with an English tool error", async () => {
    const { anaToken, callWaterTool } = await setup()
    const result = await callWaterTool(anaToken.token, { from: "11/06/2026" })

    expect(result.isError).toBe(true)
    expect(result.content[0].text).toContain("Invalid date.")
  })

  it("returns the owner's goals in range and never another user's", async () => {
    const { anaToken, biaToken, callGoalsTool, sqlite } = await setup()
    const insertGoal = (
      id: string,
      userId: string,
      startDate: string,
      endDate: string | null,
    ) =>
      sqlite
        .prepare(
          `INSERT INTO goals (id, user_id, type, target_weight_kg, start_weight_kg, start_date, end_date, created_at, updated_at)
           VALUES (?, ?, 'lose', 70, 80, ?, ?, 't', 't')`,
        )
        .run(id, userId, startDate, endDate)

    insertGoal("ana-old", "ana", "2026-01-01", "2026-02-28")
    insertGoal("ana-now", "ana", "2026-03-01", null)
    insertGoal("bia-now", "bia", "2026-03-01", null)

    const all = await callGoalsTool(anaToken.token)
    const ranged = await callGoalsTool(anaToken.token, {
      from: "2026-01-01",
      to: "2026-02-28",
    })
    const bia = await callGoalsTool(biaToken.token)

    expect(all.isError).toBeUndefined()
    expect(all.structuredContent?.items.map((goal) => goal.id)).toEqual([
      "ana-old",
      "ana-now",
    ])
    expect(JSON.parse(all.content[0].text)).toEqual(all.structuredContent)
    expect(ranged.structuredContent?.items.map((goal) => goal.id)).toEqual([
      "ana-old",
    ])
    expect(bia.structuredContent?.items.map((goal) => goal.id)).toEqual([
      "bia-now",
    ])
  })

  it("answers an invalid goals range with an English tool error", async () => {
    const { anaToken, callGoalsTool } = await setup()
    const badDate = await callGoalsTool(anaToken.token, { from: "11/06/2026" })
    const reversed = await callGoalsTool(anaToken.token, {
      from: "2026-06-02",
      to: "2026-06-01",
    })

    expect(badDate.isError).toBe(true)
    expect(badDate.content[0].text).toContain("Invalid date.")
    expect(reversed.isError).toBe(true)
    expect(reversed.content[0].text).toContain("Invalid range.")
  })

  it("returns the owner's measurements in date order, equal to the HTTP collector", async () => {
    const { anaToken, callTool, collect } = await setup()
    const result = await callTool(anaToken.token)

    expect(result.isError).toBeUndefined()
    expect(result.structuredContent?.items.map((item) => item.date)).toEqual([
      "2026-06-10",
      "2026-06-11",
      "2026-06-12",
    ])
    expect(result.structuredContent).toEqual(await collect(anaToken.token))
    expect(JSON.parse(result.content[0].text)).toEqual(result.structuredContent)
  })

  it("returns every field even when the account has hidden some of them", async () => {
    const testEnv = await setup()

    testEnv.insertMeasurement("ana", {
      body_fat_percentage: 14.2,
      date: "2026-06-13",
      weight_kg: 72,
    })
    await hideBodyFat(testEnv)

    const result = await testEnv.callTool(testEnv.anaToken.token)

    expect(result.structuredContent?.items.at(-1)).toMatchObject({
      bodyFatPercentage: 14.2,
      date: "2026-06-13",
    })
  })

  it("returns the body-state fields, equal to the HTTP collector", async () => {
    const testEnv = await setup()

    testEnv.insertMeasurement("ana", {
      alcohol: 1,
      date: "2026-06-13",
      energy: 5,
      off_protocol: 1,
      weight_kg: 72,
    })

    const result = await testEnv.callTool(testEnv.anaToken.token)

    expect(result.isError).toBeUndefined()
    expect(result.structuredContent?.items.at(-1)).toMatchObject({
      alcohol: 1,
      energy: 5,
      offProtocol: true,
      sick: null,
    })
    expect(result.structuredContent).toEqual(
      await testEnv.collect(testEnv.anaToken.token),
    )
  })

  it("returns joint pain, equal to the HTTP collector and valid in the output schema", async () => {
    const testEnv = await setup()

    testEnv.insertMeasurement("ana", {
      date: "2026-06-13",
      id: "ana-13",
      weight_kg: 72,
    })
    testEnv.insertJointPain("ana-13", "kneeRight", 2)

    const result = await testEnv.callTool(testEnv.anaToken.token)

    expect(result.isError).toBeUndefined()
    expect(result.structuredContent?.items.at(-1)?.jointPain).toEqual({
      kneeRight: 2,
    })
    expect(result.structuredContent).toEqual(
      await testEnv.collect(testEnv.anaToken.token),
    )
  })

  it("filters by an inclusive date range", async () => {
    const { anaToken, callTool, collect } = await setup()
    const result = await callTool(anaToken.token, {
      from: "2026-06-11",
      to: "2026-06-12",
    })

    expect(result.structuredContent?.filters).toEqual({
      from: "2026-06-11",
      to: "2026-06-12",
    })
    expect(result.structuredContent?.count).toBe(2)
    expect(result.structuredContent).toEqual(
      await collect(anaToken.token, "?from=2026-06-11&to=2026-06-12"),
    )
  })

  it("answers an invalid date with an English tool error, not a protocol error", async () => {
    const { anaToken, callTool } = await setup()
    const result = await callTool(anaToken.token, { from: "11/06/2026" })

    expect(result.isError).toBe(true)
    expect(result.content[0].text).toContain("Invalid date.")
  })

  it("accepts a real collector response in its output schema", async () => {
    const { anaToken, collect } = await setup()

    expect(
      CollectorMeasurementsResponse.safeParse(await collect(anaToken.token))
        .success,
    ).toBe(true)
  })

  it("rejects a wrong, missing or non-bearer token with the standard 401 body", async () => {
    const { anaToken, rpc } = await setup()

    for (const headers of [
      bearer("bl_wrong"),
      {},
      { authorization: `Basic ${anaToken.token}` },
    ]) {
      const response = await rpc(headers, "tools/list")

      expect(response.headers.get("www-authenticate")).toBeNull()
      expect(await readBody(response, "ALL /mcp", 401)).toMatchObject({
        code: "API_TOKEN_INVALID",
        name: "UnauthorizedError",
      })
    }
  })

  it("rejects a revoked token", async () => {
    const { anaCookie, anaToken, env, rpc } = await setup()

    await app.request(
      `/api/tokens/${anaToken.item.id}`,
      {
        headers: { cookie: anaCookie, origin: TEST_ORIGIN },
        method: "DELETE",
      },
      env,
    )

    expect((await rpc(bearer(anaToken.token), "tools/list")).status).toBe(401)
  })

  it("does not accept the session cookie alone", async () => {
    const { anaCookie, rpc } = await setup()

    expect((await rpc({ cookie: anaCookie }, "tools/list")).status).toBe(401)
  })

  it("records the last use, which the token list then shows", async () => {
    const { anaCookie, anaToken, env, rpc } = await setup()
    const before = Date.now()

    await rpc(bearer(anaToken.token), "tools/list")

    const list = await readBody(
      await app.request("/api/tokens", { headers: { cookie: anaCookie } }, env),
      "GET /api/tokens",
      200,
    )
    const lastUsedAt = list.items[0].lastUsedAt

    expect(lastUsedAt).not.toBeNull()
    expect(Date.parse(lastUsedAt!)).toBeGreaterThanOrEqual(before)
  })
})

describe("GET /mcp", () => {
  it("is answered by the SDK as an unsupported method with a valid token, and 401 without one", async () => {
    const { anaToken, env } = await setup()
    const withToken = await app.request(
      "/mcp",
      { headers: bearer(anaToken.token) },
      env,
    )
    const withoutToken = await app.request("/mcp", {}, env)

    expect(withToken.status).toBe(405)
    expect(withoutToken.status).toBe(401)
  })
})

describe("import format resource and prompt", () => {
  it("lists and reads the import format as Markdown, the same as /import-format.md", async () => {
    const { anaToken, env, rpc } = await setup()
    const list = await readRpc<{
      result: { resources: { mimeType: string; uri: string }[] }
    }>(await rpc(bearer(anaToken.token), "resources/list"))
    const read = await readRpc<{
      result: { contents: { mimeType: string; text: string; uri: string }[] }
    }>(
      await rpc(bearer(anaToken.token), "resources/read", {
        uri: "weekilo://import-format",
      }),
    )
    const page = await app.request("/import-format.md", {}, env)

    expect(list.result.resources).toEqual([
      expect.objectContaining({
        mimeType: "text/markdown",
        uri: "weekilo://import-format",
      }),
    ])
    expect(read.result.contents[0]).toMatchObject({
      mimeType: "text/markdown",
      uri: "weekilo://import-format",
    })
    expect(read.result.contents[0].text).toBe(renderImportFormat())
    expect(read.result.contents[0].text).toBe(await page.text())
  })

  it("lists convert_spreadsheet and returns the shared text with the format embedded", async () => {
    const { anaToken, rpc } = await setup()
    const list = await readRpc<{
      result: { prompts: { name: string; title: string }[] }
    }>(await rpc(bearer(anaToken.token), "prompts/list"))
    const get = await readRpc<{
      result: {
        messages: {
          content: { resource?: { text: string; uri: string }; text?: string }
          role: string
        }[]
      }
    }>(
      await rpc(bearer(anaToken.token), "prompts/get", {
        name: "convert_spreadsheet",
      }),
    )
    const [instructions, format] = get.result.messages

    expect(list.result.prompts).toEqual([
      expect.objectContaining({
        name: "convert_spreadsheet",
        title: "Convert spreadsheet",
      }),
    ])
    expect(instructions.role).toBe("user")
    expect(instructions.content.text).toBe(
      buildImportAgentPrompt("in the import format included below"),
    )
    expect(format.content.resource).toMatchObject({
      text: renderImportFormat(),
      uri: "weekilo://import-format",
    })
  })

  it("requires a token for resources and prompts", async () => {
    const { rpc } = await setup()

    expect((await rpc({}, "resources/list")).status).toBe(401)
    expect((await rpc({}, "prompts/list")).status).toBe(401)
  })
})
