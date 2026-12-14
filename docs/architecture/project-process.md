# How The Project Is Run

How work is tracked, reviewed, released and delegated to coding agents. Part of the [architecture overview](overview.md).

## Responsibility

Keep a one-maintainer project predictable: every change has an issue, passes the same checks, and reaches users through a release, with coding agents held to the same rules as anyone else.

## How It Works

- **Issues are the task list.** Executable work is tracked only as GitHub issues: a parent issue per initiative with sub-issues, each with scope, acceptance criteria and validation ([ADR 0036](../decisions/0036-track-tasks-only-as-github-issues.md)). Stable knowledge lives in the docs, and decisions in ADRs.
- **Decisions are recorded.** A decision that changes the design gets an ADR; the pages that describe the change are updated in the same pull request ([decisions](../decisions/README.md)).
- **Pull requests.** Work lands through a pull request that links its issue. Behavior changes ship with tests, and a user-visible change adds its entry to the changelog in the same pull request. Commits follow Conventional Commits and carry the owner's authorship only; a commit hook enforces both, and a pre-commit hook formats, lints and typechecks the staged files.
- **Reviews.** Code review checks a change against the repository's documented standards and against the issue it came from. The automated checks in [delivery](delivery.md) gate the merge.
- **Releases.** The owner tags a version, adds the changelog section to the generated release notes and publishes the release, which deploys production ([ADR 0062](../decisions/0062-keep-a-changelog-file-and-use-it-for-release-notes.md), [cut a release](../operations/cut-a-release.md)).
- **Coding agents.** Agents read the repository's agent instructions, which hold the conventions no check can enforce, and which are split by area so an agent loads only what it works on. Whatever a lint rule, test or hook can enforce is enforced there instead of described. Hooks and permission rules block, even in the most permissive mode, the actions that must never happen from an agent session: publishing a release, remote database commands, forced pushes and other destructive git commands, changes to the real environment files, and edits to tracked files outside a worktree.
- **Real data stays out.** The files that hold real secrets exist nowhere else, so neither people nor agents delete, move or overwrite them.

## Failure Modes

| Failure                                               | What handles it                                                                         |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| A convention nothing enforces is broken               | Review against the agent instructions; a convention that keeps slipping becomes a check |
| A user-visible change ships without a changelog entry | The release step fixes missing entries before publishing                                |
| An agent attempts a destructive or remote data action | A hook or permission rule refuses it                                                    |

## Known Limits

- One maintainer reviews everything, so review is only as independent as the checks and the agent reviews that support it.
- Releases are manual by design.
