import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { basename, join } from "node:path"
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

describe("web route layout", () => {
  const RESERVED = ["components", "hooks", "lib"]
  const webSrc = "apps/web/src"

  /** Every route folder under apps/web/src/routes, nested routes included, as repo-relative paths. */
  function routeFolders(dir = `${webSrc}/routes`): string[] {
    return readdirSync(new URL(dir, root), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !RESERVED.includes(entry.name))
      .flatMap((entry) => {
        const path = `${dir}/${entry.name}`
        return [path, ...routeFolders(path)]
      })
  }

  const routes = routeFolders()

  /** Files directly inside `dir`, as repo-relative paths. */
  const filesIn = (dir: string) =>
    existsSync(new URL(dir, root))
      ? readdirSync(new URL(dir, root), { withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => `${dir}/${entry.name}`)
      : []

  /** Files under `dir` at any depth, as repo-relative paths. */
  const filesUnder = (dir: string) =>
    existsSync(new URL(dir, root))
      ? readdirSync(new URL(dir, root), {
          recursive: true,
          withFileTypes: true,
        })
          .filter((entry) => entry.isFile())
          .map((entry) => `${entry.parentPath}/${entry.name}`)
      : []

  it("keeps only index.tsx in a route root", () => {
    const offenders = routes
      .flatMap(filesIn)
      .filter((file) => basename(file) !== "index.tsx")

    expect(offenders).toEqual([])
  })

  it("gives every non-reserved subfolder its own index.tsx", () => {
    const offenders = routes.filter(
      (route) => !existsSync(new URL(`${route}/index.tsx`, root)),
    )

    expect(offenders).toEqual([])
  })

  it("names every hook in a route hooks/ folder use-*", () => {
    const offenders = routes
      .flatMap((route) => filesUnder(`${route}/hooks`))
      .filter((file) => !basename(file).startsWith("use-"))

    expect(offenders).toEqual([])
  })

  it("keeps .tsx files out of a route lib/ folder", () => {
    const offenders = routes
      .flatMap((route) => filesUnder(`${route}/lib`))
      .filter((file) => file.endsWith(".tsx"))

    expect(offenders).toEqual([])
  })

  it("keeps file names unique across the web source, except index.tsx", () => {
    const byName = new Map<string, string[]>()
    for (const file of filesUnder(webSrc)) {
      byName.set(basename(file), [...(byName.get(basename(file)) ?? []), file])
    }
    const offenders = [...byName]
      .filter(([name, files]) => name !== "index.tsx" && files.length > 1)
      .flatMap(([, files]) => files)

    expect(offenders).toEqual([])
  })

  it("keeps form fields out of plain dialogs, which jump with the iPhone keyboard (use FormSheet, ADR 0065)", () => {
    const field =
      /<(form|input|Input|MlField|NumberField|MaskedNumberInput|Textarea|TimePicker)\b/
    const offenders = filesUnder(webSrc).filter((file) => {
      if (!file.includes("/routes/") || !file.endsWith(".tsx")) {
        return false
      }
      const source = readFileSync(file, "utf8")

      return source.includes('"@/components/ui/dialog"') && field.test(source)
    })

    expect(offenders).toEqual([])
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

  // Flat config replaces rule options, so each lib/ entry must still carry the restrictions its path already had.
  it.each([
    ["apps/web/src/routes/home/lib/x.ts", true],
    ["apps/web/src/lib/x.ts", false],
  ])(
    "bans React in %s and keeps the restrictions it had",
    (filename, isRoute) => {
      const result = spawnSync("npx", ["eslint", "--print-config", filename], {
        cwd: new URL(".", root).pathname,
        encoding: "utf8",
      })
      const [, options] = JSON.parse(result.stdout).rules[
        "@typescript-eslint/no-restricted-imports"
      ]
      const groups = options.patterns.flatMap(
        (pattern: { group: string[] }) => pattern.group,
      )

      expect(groups).toContain("react")
      expect(groups).toContain("@tanstack/react-query")
      expect(groups.includes("@/api/*")).toBe(isRoute)
      expect(
        options.paths.some(
          (path: { importNames?: string[] }) =>
            path.importNames?.includes("useQueryClient") ?? false,
        ),
      ).toBe(isRoute)
    },
    30_000,
  )

  it("rejects React imports in a route lib/ and allows them in components/", () => {
    const code =
      'import { useState } from "react"\n\nexport const x = useState\n'

    expect(lintedRules("apps/web/src/routes/home/lib/x.ts", code)).toContain(
      "@typescript-eslint/no-restricted-imports",
    )
    expect(
      lintedRules("apps/web/src/routes/home/components/x.tsx", code),
    ).not.toContain("@typescript-eslint/no-restricted-imports")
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
    ["apps/web/src/lib/x.ts", "@contracts/goals"],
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

  it.each(["apps/web/src/api/x.ts", "apps/web/src/lib/x.ts"])(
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

  it("rejects crypto.randomUUID in web source", () => {
    expect(
      lintedRules(
        "apps/web/src/hooks/x.ts",
        "export const id = crypto.randomUUID()\n",
      ),
    ).toContain("no-restricted-syntax")
  }, 30_000)

  it("rejects a raw <button> in a route and allows it in components/", () => {
    const code = 'export const x = <button type="button" />\n'

    expect(lintedRules("apps/web/src/routes/home/x.tsx", code)).toContain(
      "no-restricted-syntax",
    )
    expect(lintedRules("apps/web/src/components/x.tsx", code)).not.toContain(
      "no-restricted-syntax",
    )
  }, 30_000)

  it("keeps the web syntax restrictions in routes", () => {
    expect(
      lintedRules(
        "apps/web/src/routes/home/x.ts",
        "export const id = crypto.randomUUID()\n",
      ),
    ).toContain("no-restricted-syntax")
  }, 30_000)

  // The web app reaches its own source and the shared root code only through aliases.
  /** How many of `specifiers`, imported together at `filename`, the import rule rejects; one ESLint run, since each blocks the test worker for seconds. */
  const rejectedImports = (filename: string, specifiers: string[]) =>
    lintedRules(
      filename,
      specifiers.map((specifier) => `import "${specifier}"\n`).join(""),
    ).filter((rule) => rule.endsWith("no-restricted-imports")).length

  it("rejects relative imports in web source", () => {
    const relative = [
      "./number-format",
      "../api/client",
      "../../../../domain/goal",
      ".",
      "..",
      "./",
      "../",
    ]

    expect(rejectedImports("apps/web/src/lib/sample.ts", relative)).toBe(
      relative.length,
    )
    expect(
      lintedRules("apps/web/src/routes/home/sample.tsx", 'import "../x"\n'),
    ).toContain("@typescript-eslint/no-restricted-imports")
    expect(
      lintedRules(
        "apps/web/src/lib/sample.ts",
        'import "@/lib/number-format"\n',
      ),
    ).not.toContain("@typescript-eslint/no-restricted-imports")
  }, 60_000)

  // The db folder has its own rule options, which could drop the ban.
  it.each([
    "apps/api/src/features/goals/sample.ts",
    "apps/api/src/db/repositories/sample.ts",
  ])(
    "makes %s import root shared code through the aliases",
    (filename) => {
      const relative = [
        "../../../../../domain/goal",
        "../../../../../contracts/goals",
        "../../../../../infra/errors",
      ]
      const allowed = ["@domain/goal", "@contracts/goals", "@errors", "../x"]

      expect(rejectedImports(filename, relative)).toBe(relative.length)
      expect(rejectedImports(filename, allowed)).toBe(0)
    },
    30_000,
  )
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

describe("release deploy", () => {
  const { jobs } = parse(read(".github/workflows/deploy-release.yaml"))

  /** Runs the lookup step against a fake `gh` that answers `runs` in order, and returns its exit status and output. */
  function lookUp(...runs: string[]) {
    const dir = mkdtempSync(join(tmpdir(), "main-checks-"))
    const output = join(dir, "output")
    writeFileSync(join(dir, "runs"), `${runs.join("\n")}\n`)
    writeFileSync(output, "")
    const stubs = `cd "${dir}"
gh() { head -n 1 runs; sed -i.bak 1d runs; }
sleep() { :; }
`
    const { status } = spawnSync(
      "bash",
      ["-e", "-c", stubs + jobs["main-checks"].steps[0].run],
      { env: { ...process.env, GITHUB_OUTPUT: output }, timeout: 10_000 },
    )

    return { output: readFileSync(output, "utf8").trim(), status }
  }

  it("trusts a green commit, waiting while its checks run", () => {
    expect(
      lookUp("queued/null u", "in_progress/null u", "completed/success u"),
    ).toEqual({ output: "passed=true", status: 0 })
  })

  it("asks for the checks when the commit has no result on main", () => {
    const unchecked = { output: "passed=false", status: 0 }

    expect(lookUp("null/null null")).toEqual(unchecked)
    expect(lookUp("completed/cancelled u")).toEqual(unchecked)
  })

  it("fails on a red commit", () => {
    expect(lookUp("completed/failure u")).toEqual({ output: "", status: 1 })
    expect(lookUp("completed/timed_out u").status).toBe(1)
  })

  // Without `needs` or with a looser `if`, a failed lookup or check would still reach production.
  it("deploys only after the lookup and the checks", () => {
    for (const check of ["code-quality", "tests"]) {
      expect(jobs[check].needs).toEqual(["main-checks"])
      expect(jobs[check].if).toBe("needs.main-checks.outputs.passed != 'true'")
    }
    expect(jobs.deploy.needs).toEqual(["main-checks", "code-quality", "tests"])
    expect(jobs.deploy.if).toContain("!failure() && !cancelled()")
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
  const files = ["AGENTS.md", "apps/api/AGENTS.md"]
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
