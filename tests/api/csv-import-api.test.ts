import { describe, expect, it } from "vitest"

import { app } from "../../apps/api/src/app"
import { MeasurementRepository } from "../../apps/api/src/db/repositories/measurements"
import { CSV_COLUMN_LIST } from "../../apps/api/src/features/csv/csv-columns"
import { renderImportFormat } from "../../apps/api/src/features/import-format/render-import-format"
import { MEASUREMENT_LIMITS } from "../../domain/measurement"
import { readBody } from "./contracts"
import {
  createSignedInEnv,
  createTestEnv,
  type MeasurementSeed,
  SIGNED_IN_COOKIE,
  SIGNED_IN_USER_ID,
  TEST_ORIGIN,
} from "./test-env"

const SPREADSHEET = Buffer.from(
  [
    "Data;Peso;IMC;Gordura;Músculo;Metabolismo basal;Cintura;Sono;Disposição",
    "28/6/2026;72,5;25,7;14,2;43,1;1.696;81,5;7,5;4",
    ";71,0;;;;;;;",
    "27/06/2026;;24,9;;;;;;",
    "26/06/2026;72,1;25,5;14,6;;1.650;;6-7;3",
    "25/06/2026;72;;;;;;;",
  ].join("\n"),
  "latin1",
)

function setup(
  seed: Array<{
    date: string
    notes?: string
    weight: number
    waist?: number
    extra?: Partial<MeasurementSeed>
  }> = [],
) {
  const testEnv = createSignedInEnv(
    seed.map((row) => ({
      created_at: "2026-01-01T00:00:00.000Z",
      date: row.date,
      id: `id-${row.date}`,
      notes: row.notes,
      waist_cm: row.waist,
      weight_kg: row.weight,
      ...row.extra,
    })),
  )
  // The owner column is the same on every row here, so assertions leave it out.
  const rows = () =>
    testEnv
      .measurementRows(SIGNED_IN_USER_ID)
      .map((row) =>
        Object.fromEntries(
          Object.entries(row).filter(([column]) => column !== "user_id"),
        ),
      )

  return { env: testEnv.env, rows }
}

async function post(
  env: ReturnType<typeof setup>["env"],
  path: string,
  content: Buffer | string,
  extra: Record<string, string> = {},
) {
  const form = new FormData()

  form.append(
    "file",
    new File(
      [typeof content === "string" ? content : new Uint8Array(content)],
      "m.csv",
      { type: "text/csv" },
    ),
  )

  for (const [key, value] of Object.entries(extra)) {
    form.append(key, value)
  }

  const cookie = SIGNED_IN_COOKIE

  return app.request(
    path,
    { body: form, headers: { cookie, origin: TEST_ORIGIN }, method: "POST" },
    env,
  )
}

