import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { describe, expect, it } from "vitest"
import { parse } from "yaml"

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

  /** Lints `code` as if it lived at `filename` and returns the ids of the rules it breaks. */
  function lintedRules(filename: string, code: string): string[] {
    const result = spawnSync(
      "npx",
      ["eslint", "--stdin", "--stdin-filename", filename, "--format", "json"],
      { cwd: new URL(".", root).pathname, encoding: "utf8", input: code },
    )

    return JSON.parse(result.stdout)[0].messages.map(
      (message: { ruleId: string }) => message.ruleId,
    )
  }

  // zod must stay out of the web bundle, so web may only erase its contracts imports.
  it.each([
    ["apps/web/src/api/x.ts", "@contracts/goals"],
    ["apps/web/src/utils/x.ts", "@contracts/goals"],
  ])(
    "forbids a value import from contracts in %s",
    (filename, path) => {
      const rules = lintedRules(
        filename,
        `import { Goal } from "${path}"\n\nexport const x = Goal\n`,
      )

      expect(rules).toContain("@typescript-eslint/no-restricted-imports")
    },
    30_000,
  )

  it.each(["apps/web/src/api/x.ts", "apps/web/src/utils/x.ts"])(
    "allows type imports from contracts in %s",
    (filename) => {
      const rules = lintedRules(
        filename,
        [
          'import type { Goal } from "@contracts/goals"',
          'import { type GoalType } from "@contracts/goals"',
          "",
          "export type X = [Goal, GoalType]",
          "",
        ].join("\n"),
      )

      expect(rules).not.toContain("@typescript-eslint/no-restricted-imports")
    },
    30_000,
  )

  it("keeps the other web import restrictions", () => {
    const rules = lintedRules(
      "apps/web/src/x.ts",
      'import { Plus } from "@phosphor-icons/react"\nimport { app } from "../../api/src/app"\n\nexport const x = [Plus, app]\n',
    )

    expect(
      rules.filter(
        (rule) => rule === "@typescript-eslint/no-restricted-imports",
      ),
    ).toHaveLength(3)
  }, 30_000)

  // The web app reaches its own source and the shared root code only through aliases.
  it("rejects relative imports in web source", () => {
    for (const specifier of [
      "./number-format",
      "../api/client",
      "../../../../domain/goal",
      ".",
      "..",
      "./",
      "../",
    ]) {
      expect(
        lintedRules("apps/web/src/utils/sample.ts", `import "${specifier}"\n`),
      ).toContain("@typescript-eslint/no-restricted-imports")
    }
    expect(
      lintedRules(
        "apps/web/src/screens/components/sample.tsx",
        'import "../x"\n',
      ),
    ).toContain("@typescript-eslint/no-restricted-imports")
    expect(
      lintedRules(
        "apps/web/src/utils/sample.ts",
        'import "@/utils/number-format"\n',
      ),
    ).not.toContain("@typescript-eslint/no-restricted-imports")
  }, 60_000)
})

describe("CI Playwright image", () => {
  // The image's browsers fit only its own Playwright release, so a lockfile bump alone fails E2E only on CI.
  it("matches the locked @playwright/test version", () => {
    const locked = JSON.parse(read("package-lock.json")).packages[
      "node_modules/@playwright/test"
    ].version
    const jobs: Record<string, { container?: { image: string } }> = parse(
      read(".github/workflows/tests.yaml"),
    ).jobs
    const images = Object.values(jobs).flatMap(
      (job) => job.container?.image ?? [],
    )

    expect(images.length).toBeGreaterThan(0)
    expect(images).toEqual(
      images.map(() => `mcr.microsoft.com/playwright:v${locked}-noble`),
    )
  })
})

describe("commit-msg hook", () => {
  /** Runs `.husky/commit-msg` on `message` and returns its exit status. */
  function check(message: string) {
    const file = join(mkdtempSync(join(tmpdir(), "commit-msg-")), "MSG")
    writeFileSync(file, message)
    return spawnSync("sh", [new URL(".husky/commit-msg", root).pathname, file])
      .status
  }

  it("accepts a Conventional Commit subject", () => {
    expect(check("feat(web): show the goal on Início\n\n- why")).toBe(0)
    expect(check("Merge branch 'main' into x")).toBe(0)
  })

  it("rejects an unknown type, a trailing period or a long subject", () => {
    expect(check("update stuff")).toBe(1)
    expect(check("feat: add a thing.")).toBe(1)
    expect(check(`fix: ${"a".repeat(70)}`)).toBe(1)
  })

  it("rejects a Co-Authored-By trailer", () => {
    expect(check("fix: a\n\nCo-Authored-By: Someone <a@b.c>")).toBe(1)
  })
})

describe("agent instructions", () => {
  const files = ["AGENTS.md"]
  const scripts = (path: string) =>
    Object.keys(JSON.parse(read(path)).scripts ?? {})
  const manifests = [
    "package.json",
    "apps/api/package.json",
    "apps/web/package.json",
  ].map((path) => JSON.parse(read(path)))
  const dependencies = manifests.flatMap((manifest) => [
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
  ])
  // Build output, local D1 state and agent scratch space are gitignored, so they exist only after a run.
  const generated = /^\.agents\/|(^|\/)(dist|\.wrangler|\.e2e-state)(\/|$)/
  const npmScripts = new Set([
    ...scripts("package.json"),
    ...scripts("apps/api/package.json"),
    ...scripts("apps/web/package.json"),
  ])

  // Prose isn't compiled, so a rename leaves it pointing at nothing.
  it("name only paths that exist", () => {
    const missing = files.flatMap((file) =>
      [...read(file).matchAll(/`([\w.@-]+(?:\/[\w.@-]+)+\/?)`/g)]
        .map((match) => match[1])
        .filter(
          (path) =>
            !generated.test(path) &&
            !dependencies.some((name) => path.startsWith(`${name}/`)),
        )
        .filter((path) => !existsSync(new URL(path, root)))
        .map((path) => `${file}: ${path}`),
    )

    expect(missing).toEqual([])
  })

  it("name only npm scripts that exist", () => {
    const missing = files.flatMap((file) =>
      [...read(file).matchAll(/npm run ([\w:-]*\w)/g)]
        .map((match) => match[1])
        .filter((name) => !npmScripts.has(name))
        .map((name) => `${file}: npm run ${name}`),
    )

    expect(missing).toEqual([])
  })
})
