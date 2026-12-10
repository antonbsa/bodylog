import { describe, expect, it } from "vitest"

import { app } from "../../apps/api/src/app"
import { readBody } from "./contracts"
import { createSignedInEnv, SIGNED_IN_COOKIE } from "./test-env"

type MeasurementRow = {
  id: string
  date: string
  weight_kg: number
  body_fat_percentage: number | null
  muscle_percentage: number | null
  resting_metabolism_kcal: number | null
  waist_cm: number | null
  sleep_hours: number | null
  disposition: number | null
  energy: number | null
  alcohol: number | null
  off_protocol: number | null
  sick: number | null
  notes: string | null
  created_at: string
  updated_at: string
}

describe("measurement api", () => {
  it("returns null for a missing measurement date", async () => {
    const env = createEnv()
    const response = await app.request(
      "/api/measurements/by-date/2026-06-10",
      {
        headers: {
          cookie: await createSessionCookieHeader(),
        },
      },
      env,
    )

    expect(
      await readBody(response, "GET /api/measurements/by-date/:date", 404),
    ).toEqual({
      action: "Atualize o histórico e tente novamente.",
      message: "Medida não encontrada.",
      name: "NotFoundError",
      statusCode: 404,
    })
  })

  it("creates a measurement for a date", async () => {
    const env = createEnv()
    const response = await app.request(
      "/api/measurements/by-date/2026-06-10",
      {
        body: JSON.stringify({
          bodyFatPercentage: 14.46,
          musclePercentage: 43.72,
          restingMetabolismKcal: 1700,
          weightKg: 72.9,
        }),
        headers: {
          "content-type": "application/json",
          cookie: await createSessionCookieHeader(),
        },
        method: "PUT",
      },
      env,
    )

    expect(
      await readBody(response, "PUT /api/measurements/by-date/:date", 200),
    ).toEqual({
      item: expect.objectContaining({
        id: expect.any(String),
        date: "2026-06-10",
        weightKg: 72.9,
        bodyFatPercentage: 14.46,
        musclePercentage: 43.72,
        restingMetabolismKcal: 1700,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      }),
    })
  })

  it("loads and updates an existing measurement for a date", async () => {
    const env = createEnv([
      createMeasurementRow({
        date: "2026-06-10",
        id: "existing-measurement",
        weightKg: 72.9,
      }),
    ])

    const loadResponse = await app.request(
      "/api/measurements/by-date/2026-06-10",
      {
        headers: {
          cookie: await createSessionCookieHeader(),
        },
      },
      env,
    )

    expect(
      await readBody(loadResponse, "GET /api/measurements/by-date/:date", 200),
    ).toEqual({
      item: {
        id: "existing-measurement",
        date: "2026-06-10",
        weightKg: 72.9,
        bodyFatPercentage: null,
        musclePercentage: null,
        restingMetabolismKcal: null,
        waistCm: null,
        sleepHours: null,
        disposition: null,
        energy: null,
        alcohol: null,
        offProtocol: null,
        sick: null,
        jointPain: {},
        notes: null,
        createdAt: "2026-06-09T12:00:00.000Z",
        updatedAt: "2026-06-09T12:00:00.000Z",
      },
      heightCm: 168,
    })

    const updateResponse = await app.request(
      "/api/measurements/by-date/2026-06-10",
      {
        body: JSON.stringify({
          bodyFatPercentage: null,
          musclePercentage: 43.72,
          restingMetabolismKcal: null,
          weightKg: 73.1,
        }),
        headers: {
          "content-type": "application/json",
          cookie: await createSessionCookieHeader(),
        },
        method: "PUT",
      },
      env,
    )

    expect(
      await readBody(
        updateResponse,
        "PUT /api/measurements/by-date/:date",
        200,
      ),
    ).toEqual({
      item: expect.objectContaining({
        id: "existing-measurement",
        date: "2026-06-10",
        weightKg: 73.1,
        bodyFatPercentage: null,
        musclePercentage: 43.72,
        restingMetabolismKcal: null,
        createdAt: "2026-06-09T12:00:00.000Z",
        updatedAt: expect.any(String),
      }),
    })
  })

  it("rejects an impossible calendar date in the path with 400", async () => {
    const response = await app.request(
      "/api/measurements/by-date/2026-02-30",
      { headers: { cookie: await createSessionCookieHeader() } },
      createEnv(),
    )

    expect(response.status).toBe(400)
  })

  it("rejects invalid measurement input", async () => {
    const env = createEnv()
    const response = await app.request(
      "/api/measurements/by-date/2026-06-10",
      {
        body: JSON.stringify({
          bodyFatPercentage: "14,46",
          weightKg: null,
        }),
        headers: {
          "content-type": "application/json",
          cookie: await createSessionCookieHeader(),
        },
        method: "PUT",
      },
      env,
    )

    expect(
      await readBody(response, "PUT /api/measurements/by-date/:date", 400),
    ).toEqual({
      action: "Revise os campos da medida e tente novamente.",
      message: "Dados da medida inválidos.",
      name: "ValidationError",
      statusCode: 400,
    })
  })

  it("lists measurements by date descending with derived values and pagination", async () => {
    const env = createEnv([
      createMeasurementRow({
        bodyFatPercentage: 14.46,
        date: "2026-06-10",
        id: "newest",
        musclePercentage: 43.72,
        restingMetabolismKcal: 1700,
        weightKg: 72.9,
      }),
      createMeasurementRow({
        bodyFatPercentage: null,
        date: "2026-06-09",
        id: "middle",
        musclePercentage: null,
        restingMetabolismKcal: null,
        weightKg: 72.1,
      }),
      createMeasurementRow({
        date: "2026-06-08",
        id: "oldest",
        weightKg: 71.8,
      }),
    ])
    const response = await app.request(
      "/api/measurements?limit=2&offset=0",
      {
        headers: {
          cookie: await createSessionCookieHeader(),
        },
      },
      env,
    )

    expect(await readBody(response, "GET /api/measurements", 200)).toEqual({
      items: [
        {
          id: "newest",
          date: "2026-06-10",
          weightKg: 72.9,
          bodyFatPercentage: 14.46,
          musclePercentage: 43.72,
          restingMetabolismKcal: 1700,
          waistCm: null,
          sleepHours: null,
          disposition: null,
          energy: null,
          alcohol: null,
          offProtocol: null,
          sick: null,
          jointPain: {},
          notes: null,
          createdAt: "2026-06-09T12:00:00.000Z",
          updatedAt: "2026-06-09T12:00:00.000Z",
          derived: {
            bmi: 25.83,
            bodyFatKg: 10.54,
            muscleKg: 31.87,
          },
        },
        {
          id: "middle",
          date: "2026-06-09",
          weightKg: 72.1,
          bodyFatPercentage: null,
          musclePercentage: null,
          restingMetabolismKcal: null,
          waistCm: null,
          sleepHours: null,
          disposition: null,
          energy: null,
          alcohol: null,
          offProtocol: null,
          sick: null,
          jointPain: {},
          notes: null,
          createdAt: "2026-06-09T12:00:00.000Z",
          updatedAt: "2026-06-09T12:00:00.000Z",
          derived: {
            bmi: 25.55,
            bodyFatKg: null,
            muscleKg: null,
          },
        },
      ],
    })
  })

  it("rejects invalid measurement list query params", async () => {
    const env = createEnv()
    const response = await app.request(
      "/api/measurements?limit=0",
      {
        headers: {
          cookie: await createSessionCookieHeader(),
        },
      },
      env,
    )

    expect(await readBody(response, "GET /api/measurements", 400)).toEqual({
      action: "Revise os filtros de listagem e tente novamente.",
      message: "Parâmetros de listagem inválidos.",
      name: "ValidationError",
      statusCode: 400,
    })
  })

  it.each(["limit=100", "limit=007", "offset=10000", "offset=0", "foo=bar"])(
    "accepts the list query %s",
    async (query) => {
      const response = await app.request(
        `/api/measurements?${query}`,
        { headers: { cookie: await createSessionCookieHeader() } },
        createEnv(),
      )

      expect(await readBody(response, "GET /api/measurements", 200)).toEqual({
        items: [],
      })
    },
  )

  it.each([
    "limit=101",
    "limit=abc",
    "limit=1.5",
    "limit=-1",
    "limit=+5",
    "limit=",
    "offset=10001",
    "offset=-1",
    "offset=abc",
    "from=2026-02-30",
    "from=10/06/2026",
    "from=",
    "to=2026-13-01",
    "to=",
  ])("rejects the list query %s", async (query) => {
    const response = await app.request(
      `/api/measurements?${query}`,
      { headers: { cookie: await createSessionCookieHeader() } },
      createEnv(),
    )

    expect(await readBody(response, "GET /api/measurements", 400)).toEqual({
      action: "Revise os filtros de listagem e tente novamente.",
      message: "Parâmetros de listagem inválidos.",
      name: "ValidationError",
      statusCode: 400,
    })
  })

  it("lists nothing, without an error, when from is after to", async () => {
    const env = createEnv([
      createMeasurementRow({ date: "2026-06-10", id: "m1", weightKg: 72.9 }),
    ])
    const response = await app.request(
      "/api/measurements?from=2026-06-12&to=2026-06-01",
      { headers: { cookie: await createSessionCookieHeader() } },
      env,
    )

    expect(await readBody(response, "GET /api/measurements", 200)).toEqual({
      items: [],
    })
  })

  it.each([
    ["null", "null"],
    ["an array", "[]"],
    ["a string", '"x"'],
    ["a number", "42"],
    ["malformed JSON", "{"],
    ["an empty body", ""],
  ])("rejects a PUT body that is %s", async (_name, raw) => {
    const env = createEnv()
    const response = await putRawMeasurement(env, "2026-06-10", raw)

    expect(
      await readBody(response, "PUT /api/measurements/by-date/:date", 400),
    ).toEqual({
      action: "Revise os campos da medida e tente novamente.",
      message: "Dados da medida inválidos.",
      name: "ValidationError",
      statusCode: 400,
    })
  })

  it("ignores unknown keys in a PUT body and stores nothing of them", async () => {
    const response = await putMeasurement(createEnv(), {
      foo: 1,
      weightKg: 72.9,
    })
    const { item } = await readBody(
      response,
      "PUT /api/measurements/by-date/:date",
      200,
    )

    expect(item).not.toHaveProperty("foo")
    expect(item.weightKg).toBe(72.9)
  })

  it("reports an invalid path date before looking at the body", async () => {
    const response = await putRawMeasurement(createEnv(), "2026-02-30", "{")

    expect(
      await readBody(response, "PUT /api/measurements/by-date/:date", 400),
    ).toMatchObject({ message: "Data inválida." })
  })

  it("exports measurements as CSV with documented headers and row values", async () => {
    const testEnv = createSignedInEnv([
      createMeasurementRow({
        bodyFatPercentage: 14.46,
        date: "2026-06-10",
        id: "newest",
        musclePercentage: 43.72,
        restingMetabolismKcal: 1700,
        waistCm: 81.5,
        sleepHours: 7.5,
        disposition: 4,
        energy: 3,
        alcohol: 2,
        offProtocol: 1,
        notes: 'Slept well, "no" coffee',
        weightKg: 72.9,
      }),
      createMeasurementRow({
        bodyFatPercentage: null,
        date: "2026-06-09",
        id: "oldest",
        musclePercentage: null,
        restingMetabolismKcal: null,
        weightKg: 72.1,
      }),
    ])

    testEnv.insertJointPain("newest", "kneeRight", 3)
    testEnv.insertJointPain("newest", "neck", 1)

    const response = await app.request(
      "/api/export/csv",
      {
        headers: {
          cookie: await createSessionCookieHeader(),
        },
      },
      testEnv.env,
    )

    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8")
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="bodylog-measurements.csv"',
    )
    expect(await response.text()).toBe(
      [
        "date,weight_kg,body_fat_percentage,muscle_percentage,resting_metabolism_kcal,waist_cm,sleep_hours,disposition,energy,alcohol,off_protocol,sick,joint_pain_neck,joint_pain_shoulder_left,joint_pain_shoulder_right,joint_pain_elbow_left,joint_pain_elbow_right,joint_pain_wrist_left,joint_pain_wrist_right,joint_pain_lower_back,joint_pain_hip_left,joint_pain_hip_right,joint_pain_knee_left,joint_pain_knee_right,joint_pain_ankle_left,joint_pain_ankle_right,notes,created_at,updated_at",
        '2026-06-10,72.9,14.46,43.72,1700,81.5,7.5,4,3,2,1,,1,,,,,,,,,,,3,,,"Slept well, ""no"" coffee",2026-06-09T12:00:00.000Z,2026-06-09T12:00:00.000Z',
        "2026-06-09,72.1,,,,,,,,,,,,,,,,,,,,,,,,,,2026-06-09T12:00:00.000Z,2026-06-09T12:00:00.000Z",
      ].join("\n"),
    )
  })

  it("exports every field even when the account has hidden some of them", async () => {
    const testEnv = createSignedInEnv([
      createMeasurementRow({
        bodyFatPercentage: 14.5,
        date: "2026-06-10",
        id: "m1",
        notes: "kept",
        weightKg: 72.9,
      }),
    ])

    testEnv.sqlite.prepare("UPDATE users SET measurement_fields = '[]'").run()

    const response = await app.request(
      "/api/export/csv",
      { headers: { cookie: SIGNED_IN_COOKIE } },
      testEnv.env,
    )

    expect((await response.text()).split("\n")[1]).toMatch(
      /^2026-06-10,72\.9,14\.5,,,,,,,,,,,,,,,,,,,,,,,,kept,/,
    )
  })

  it("saves and returns waist, sleep, disposition and trimmed notes", async () => {
    const env = createEnv()
    const putResponse = await putMeasurement(env, {
      disposition: 4,
      notes: "  Slept well  ",
      sleepHours: 7.5,
      waistCm: 81.5,
      weightKg: 72.9,
    })

    expect(
      await readBody(putResponse, "PUT /api/measurements/by-date/:date", 200),
    ).toMatchObject({
      item: {
        disposition: 4,
        notes: "Slept well",
        sleepHours: 7.5,
        waistCm: 81.5,
      },
    })

    const loadResponse = await app.request(
      "/api/measurements/by-date/2026-06-10",
      { headers: { cookie: await createSessionCookieHeader() } },
      env,
    )

    expect(
      await readBody(loadResponse, "GET /api/measurements/by-date/:date", 200),
    ).toMatchObject({
      item: {
        disposition: 4,
        notes: "Slept well",
        sleepHours: 7.5,
        waistCm: 81.5,
      },
    })
  })

  it("stores blank notes as null and keeps the new fields optional", async () => {
    const response = await putMeasurement(createEnv(), {
      notes: "   ",
      weightKg: 72.9,
    })

    expect(
      await readBody(response, "PUT /api/measurements/by-date/:date", 200),
    ).toMatchObject({
      item: {
        disposition: null,
        energy: null,
        alcohol: null,
        offProtocol: null,
        sick: null,
        notes: null,
        sleepHours: null,
        waistCm: null,
      },
    })
  })

  it.each([
    ["weightKg", 20, 300, 19.9, 300.1],
    ["bodyFatPercentage", 1, 80, 0.9, 80.1],
    ["musclePercentage", 1, 80, 0.9, 80.1],
    ["restingMetabolismKcal", 500, 5000, 499, 5001],
    ["waistCm", 30, 250, 29.9, 250.1],
    ["sleepHours", 0, 24, -0.5, 24.5],
    ["disposition", 1, 5, 0, 6],
    ["energy", 1, 5, 0, 6],
    ["alcohol", 0, 3, -1, 4],
  ])(
    "accepts %s at its limits and rejects values outside them",
    async (field, min, max, belowMin, aboveMax) => {
      for (const value of [min, max]) {
        const response = await putMeasurement(createEnv(), {
          weightKg: 72.9,
          [field]: value,
        })

        expect(response.status).toBe(200)
      }

      for (const value of [belowMin, aboveMax]) {
        const response = await putMeasurement(createEnv(), {
          weightKg: 72.9,
          [field]: value,
        })

        expect(response.status).toBe(400)
      }
    },
  )

  it("round-trips the body-state fields through create and edit", async () => {
    const env = createEnv()
    const created = await putMeasurement(env, {
      alcohol: 2,
      energy: 3,
      offProtocol: true,
      sick: true,
      weightKg: 72.9,
    })

    expect(
      await readBody(created, "PUT /api/measurements/by-date/:date", 200),
    ).toMatchObject({
      item: {
        alcohol: 2,
        energy: 3,
        offProtocol: true,
        sick: true,
      },
    })

    const edited = await putMeasurement(env, {
      alcohol: 0,
      energy: 5,
      offProtocol: false,
      sick: true,
      weightKg: 72.9,
    })

    expect(
      await readBody(edited, "PUT /api/measurements/by-date/:date", 200),
    ).toMatchObject({
      item: {
        alcohol: 0,
        energy: 5,
        offProtocol: null,
        sick: true,
      },
    })

    const loaded = await app.request(
      "/api/measurements/by-date/2026-06-10",
      { headers: { cookie: await createSessionCookieHeader() } },
      env,
    )

    expect(
      await readBody(loaded, "GET /api/measurements/by-date/:date", 200),
    ).toMatchObject({
      item: {
        alcohol: 0,
        energy: 5,
        offProtocol: null,
        sick: true,
      },
    })
  })

  describe("joint pain", () => {
    const savedJointPain = async (response: Response) =>
      (await readBody(response, "PUT /api/measurements/by-date/:date", 200))
        .item.jointPain
    const loadedJointPain = async (response: Response) =>
      (await readBody(response, "GET /api/measurements/by-date/:date", 200))
        .item.jointPain
    const load = (env: ReturnType<typeof createEnv>) =>
      app.request(
        "/api/measurements/by-date/2026-06-10",
        { headers: { cookie: SIGNED_IN_COOKIE } },
        env,
      )

    it("returns an empty map when no joint is recorded", async () => {
      const env = createEnv()

      expect(
        await savedJointPain(await putMeasurement(env, { weightKg: 72.9 })),
      ).toEqual({})
      expect(await loadedJointPain(await load(env))).toEqual({})
    })

    it("stores levels, treats null as not recorded and reads a sparse map", async () => {
      const env = createEnv()
      const saved = await putMeasurement(env, {
        jointPain: { kneeRight: 2, lowerBack: 1, neck: null },
        weightKg: 72.9,
      })

      expect(await savedJointPain(saved)).toEqual({
        kneeRight: 2,
        lowerBack: 1,
      })
      expect(await loadedJointPain(await load(env))).toEqual({
        kneeRight: 2,
        lowerBack: 1,
      })

      const list = await app.request(
        "/api/measurements",
        { headers: { cookie: SIGNED_IN_COOKIE } },
        env,
      )

      expect(
        (await readBody(list, "GET /api/measurements", 200)).items[0]
          ?.jointPain,
      ).toEqual({ kneeRight: 2, lowerBack: 1 })
    })

    it("replaces the stored joints on every PUT, dropping the ones it omits", async () => {
      const env = createEnv()

      await putMeasurement(env, {
        jointPain: { kneeRight: 2, shoulderLeft: 4 },
        weightKg: 72.9,
      })

      expect(
        await savedJointPain(
          await putMeasurement(env, {
            jointPain: { kneeRight: 3 },
            weightKg: 72.9,
          }),
        ),
      ).toEqual({ kneeRight: 3 })
      expect(
        await savedJointPain(await putMeasurement(env, { weightKg: 72.9 })),
      ).toEqual({})
    })

    it.each([
      ["an unknown joint", { elbow: 1 }],
      ["a level above 5", { kneeRight: 6 }],
      ["a fractional level", { kneeRight: 1.5 }],
    ])("rejects %s without saving", async (_name, jointPain) => {
      const env = createEnv()
      const response = await putMeasurement(env, { jointPain, weightKg: 72.9 })

      expect(response.status).toBe(400)
      expect((await load(env)).status).toBe(404)
    })
  })

  it("clears the body-state fields a PUT omits, like the other optional fields", async () => {
    const env = createEnv()

    await putMeasurement(env, {
      energy: 4,
      offProtocol: true,
      weightKg: 72.9,
    })

    const response = await putMeasurement(env, { weightKg: 73 })

    expect(
      await readBody(response, "PUT /api/measurements/by-date/:date", 200),
    ).toMatchObject({
      item: { energy: null, offProtocol: null },
    })
  })

  it("reads the body-state fields as null when never set", async () => {
    const response = await putMeasurement(createEnv(), { weightKg: 72.9 })

    expect(
      await readBody(response, "PUT /api/measurements/by-date/:date", 200),
    ).toMatchObject({
      item: {
        alcohol: null,
        energy: null,
        offProtocol: null,
        sick: null,
      },
    })
  })

  it.each([
    ["energy", 3.5],
    ["alcohol", 1.5],
    ["offProtocol", "true"],
    ["offProtocol", 1],
    ["sick", "sim"],
    ["sick", 0],
  ])("rejects %s = %j", async (field, value) => {
    const response = await putMeasurement(createEnv(), {
      weightKg: 72.9,
      [field]: value,
    })

    expect(response.status).toBe(400)
  })

  it("rejects a non-integer disposition and non-string notes", async () => {
    const disposition = await putMeasurement(createEnv(), {
      disposition: 3.5,
      weightKg: 72.9,
    })
    const notes = await putMeasurement(createEnv(), {
      notes: 42,
      weightKg: 72.9,
    })

    expect(disposition.status).toBe(400)
    expect(notes.status).toBe(400)
  })

  it("deletes a measurement by id", async () => {
    const env = createEnv([
      createMeasurementRow({
        date: "2026-06-10",
        id: "measurement-to-delete",
        weightKg: 72.9,
      }),
    ])
    const response = await app.request(
      "/api/measurements/measurement-to-delete",
      {
        headers: {
          cookie: await createSessionCookieHeader(),
        },
        method: "DELETE",
      },
      env,
    )

    expect(
      await readBody(response, "DELETE /api/measurements/:id", 200),
    ).toEqual({
      ok: true,
    })

    const loadResponse = await app.request(
      "/api/measurements/by-date/2026-06-10",
      {
        headers: {
          cookie: await createSessionCookieHeader(),
        },
      },
      env,
    )

    expect(loadResponse.status).toBe(404)
  })

  it("returns not found when deleting a missing measurement", async () => {
    const env = createEnv()
    const response = await app.request(
      "/api/measurements/missing-measurement",
      {
        headers: {
          cookie: await createSessionCookieHeader(),
        },
        method: "DELETE",
      },
      env,
    )

    expect(
      await readBody(response, "DELETE /api/measurements/:id", 404),
    ).toEqual({
      action: "Atualize o histórico e tente novamente.",
      message: "Medida não encontrada.",
      name: "NotFoundError",
      statusCode: 404,
    })
  })
})