describe("POST /api/import/csv/preview", () => {
  it("reports the plan without writing anything", async () => {
    const { env, rows } = setup([{ date: "2026-06-28", weight: 80 }])
    const response = await post(env, "/api/import/csv/preview", SPREADSHEET)

    expect(
      await readBody(response, "POST /api/import/csv/preview", 200),
    ).toEqual({
      counts: { created: 1, invalid: 2, noMeasurement: 1, updated: 1 },
      ignoredColumns: ["IMC"],
      invalidRows: [
        { column: "Data", message: "Data obrigatória.", row: 3, value: "" },
        {
          column: "Sono",
          message: expect.stringContaining("Número inválido"),
          row: 5,
          value: "6-7",
        },
      ],
      period: { from: "2026-06-25", to: "2026-06-28" },
      updatedDates: ["2026-06-28"],
    })
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toMatchObject({ weight_kg: 80 })
  })

  it("previews a spreadsheet with Spanish headers like its English equivalent", async () => {
    const spanish = [
      "Fecha,Peso,Grasa corporal,Músculo,Metabolismo basal,Cintura,Sueño,Ánimo,Notas",
      "2026-06-28,72.5,14.2,43.1,1696,81.5,7.5,4,Bien",
    ].join("\n")
    const english = [
      "date,weight_kg,body_fat_percentage,muscle_percentage,resting_metabolism_kcal,waist_cm,sleep_hours,disposition,notes",
      "2026-06-28,72.5,14.2,43.1,1696,81.5,7.5,4,Bien",
    ].join("\n")
    const preview = async (content: string) =>
      readBody(
        await post(setup().env, "/api/import/csv/preview", content),
        "POST /api/import/csv/preview",
        200,
      )

    const result = await preview(spanish)

    expect(result).toEqual(await preview(english))
    expect(result).toMatchObject({
      counts: { created: 1, invalid: 0 },
      ignoredColumns: [],
    })
  })

  it("imports a spreadsheet with Spanish headers", async () => {
    const { env, rows } = setup()
    const response = await post(
      env,
      "/api/import/csv",
      "Fecha,Peso,Grasa corporal,Sueño,Notas\n2026-06-28,72.5,14.2,7.5,Bien",
    )

    await readBody(response, "POST /api/import/csv", 200)
    expect(rows()[0]).toMatchObject({
      body_fat_percentage: 14.2,
      date: "2026-06-28",
      notes: "Bien",
      sleep_hours: 7.5,
      weight_kg: 72.5,
    })
  })

  it("previews empty cells as updates that keep stored values, and an empty weight as invalid only on a new date", async () => {
    const { env } = setup([{ date: "2026-06-10", waist: 80, weight: 70 }])
    const response = await post(
      env,
      "/api/import/csv/preview",
      "date,weight_kg,waist_cm\n2026-06-10,,85\n2026-06-11,,85",
    )

    expect(
      await readBody(response, "POST /api/import/csv/preview", 200),
    ).toMatchObject({
      counts: { created: 0, invalid: 1, noMeasurement: 0, updated: 1 },
      invalidRows: [
        {
          column: "weight_kg",
          message: "Peso obrigatório.",
          row: 3,
          value: "",
        },
      ],
      updatedDates: ["2026-06-10"],
    })
  })

  it("answers file-level problems with a 400 and a code", async () => {
    const { env } = setup()
    const response = await post(
      env,
      "/api/import/csv/preview",
      "Data,Gordura\n1/1/2026,10",
    )

    expect(
      await readBody(response, "POST /api/import/csv/preview", 400),
    ).toMatchObject({
      code: "CSV_MISSING_COLUMN",
      name: "ValidationError",
      params: { alternative: "weight_kg", column: "Peso" },
    })
  })

  it("requires a session", async () => {
    const response = await app.request(
      "/api/import/csv/preview",
      { method: "POST" },
      setup().env,
    )

    expect(response.status).toBe(401)
  })
})

