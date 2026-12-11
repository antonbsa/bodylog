import { fileURLToPath } from "node:url"

import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin } from "vite"

const envDir = fileURLToPath(new URL("../..", import.meta.url))
// Set by `npm run dev`, which moves both ports together when another checkout holds the defaults.
const apiOrigin = `http://localhost:${process.env.BODYLOG_API_PORT || 8787}`

/** Delays every /api request by `ms` so loading states stay on screen long enough to see; dev server only. */
function apiThrottle(ms: number): Plugin {
  return {
    name: "api-throttle",
    configureServer(server) {
      server.middlewares.use("/api", (_req, _res, next) => {
        setTimeout(next, ms)
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const throttleMs = Number(loadEnv(mode, envDir, "").API_THROTTLE_MS)

  return {
    envDir,
    plugins: [
      tailwindcss(),
      react(),
      ...(throttleMs > 0 ? [apiThrottle(throttleMs)] : []),
    ],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
        "@domain": fileURLToPath(new URL("../../domain", import.meta.url)),
        "@contracts": fileURLToPath(
          new URL("../../contracts", import.meta.url),
        ),
        "@errors": fileURLToPath(
          new URL("../../infra/errors.ts", import.meta.url),
        ),
      },
    },
    server: {
      // The API's --local-upstream must match this port, and the local OAuth callback assumes 5173
      strictPort: true,
      allowedHosts: ["desktop"],
      proxy: {
        "/api": apiOrigin,
        "/import-format.md": apiOrigin,
        "/mcp": apiOrigin,
      },
    },
  }
})
