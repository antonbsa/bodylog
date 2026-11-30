import { fileURLToPath } from "node:url"

import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin } from "vite"

const envDir = fileURLToPath(new URL("../..", import.meta.url))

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
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      // The API's --local-upstream and the local OAuth App callback assume port 5173
      strictPort: true,
      allowedHosts: ["desktop"],
      proxy: {
        "/api": "http://localhost:8787",
        "/import-format.md": "http://localhost:8787",
        "/mcp": "http://localhost:8787",
      },
    },
  }
})