describe("POST /api/import/csv", () => {
  it("rejects a file with invalid rows unless skipInvalid is true, writing nothing", async () => {
    const { env, rows } = setup()
    const response = await post(env, "/api/import/csv", SPREADSHEET)

    expect(await readBody(response, "POST /api/import/csv", 400)).toMatchObject(
      {
        code: "CSV_INVALID_ROWS",
        params: { count: 2 },
      },
    )
    expect(rows()).toEqual([])
  })

  it("writes exactly the valid rows with skipInvalid=true", async () => {
    const { env, rows } = setup()
    const response = await post(env, "/api/import/csv", SPREADSHEET, {
      skipInvalid: "true",
    })

    expect(await readBody(response, "POST /api/import/csv", 200)).toEqual({
      created: 2,
      skippedInvalid: 2,
      updated: 0,
    })
    expect(rows().map((row) => row.date)).toEqual(["2026-06-25", "2026-06-28"])
    expect(rows()[1]).toMatchObject({
      body_fat_percentage: 14.2,
      disposition: 4,
      resting_metabolism_kcal: 1696,
      waist_cm: 81.5,
      weight_kg: 72.5,
    })
  })

  it("imports the body-state fields and reads a flag from every accepted spelling", async () => {
    const { env, rows } = setup()
    const response = await post(
      env,
      "/api/import/csv",
      [
        "Data,Peso,Energia,Álcool,Fora do padrão,Doente",
        "2026-06-10,72,3,2,1,sim",
        "2026-06-11,72,5,3,TRUE, X ",
        "2026-06-12,72,,,,",
      ].join("\n"),
    )

    expect(await readBody(response, "POST /api/import/csv", 200)).toEqual({
      created: 3,
      skippedInvalid: 0,
      updated: 0,
    })
    expect(rows()[0]).toMatchObject({
      alcohol: 2,
      energy: 3,
      off_protocol: 1,
      sick: 1,
    })
    expect(rows()[1]).toMatchObject({
      alcohol: 3,
      energy: 5,
      off_protocol: 1,
      sick: 1,
    })
    expect(rows()[2]).toMatchObject({
      alcohol: null,
      energy: null,
      off_protocol: null,
      sick: null,
    })
  })

  it("keeps stored body-state values and flags when their cells are empty", async () => {
    const { env, rows } = setup([
      {
        date: "2026-06-10",
        extra: {
          alcohol: 1,
          energy: 4,
          off_protocol: 1,
          sick: 1,
        },
        weight: 70,
      },
    ])

    await post(
      env,
      "/api/import/csv",
      "date,weight_kg,energy,off_protocol,sick,alcool\n2026-06-10,,2,,,",
    )

    expect(rows()[0]).toMatchObject({
      alcohol: 1,
      energy: 2,
      off_protocol: 1,
      sick: 1,
    })
  })

  it("imports joint pain per joint and keeps the stored level of an empty cell", async () => {
    const testEnv = createSignedInEnv([
      { date: "2026-06-10", id: "m1", weight_kg: 70 },
      { date: "2026-06-11", id: "m2", weight_kg: 71 },
    ])

    testEnv.insertJointPain("m1", "kneeRight", 4)
    testEnv.insertJointPain("m1", "neck", 2)

    const response = await post(
      testEnv.env,
      "/api/import/csv",
      [
        "date,weight_kg,joint_pain_knee_right,joint_pain_neck,joint_pain_hip_left",
        "2026-06-10,,1,,",
        "2026-06-11,,,,3",
        "2026-06-12,72,5,,",
      ].join("\n"),
    )

    expect(await readBody(response, "POST /api/import/csv", 200)).toEqual({
      created: 1,
      skippedInvalid: 0,
      updated: 2,
    })

    const newId = (
      testEnv.measurementRows(SIGNED_IN_USER_ID) as Array<{
        date: string
        id: string
      }>
    ).find((row) => row.date === "2026-06-12")?.id

    expect(
      testEnv
        .jointPainRows(SIGNED_IN_USER_ID)
        .map((row) => [row.measurement_id, row.joint, row.level]),
    ).toEqual(
      expect.arrayContaining([
        ["m1", "kneeRight", 1],
        ["m1", "neck", 2],
        ["m2", "hipLeft", 3],
        [newId, "kneeRight", 5],
      ]),
    )
    expect(testEnv.jointPainRows(SIGNED_IN_USER_ID)).toHaveLength(4)
  })

  it("round-trips joint pain through the export and the import", async () => {
    const source = createSignedInEnv([
      { date: "2026-06-10", id: "m1", weight_kg: 70 },
    ])

    source.insertJointPain("m1", "kneeRight", 4)
    source.insertJointPain("m1", "lowerBack", 2)

    const exported = await app.request(
      "/api/export/csv",
      { headers: { cookie: SIGNED_IN_COOKIE } },
      source.env,
    )
    const target = createSignedInEnv()
    const response = await post(
      target.env,
      "/api/import/csv",
      await exported.text(),
    )

    expect(response.status).toBe(200)
    expect(
      target
        .jointPainRows(SIGNED_IN_USER_ID)
        .map((row) => [row.joint, row.level]),
    ).toEqual([
      ["kneeRight", 4],
      ["lowerBack", 2],
    ])
  })

  it("rejects an unrecognized flag value in the preview, naming the accepted ones", async () => {
    const { env } = setup()
    const response = await post(
      env,
      "/api/import/csv/preview",
      "date,weight_kg,sick,energy\n2026-06-10,72,nao,6",
    )
    const body = await readBody(response, "POST /api/import/csv/preview", 200)

    expect(body.invalidRows.map((error) => error.column)).toEqual([
      "sick",
      "energy",
    ])
    expect(body.invalidRows[0]?.message).toContain("1, true, sim ou x")
  })

  it("imports a clean file without skipInvalid", async () => {
    const { env, rows } = setup()
    const response = await post(
      env,
      "/api/import/csv",
      "date,weight_kg\n2026-06-10,72.9",
    )

    expect(await readBody(response, "POST /api/import/csv", 200)).toEqual({
      created: 1,
      skippedInvalid: 0,
      updated: 0,
    })
    expect(rows()).toHaveLength(1)
  })

  it("keeps stored fields without a value and the creation time on update", async () => {
    const { env, rows } = setup([
      { date: "2026-06-10", notes: "keep me", waist: 80, weight: 70 },
    ])
    const response = await post(
      env,
      "/api/import/csv",
      "Data,Peso,Cintura,Notas\n10/06/2026,72,,",
    )

    expect(await readBody(response, "POST /api/import/csv", 200)).toEqual({
      created: 0,
      skippedInvalid: 0,
      updated: 1,
    })
    expect(rows()[0]).toMatchObject({
      created_at: "2026-01-01T00:00:00.000Z",
      id: "id-2026-06-10",
      notes: "keep me",
      waist_cm: 80,
      weight_kg: 72,
    })
    expect(rows()[0]?.updated_at).not.toBe("2026-01-01T00:00:00.000Z")
  })

  it("keeps the stored weight when its cell is empty on an existing date", async () => {
    const { env, rows } = setup([
      { date: "2026-06-10", notes: "keep me", waist: 80, weight: 70 },
    ])
    const response = await post(
      env,
      "/api/import/csv",
      "date,weight_kg,waist_cm\n2026-06-10,,85",
    )

    expect(await readBody(response, "POST /api/import/csv", 200)).toEqual({
      created: 0,
      skippedInvalid: 0,
      updated: 1,
    })
    expect(rows()[0]).toMatchObject({
      notes: "keep me",
      waist_cm: 85,
      weight_kg: 70,
    })
  })

  it("writes the file's timestamps and fields on a weightless row, keeping the weight", async () => {
    const { env, rows } = setup([{ date: "2026-06-10", weight: 70 }])

    await post(
      env,
      "/api/import/csv",
      "date,weight_kg,waist_cm,created_at,updated_at\n2026-06-10,,85,2026-02-01T00:00:00.000Z,2026-03-01T00:00:00.000Z",
    )

    expect(rows()[0]).toMatchObject({
      created_at: "2026-02-01T00:00:00.000Z",
      updated_at: "2026-03-01T00:00:00.000Z",
      waist_cm: 85,
      weight_kg: 70,
    })
  })

  it("replaces created_at and updated_at when the file carries them", async () => {
    const { env, rows } = setup([{ date: "2026-06-10", weight: 70 }])

    await post(
      env,
      "/api/import/csv",
      "date,weight_kg,created_at,updated_at\n2026-06-10,72,2026-02-01T00:00:00.000Z,2026-03-01T00:00:00.000Z",
    )

    expect(rows()[0]).toMatchObject({
      created_at: "2026-02-01T00:00:00.000Z",
      updated_at: "2026-03-01T00:00:00.000Z",
    })
  })

  it("rejects a file with nothing valid to write", async () => {
    const { env } = setup()
    const response = await post(
      env,
      "/api/import/csv",
      "date,weight_kg\n2026-06-10,",
      {
        skipInvalid: "true",
      },
    )

    expect(await readBody(response, "POST /api/import/csv", 400)).toMatchObject(
      { code: "CSV_NO_VALID_ROWS" },
    )
  })

  it("rejects a request without a file", async () => {
    const { env } = setup()
    const response = await app.request(
      "/api/import/csv",
      {
        body: new FormData(),
        headers: { cookie: SIGNED_IN_COOKIE, origin: TEST_ORIGIN },
        method: "POST",
      },
      env,
    )

    expect(await readBody(response, "POST /api/import/csv", 400)).toMatchObject(
      { code: "CSV_FILE_REQUIRED" },
    )
  })
})

