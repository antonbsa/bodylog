import { createServer as createHttpServer, request } from "node:http"
import { createRequire } from "node:module"
import type { AddressInfo } from "node:net"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { apiProxy } from "../../apps/web/dev-proxy"

const WEB_ORIGIN = "http://localhost:5173"
const LAN_HOST = "192.168.0.10:5173"

// Stands in for the API and answers with the Origin that reached it.
const api = createHttpServer((req, res) => res.end(req.headers.origin ?? ""))
// The web app's own Vite: the root one is an older major, pulled in by Vitest.
const webRequire = createRequire(
  new URL("../../apps/web/package.json", import.meta.url),
)
let web: Awaited<ReturnType<typeof import("vite").createServer>>
let webPort: number

beforeAll(async () => {
  await new Promise<void>((resolve) => api.listen(0, "127.0.0.1", resolve))
  const target = `http://127.0.0.1:${(api.address() as AddressInfo).port}`

  const { createServer } = await import(webRequire.resolve("vite"))

  web = await createServer({
    configFile: false,
    logLevel: "silent",
    server: {
      host: "127.0.0.1",
      port: 0,
      proxy: { "/api": apiProxy(target, WEB_ORIGIN) },
    },
  })
  await web.listen()
  webPort = (web.httpServer!.address() as AddressInfo).port
})

afterAll(async () => {
  await web.close()
  api.close()
})

// node:http rather than fetch, which refuses to set Host.
function originSeenByApi(origin: string): Promise<string> {
  return new Promise((resolve, reject) => {
    request(
      {
        headers: { host: LAN_HOST, origin },
        method: "DELETE",
        path: "/api/water/logs/1",
        port: webPort,
      },
      (res) => {
        let body = ""
        res.on("data", (chunk) => (body += chunk))
        res.on("end", () => resolve(body))
      },
    )
      .on("error", reject)
      .end()
  })
}

describe("dev server API proxy", () => {
  it("presents the page opened over the LAN as the origin the API knows", async () => {
    expect(await originSeenByApi(`http://${LAN_HOST}`)).toBe(WEB_ORIGIN)
  })

  it("leaves a foreign origin for the API to refuse", async () => {
    expect(await originSeenByApi("http://other.example.test")).toBe(
      "http://other.example.test",
    )
  })
})
