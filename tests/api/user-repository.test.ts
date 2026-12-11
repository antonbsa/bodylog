import { describe, expect, it } from "vitest"

import { SessionRepository } from "../../apps/api/src/db/repositories/sessions"
import { UserRepository } from "../../apps/api/src/db/repositories/users"
import { createSqliteD1 } from "./sqlite-d1"

describe("UserRepository", () => {
  it("links a new identity to the user whose verified email differs only in case", async () => {
    const { d1 } = createSqliteD1()
    const repository = new UserRepository(d1)
    const github = await repository.upsertFromProfile({
      provider: "github",
      providerUserId: "1",
      displayName: "Ana",
      email: "Ana@Example.com",
    })
    const google = await repository.upsertFromProfile({
      provider: "google",
      providerUserId: "2",
      displayName: "Ana G",
      email: "ana@example.com",
    })

    expect(google.id).toBe(github.id)
  })
})

describe("SessionRepository.deleteExpired", () => {
  it("deletes sessions expiring at or before now and keeps the later ones", async () => {
    const { d1 } = createSqliteD1()
    const user = await new UserRepository(d1).upsertFromProfile({
      provider: "github",
      providerUserId: "1",
      displayName: "Ana",
      email: null,
    })
    const sessions = new SessionRepository(d1)
    const session = (idHash: string, expiresAt: string) => ({
      idHash,
      userId: user.id,
      expiresAt,
      maxExpiresAt: "2027-01-01T00:00:00.000Z",
      createdAt: "2026-01-01T00:00:00.000Z",
    })

    await sessions.create(session("past", "2026-06-01T00:00:00.000Z"))
    await sessions.create(session("edge", "2026-06-02T00:00:00.000Z"))
    await sessions.create(session("later", "2026-06-03T00:00:00.000Z"))
    await sessions.deleteExpired("2026-06-02T00:00:00.000Z")

    expect(await sessions.getByIdHash("past")).toBeNull()
    expect(await sessions.getByIdHash("edge")).toBeNull()
    expect(await sessions.getByIdHash("later")).not.toBeNull()
  })
})