describe("MeasurementRepository.upsertImportedBatch", () => {
  it("writes all rows or none when one statement fails", async () => {
    const { createUser, env, sqlite } = createTestEnv()
    const repository = new MeasurementRepository(env.DB, createUser("u1"))
    const row = { date: "2026-06-10", fields: {}, updatedAt: "t", weightKg: 72 }

    // A NOT NULL violation on the second row must roll back the first.
    await expect(
      repository.upsertImportedBatch([
        row,
        { ...row, date: "2026-06-11", weightKg: null as unknown as number },
      ]),
    ).rejects.toThrow()
    expect(
      sqlite.prepare("SELECT COUNT(*) AS n FROM measurements").get(),
    ).toEqual({ n: 0 })
  })
})

describe("GET /import-format.md", () => {
  async function getPage() {
    const response = await app.request(
      "/import-format.md",
      {},
      createTestEnv().env,
    )

    return { response, text: await response.text() }
  }

  it("is public Markdown listing every alias and limit", async () => {
    const { response, text } = await getPage()

    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    )
    expect(response.headers.get("cache-control")).toBeNull()

    for (const { aliases } of CSV_COLUMN_LIST) {
      for (const alias of aliases) {
        expect(text).toContain(`\`${alias}\``)
      }
    }

    for (const { max, min } of Object.values(MEASUREMENT_LIMITS)) {
      expect(text).toContain(`${min} to ${max}`)
    }
  })

  it("explains the flags and that a CSV can't clear them", async () => {
    const { text } = await getPage()

    expect(text).toContain("never clear it")
    expect(text).toContain("`1`, `true`, `sim` or `x`")
    expect(text).toContain("3 a lot (5 or more)")
  })

  it("tells the agent to drop what doesn't fit and never to ask", async () => {
    const { text } = await getPage()

    expect(text).toContain("don't ask questions")
    expect(text).toContain("current year")
    expect(text).toContain("the list of what was left out")
  })

  it("is English prose outside the accepted aliases", async () => {
    const { text } = await getPage()
    const prose = text.replace(/`[^`]*`/g, "")

    expect(prose).not.toMatch(/[ãçáéíóúâêôõà]/i)
  })

  it("has an example CSV that passes the import preview", async () => {
    const { text } = await getPage()
    const example = /```csv\n([\s\S]*?)\n```/.exec(text)?.[1]

    expect(example).toBeDefined()

    const { env } = setup([])
    const response = await post(
      env,
      "/api/import/csv/preview",
      example as string,
    )
    const body = await readBody(response, "POST /api/import/csv/preview", 200)

    expect(body.counts).toMatchObject({ created: 3, invalid: 0 })
  })
})

describe("import format page", () => {
  it("lists the Spanish headers as accepted aliases", () => {
    const page = renderImportFormat()

    for (const header of ["Fecha", "Grasa corporal", "Sueño", "Ánimo"]) {
      expect(page).toContain(`\`${header}\``)
    }
  })
})
