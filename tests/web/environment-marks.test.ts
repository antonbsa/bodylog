import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { environmentMarks } from "../../apps/web/environment-marks"
// The web app's own Vite: the root one is an older major, pulled in by Vitest.
import * as vite from "../../apps/web/node_modules/vite/dist/node/index.js"

const WEB_DIR = fileURLToPath(new URL("../../apps/web", import.meta.url))
const MARKED_FILES = [
  "manifest.webmanifest",
  "icon.svg",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
]
let root: string

// The real page shell and public files around an empty app, so a build takes milliseconds.
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "bodylog-environment-marks-"))
  await cp(join(WEB_DIR, "public"), join(root, "public"), { recursive: true })
  const html = await readFile(join(WEB_DIR, "index.html"), "utf8")
  await writeFile(
    join(root, "index.html"),
    html.replace("/src/main.tsx", "/main.js"),
  )
  await writeFile(join(root, "main.js"), "")
})

afterAll(() => rm(root, { force: true, recursive: true }))

const baseConfig = () => ({
  cacheDir: join(root, ".vite"),
  configFile: false as const,
  logLevel: "silent" as const,
  plugins: [environmentMarks()],
  root,
})

async function build(mode: string) {
  const outDir = join(root, `dist-${mode}`)

  await vite.build({ ...baseConfig(), build: { outDir }, mode })

  return (file: string) => readFile(join(outDir, file))
}

const publicFile = (file: string) => readFile(join(WEB_DIR, "public", file))

describe("environment marks", () => {
  it("leaves the production build unmarked", async () => {
    const read = await build("production")
    const html = String(await read("index.html"))

    expect(html).toContain("<title>BodyLog</title>")
    expect(html).not.toContain("data-environment-strip")

    for (const file of MARKED_FILES) {
      expect((await read(file)).equals(await publicFile(file)), file).toBe(true)
    }
  })

  it("gives the preview build its own name, icons and strip", async () => {
    const read = await build("preview")
    const html = String(await read("index.html"))

    expect(html).toContain("<title>BodyLog Preview</title>")
    expect(html).toContain(
      'name="apple-mobile-web-app-title" content="BodyLog Preview"',
    )
    expect(html).toContain("PREVIEW · TEST APP")
    expect(JSON.parse(String(await read("manifest.webmanifest")))).toEqual({
      ...JSON.parse(String(await publicFile("manifest.webmanifest"))),
      name: "BodyLog Preview",
      short_name: "BodyLog Preview",
    })

    for (const file of MARKED_FILES) {
      expect((await read(file)).equals(await publicFile(file)), file).toBe(
        false,
      )
    }
  })

  it("marks what the dev server serves", async () => {
    const server = await vite.createServer({
      ...baseConfig(),
      // Unwatched: nothing changes here, and watchers run out on a machine with several dev servers.
      server: { host: "127.0.0.1", port: 0, watch: null },
    })

    try {
      await server.listen()
      const { port } = server.httpServer!.address() as AddressInfo
      const get = (path: string) => fetch(`http://127.0.0.1:${port}/${path}`)

      expect(await (await get("")).text()).toContain("DEV · TEST APP")
      expect(await (await get("manifest.webmanifest")).json()).toMatchObject({
        name: "BodyLog Dev",
      })

      const icon = await get("icons/apple-touch-icon.png")

      expect(icon.headers.get("content-type")).toBe("image/png")
      expect(
        Buffer.from(await icon.arrayBuffer()).equals(
          await publicFile("icons/apple-touch-icon.png"),
        ),
      ).toBe(false)
    } finally {
      await server.close()
    }
  })
})