function putRawMeasurement(
  env: ReturnType<typeof createEnv>,
  date: string,
  body: string,
): Promise<Response> {
  return Promise.resolve(
    app.request(
      `/api/measurements/by-date/${date}`,
      {
        body,
        headers: {
          "content-type": "application/json",
          cookie: SIGNED_IN_COOKIE,
        },
        method: "PUT",
      },
      env,
    ),
  )
}

async function putMeasurement(
  env: ReturnType<typeof createEnv>,
  body: Record<string, unknown>,
): Promise<Response> {
  return app.request(
    "/api/measurements/by-date/2026-06-10",
    {
      body: JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        cookie: await createSessionCookieHeader(),
      },
      method: "PUT",
    },
    env,
  )
}

function createEnv(rows: MeasurementRow[] = []) {
  return createSignedInEnv(rows).env
}

async function createSessionCookieHeader(): Promise<string> {
  return SIGNED_IN_COOKIE
}

function createMeasurementRow(input: {
  bodyFatPercentage?: number | null
  date: string
  id: string
  musclePercentage?: number | null
  restingMetabolismKcal?: number | null
  waistCm?: number | null
  sleepHours?: number | null
  disposition?: number | null
  energy?: number | null
  alcohol?: number | null
  offProtocol?: number | null
  sick?: number | null
  notes?: string | null
  weightKg: number
}): MeasurementRow {
  return {
    id: input.id,
    date: input.date,
    weight_kg: input.weightKg,
    body_fat_percentage: input.bodyFatPercentage ?? null,
    muscle_percentage: input.musclePercentage ?? null,
    resting_metabolism_kcal: input.restingMetabolismKcal ?? null,
    waist_cm: input.waistCm ?? null,
    sleep_hours: input.sleepHours ?? null,
    disposition: input.disposition ?? null,
    energy: input.energy ?? null,
    alcohol: input.alcohol ?? null,
    off_protocol: input.offProtocol ?? null,
    sick: input.sick ?? null,
    notes: input.notes ?? null,
    created_at: "2026-06-09T12:00:00.000Z",
    updated_at: "2026-06-09T12:00:00.000Z",
  }
}
