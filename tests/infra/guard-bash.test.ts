import { spawnSync } from "node:child_process"
import { describe, expect, it } from "vitest"

const hook = new URL("../../.claude/hooks/guard-bash.mjs", import.meta.url)
  .pathname

/** Runs the Bash guard on `command` and returns its decision, or undefined when it stays silent. */
function decision(command: string): string | undefined {
  const result = spawnSync("node", [hook], {
    input: JSON.stringify({ tool_input: { command } }),
    encoding: "utf8",
  })
  if (!result.stdout) return undefined
  return JSON.parse(result.stdout).hookSpecificOutput.permissionDecision
}

describe("guard-bash local D1 queries", () => {
  it("lets a single SELECT through npm run db:query", () => {
    expect(
      decision('npm run db:query -- "SELECT COUNT(*) FROM measurements"'),
    ).toBeUndefined()
  })

  it("asks before a write through npm run db:query", () => {
    expect(decision('npm run db:query -- "DELETE FROM measurements"')).toBe(
      "ask",
    )
  })

  it("asks before a write chained after a SELECT", () => {
    expect(
      decision(
        'npm run db:query -- "SELECT 1" && npx wrangler d1 execute DB --local --command "DROP TABLE users"',
      ),
    ).toBe("ask")
  })
})
