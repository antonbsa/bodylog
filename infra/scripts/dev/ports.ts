import { createServer } from "node:net"

export type DevPorts = { web: number; api: number }

export const DEFAULT_DEV_PORTS: DevPorts = { web: 5173, api: 8787 }

// Steps of 10 stay clear of the E2E servers on 5174 and 8788.
const STEP = 10
const ATTEMPTS = 10

/** Resolves whether nothing listens on `port` on any interface; a wildcard bind collides with both 127.0.0.1 and ::1 listeners. */
export function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer()
    server.once("error", () => resolve(false))
    server.listen(port, () => server.close(() => resolve(true)))
  })
}

/** The first web/API port pair, counting up from `base` in steps of 10, where both ports are free. */
export async function findDevPorts(
  base: DevPorts = DEFAULT_DEV_PORTS,
): Promise<DevPorts> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const ports = {
      web: base.web + attempt * STEP,
      api: base.api + attempt * STEP,
    }
    if ((await isPortFree(ports.web)) && (await isPortFree(ports.api))) {
      return ports
    }
  }
  throw new Error(
    `No free web/API port pair from ${base.web}/${base.api} in ${ATTEMPTS} tries`,
  )
}
