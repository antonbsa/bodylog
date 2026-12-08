import { createServer, type Server } from "node:net"
import { afterEach, describe, expect, it } from "vitest"

import { findDevPorts } from "../../infra/scripts/dev/ports"

// High ports so the test never collides with a real dev server on 5173/8787.
const base = { web: 45173, api: 48787 }
const servers: Server[] = []

/** Holds `port` the way Vite and workerd do, on a single loopback address. */
function occupy(port: number, host: string): Promise<void> {
  const server = createServer()
  servers.push(server)
  return new Promise((resolve) => server.listen(port, host, resolve))
}

afterEach(async () => {
  await Promise.all(
    servers
      .splice(0)
      .map((server) => new Promise((resolve) => server.close(resolve))),
  )
})

describe("findDevPorts", () => {
  it("keeps the base ports when both are free", async () => {
    expect(await findDevPorts(base)).toEqual(base)
  })

  it("moves both ports by 10 when the web port is taken", async () => {
    await occupy(base.web, "::1")
    expect(await findDevPorts(base)).toEqual({ web: 45183, api: 48797 })
  })

  it("moves both ports by 10 when the API port is taken", async () => {
    await occupy(base.api, "127.0.0.1")
    expect(await findDevPorts(base)).toEqual({ web: 45183, api: 48797 })
  })

  it("skips every pair with a taken port", async () => {
    await occupy(base.web, "0.0.0.0")
    await occupy(base.api + 10, "127.0.0.1")
    expect(await findDevPorts(base)).toEqual({ web: 45193, api: 48807 })
  })
})
