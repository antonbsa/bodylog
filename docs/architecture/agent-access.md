# Agent Access

How an AI agent or script reads an account's data without a browser session. Part of the [architecture overview](overview.md).

## Responsibility

Let a user hand an external client read-only access to their own measurements, goals and daily water totals, and let them take it back. There are two doors, the collector routes for scripts and the MCP server for chat clients, and one kind of credential for both.

## How It Works

- **Personal tokens.** In Settings a user creates a named token, shown once; only its SHA-256 and its last four characters are stored. A user holds at most three, with unique names. Creating and revoking need a browser session: a token can never manage tokens.
- **One guard.** Both doors accept only `Authorization: Bearer <token>`. The token's hash finds its row, which gives the account and records when it was last used. A missing, malformed, unknown or revoked token gets the same 401, so the response never says which case it was ([ADR 0047](../decisions/0047-read-only-collector-endpoint-authorized-by-personal-tokens.md)).
- **Collector routes.** JSON listings, optionally between two dates, oldest first: the account's measurements, with an explicit field list so the contract changes only on purpose, and its water total per date ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)). Only totals leave the app, never single logs or containers, and they do so even with Water off.
- **MCP server.** Served over Streamable HTTP on the same Worker, stateless: each request builds a fresh server for the token's account, with no session store. It offers tools that list measurements and water totals, each backed by the same function as its collector route so both return the same data, a tool that lists goals, plus the CSV format description as a resource and a prompt that converts a spreadsheet ([ADR 0048](../decisions/0048-read-only-mcp-server-authorized-by-personal-tokens.md)).
- **Separation from the session.** The session cookie does not authorize either door, and a token authorizes no other route, so export, import, writes and token management stay behind the session.

```mermaid
sequenceDiagram
    participant G as Agent
    participant W as Worker
    participant D as D1
    G->>W: Request with a bearer token
    W->>D: Finds the token by its hash and stamps its last use
    alt unknown, malformed or revoked
        W-->>G: 401, the same for every case
    else valid
        W->>D: Reads the token owner's data
        W-->>G: JSON, or an MCP result
    end
```

## Failure Modes

| Failure                                       | What handles it                                                                                            |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| A leaked token                                | The owner revokes it in Settings and it stops on the next request; the other tokens keep working           |
| An invalid date filter                        | The collector answers a validation error; the MCP tool returns an error result instead of a protocol error |
| A client that sends a wrong or missing header | A 401 before any MCP handling                                                                              |

## Known Limits

- A token has no scopes or expiry, and anyone holding it reads every measurement, goal and daily water total of its owner.
- Nothing writes: a tool that writes, or a second kind of token, is a separate decision.
- There is no OAuth for MCP, so on a shared Claude.ai workspace every member of the connector reads the account whose token the owner set ([ADR 0048](../decisions/0048-read-only-mcp-server-authorized-by-personal-tokens.md)).
- The collector routes return the whole range without pagination.
