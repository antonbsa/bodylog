/**
 * Starts the API Worker and the Vite dev server on the first free port pair, so several checkouts can run side by side.
 *
 * Usage: tsx infra/scripts/dev/cli.ts [extra vite args, e.g. --host 0.0.0.0]
 */

import concurrently from "concurrently"

import { DEFAULT_DEV_PORTS, findDevPorts } from "./ports"

async function main(): Promise<void> {
  const viteArgs = process.argv.slice(2).join(" ")
  const ports = await findDevPorts()
  const env = {
    BODYLOG_WEB_PORT: String(ports.web),
    BODYLOG_API_PORT: String(ports.api),
  }

  console.log(`web: http://localhost:${ports.web}  api: ${ports.api}`)
  if (ports.web !== DEFAULT_DEV_PORTS.web) {
    console.log(
      `GitHub/Google sign-in only works on port ${DEFAULT_DEV_PORTS.web}; use Entrar como dev here.`,
    )
  }

  const { result } = concurrently(
    [
      { command: "npm run dev:api", name: "api", prefixColor: "blue", env },
      {
        command: `npm run dev:web${viteArgs ? ` -- ${viteArgs}` : ""}`,
        name: "web",
        prefixColor: "green",
        env,
      },
    ],
    { killOthersOn: ["failure", "success"] },
  )
  await result.then(
    () => process.exit(0),
    () => process.exit(1),
  )
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
