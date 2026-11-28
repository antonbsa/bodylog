// PreToolUse guard for Bash: turns AGENTS.md rules that prose alone can't enforce into hard checks. They must hold in bypassPermissions mode too, where `ask` rules in settings.json never prompt.
import { decide, readHookInput } from "./hook-io.mjs"

const input = readHookInput()
const command = input.tool_input?.command ?? ""

/** Splits a shell command into simple commands. Naive about quoting, which only makes the checks stricter. */
function segments(cmd) {
  return cmd
    .split(/&&|\|\||[;|\n]/)
    .map((part) => part.trim().split(/\s+/).map(unquote).filter(Boolean))
    .filter((tokens) => tokens.length > 0)
}

function unquote(token) {
  return token.replace(/^['"]+|['"]+$/g, "")
}

/** Drops `sudo`, `env` and leading `VAR=value` assignments so tokens[0] is the program. */
function program(tokens) {
  let i = 0
  while (
    i < tokens.length &&
    (tokens[i] === "sudo" || tokens[i] === "env" || /^\w+=/.test(tokens[i]))
  )
    i++
  return tokens.slice(i)
}

// Release: shipping production is the owner's call (AGENTS.md "Workflow"), so agents only ever draft GitHub releases.
const RELEASE_DENY =
  'Publishing a GitHub release stays a human action (AGENTS.md "Workflow"). Create it with `--draft`.'
if (
  /\bgh\s+release\s+create\b/.test(command) &&
  !/--draft\b(?!=false)/.test(command)
) {
  decide("deny", RELEASE_DENY)
}
if (
  /\bgh\s+release\s+edit\b/.test(command) &&
  /--draft(=|\s+)false\b/.test(command)
) {
  decide("deny", RELEASE_DENY)
}
if (
  /\bgh\s+api\b/.test(command) &&
  /releases/.test(command) &&
  /draft\W+false/.test(command)
) {
  decide("deny", RELEASE_DENY)
}

// Pushing a `v*` tag is the production deploy on GitLab CI (ADR 0050); `--tags`/`--follow-tags` may carry one.
const TAG_PUSH_DENY =
  'Pushing a release tag deploys production and stays a human action (AGENTS.md "Workflow"). Push the branch alone and leave the tag to the owner.'
for (const raw of segments(command)) {
  const [bin, ...args] = program(raw)
  const sub = args.filter(
    (arg, i) => !arg.startsWith("-") && !["-C", "-c"].includes(args[i - 1]),
  )
  const pushesReleaseTag =
    bin?.split("/").pop() === "git" &&
    sub[0] === "push" &&
    (args.some((arg) => ["--tags", "--follow-tags", "--mirror"].includes(arg)) ||
      sub.slice(1).some((ref) => /(^|[:/])v\d+\.\d+\.\d+$/.test(ref)))
  if (pushesReleaseTag) decide("deny", TAG_PUSH_DENY)
}

// Root .env.local / .env.production hold real values that exist nowhere else (AGENTS.md "Env Vars"). Only the command text is checked.
const SECRET_ENV = /(^|[/=])\.env\.(local|production)$/
const isSecretEnv = (token) => SECRET_ENV.test(token)
const ENV_DENY =
  'Writing, moving or deleting .env.local/.env.production is blocked: they hold real values that exist nowhere else (AGENTS.md "Env Vars"). Stop and ask the user to make this change.'

if (
  />\|?\s*['"]?[^\s'"]*\.env\.(local|production)(?=$|[\s'";|&)])/.test(command)
)
  decide("deny", ENV_DENY)
for (const raw of segments(command)) {
  const [bin, ...args] = program(raw)
  const name = bin?.split("/").pop()
  const operands = args.filter((arg) => !arg.startsWith("-"))
  const writes =
    (["tee", "rm", "unlink", "truncate", "shred", "mv"].includes(name) &&
      args.some(isSecretEnv)) ||
    (["sed", "perl"].includes(name) &&
      args.some((arg) => /^(-\w*i|--in-place)/.test(arg)) &&
      args.some(isSecretEnv)) ||
    (["cp", "install", "ln", "rsync"].includes(name) &&
      isSecretEnv(operands.at(-1) ?? "")) ||
    (name === "dd" &&
      args.some((arg) => arg.startsWith("of=") && isSecretEnv(arg)))
  if (writes) decide("deny", ENV_DENY)
}

// Worktree paths stay fixed for life: Orca tracks each worktree and its chat session by path (AGENTS.md "Worktrees and `.agents/`").
const WORKTREE_DENY =
  'Keep the worktree at its path: Orca tracks worktrees (and their chat sessions) by path, so moving one breaks the session (AGENTS.md "Worktrees and `.agents/`"). Renaming the branch with `git branch -m` is fine. Ask the user if a move is really needed.'
for (const raw of segments(command)) {
  const [bin, ...args] = program(raw)
  const name = bin?.split("/").pop()
  // Skips `-C <dir>`/`-c <key=value>` so `git -C <dir> worktree move` matches too.
  const sub = args.filter(
    (arg, i) => !arg.startsWith("-") && !["-C", "-c"].includes(args[i - 1]),
  )
  const movesWorktree =
    (name === "git" && sub[0] === "worktree" && sub[1] === "move") ||
    (name === "mv" &&
      args.some((arg) => /\.agents\/worktrees\/[^/\s]/.test(arg)))
  if (movesWorktree) decide("deny", WORKTREE_DENY)
}

// Local D1: anything beyond a single read needs the user's yes every time (apps/api/AGENTS.md "D1 debug queries").
// `npm run db:query:local -- "<sql>"` wraps `d1 execute`, so it is checked the same way.
// Each invocation is checked on its own, so a write chained after a SELECT still asks.
const D1_EXECUTE = /\bd1\s+execute\b|\bdb:query:local\b/g
const starts = [...command.matchAll(D1_EXECUTE)].map((match) => match.index)
const invocations = starts.map((start, i) =>
  command.slice(start, starts[i + 1]),
)
const isSingleSelect = (invocation) => {
  const sql = invocation.match(
    /(?:--command(?:=|\s+)|db:query:local\s+--\s+)(?:"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+))/,
  )
  const query = (sql?.[1] ?? sql?.[2] ?? sql?.[3] ?? "").trim()
  return /^select\b/i.test(query) && !/;\s*\S/.test(query)
}
if (!invocations.every(isSingleSelect)) {
  decide(
    "ask",
    "This d1 execute may mutate data or schema (not a single SELECT). Confirm what it changes and which database it targets.",
  )
}
if (
  segments(command).some((raw) => {
    const [bin, ...args] = program(raw)
    return (
      bin?.split("/").pop() === "rm" &&
      args.some((arg) => /(^|\/)\.wrangler(\/|$)/.test(arg))
    )
  })
) {
  decide(
    "ask",
    "Deleting .wrangler state wipes the local D1 (every local measurement). Confirm before running.",
  )
}
