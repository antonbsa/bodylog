import { spawnSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const root = new URL("../../", import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), "utf8")

/** The non-optional string bindings of `AppBindings`, which are the Worker's secrets. */
function requiredBindings(): string[] {
  const body = read("apps/api/src/types.ts").match(
    /export type AppBindings = \{([\s\S]*?)\n\}/,
  )?.[1]
  return [...(body ?? "").matchAll(/^\s+([A-Z_]+): string$/gm)].map(
    (match) => match[1],
  )
}

describe("worker secrets", () => {
  it("are all checked before a deploy", () => {
    const listed = read("infra/scripts/deploy/check-secrets.mjs")
      .match(/const REQUIRED_SECRETS = \[([\s\S]*?)\]/)?.[1]
      .match(/[A-Z_]+/g)

    expect(requiredBindings().length).toBeGreaterThan(0)
    expect([...(listed ?? [])].sort()).toEqual(requiredBindings().sort())
  })

  it("all have a placeholder in .env.development", () => {
    const env = read(".env.development")

    expect(
      requiredBindings().filter((name) => !env.includes(`${name}=`)),
    ).toEqual([])
  })
})

describe("api dev script", () => {
  // Node aborts on a missing `--env-file` anywhere in argv, so a worktree without .env.local can't start.
  it("spells wrangler's flag --envFile", () => {
    const dev = JSON.parse(read("apps/api/package.json")).scripts.dev

    expect(dev).toContain("--envFile")
    expect(dev).not.toMatch(/--env-file/)
  })
})

describe("test files", () => {
  it("live under tests/, where vitest and playwright look for them", () => {
    const inSrc = ["apps/api/src", "apps/web/src"].flatMap((dir) =>
      readdirSync(new URL(dir, root), { recursive: true })
        .map(String)
        .filter((file) => /\.(test|spec)\.tsx?$/.test(file))
        .map((file) => `${dir}/${file}`),
    )

    expect(inSrc).toEqual([])
  })
})

describe("eslint", () => {
  // Flat config ignores are root-anchored and skip .gitignore, so the main checkout would lint every worktree.
  it("ignores agent worktrees", () => {
    const result = spawnSync(
      "npx",
      ["eslint", "--print-config", ".agents/worktrees/x/a.ts"],
      { cwd: new URL(".", root).pathname, encoding: "utf8" },
    )

    expect(result.stdout.trim()).toBe("undefined")
  }, 30_000)
})
