import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import sharp from "sharp"
import type { Plugin } from "vite"

type Environment = { color: string; label: string; name: string }

const ENVIRONMENTS = {
  development: {
    color: "#f59e0b",
    label: "DEV · TEST APP",
    name: "BodyLog Dev",
  },
  preview: {
    color: "#c084fc",
    label: "PREVIEW · TEST APP",
    name: "BodyLog Preview",
  },
} satisfies Record<string, Environment>

const TILE_COLOR = "#111111"

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8")

/** Paints the mark; the favicon source has one color per color scheme. */
const recolor = (svg: string, color: string) =>
  svg.replace(/#58a6ff|#0969da/g, color)

/** The environment a Vite run belongs to, or null for production, which stays unmarked. */
function resolveEnvironment(command: string, mode: string): Environment | null {
  if (command === "serve") {
    return ENVIRONMENTS.development
  }

  return mode === "preview" ? ENVIRONMENTS.preview : null
}

/** Stand-ins for files in `public/`, by path. */
async function buildAssets({ color, name }: Environment) {
  const png = (source: string, size: number) =>
    sharp(Buffer.from(recolor(read(source), color)))
      .resize(size, size)
      .png()
      .toBuffer()
  const manifest = JSON.parse(read("./public/manifest.webmanifest"))

  return new Map<string, { body: Buffer | string; type: string }>([
    [
      "manifest.webmanifest",
      {
        body: JSON.stringify({ ...manifest, name, short_name: name }),
        type: "application/manifest+json",
      },
    ],
    [
      "icon.svg",
      {
        body: recolor(read("./public/icon.svg"), color),
        type: "image/svg+xml",
      },
    ],
    [
      "icons/apple-touch-icon.png",
      { body: await png("./icons/app-icon-full.svg", 180), type: "image/png" },
    ],
    [
      "icons/icon-192.png",
      { body: await png("./icons/app-icon.svg", 192), type: "image/png" },
    ],
    [
      "icons/icon-512.png",
      { body: await png("./icons/app-icon.svg", 512), type: "image/png" },
    ],
    [
      "icons/icon-maskable-512.png",
      { body: await png("./icons/app-icon-full.svg", 512), type: "image/png" },
    ],
  ])
}

/** Out of flow and blind to taps, so screens lay out and respond as in production; 14px fits the empty space above every screen's first line. */
const stripStyle = (color: string) =>
  [
    "position:fixed",
    "inset:env(safe-area-inset-top,0px) 0 auto",
    "z-index:2147483647",
    "pointer-events:none",
    "height:14px",
    `background:${color}`,
    `color:${TILE_COLOR}`,
    "font:700 10px/14px system-ui,sans-serif",
    "letter-spacing:.08em",
    "text-align:center",
  ].join(";")

/** Gives the dev server and the preview build their own icon, name and top strip, so neither is mistaken for production. */
export function environmentMarks(): Plugin {
  let environment: Environment | null = null

  return {
    name: "environment-marks",
    configResolved({ command, mode }) {
      environment = resolveEnvironment(command, mode)
    },
    async configureServer(server) {
      const assets = await buildAssets(ENVIRONMENTS.development)

      server.middlewares.use((req, res, next) => {
        const asset = assets.get(req.url?.split("?")[0].slice(1) ?? "")

        if (!asset) {
          return next()
        }

        res.setHeader("Content-Type", asset.type)
        res.setHeader("Cache-Control", "no-cache")
        res.end(asset.body)
      })
    },
    // Vite copies `public/` before it writes the bundle, so these replace the production files.
    async generateBundle() {
      if (!environment) {
        return
      }

      for (const [fileName, { body }] of await buildAssets(environment)) {
        this.emitFile({ fileName, source: body, type: "asset" })
      }
    },
    transformIndexHtml(html) {
      if (!environment) {
        return
      }

      const { color, label, name } = environment

      return {
        html: html
          .replace("<title>BodyLog<", `<title>${name}<`)
          .replace('title" content="BodyLog"', `title" content="${name}"`),
        tags: [
          {
            attrs: {
              "aria-hidden": "true",
              "data-environment-strip": true,
              style: stripStyle(color),
            },
            children: label,
            injectTo: "body-prepend",
            tag: "div",
          },
        ],
      }
    },
  }
}
