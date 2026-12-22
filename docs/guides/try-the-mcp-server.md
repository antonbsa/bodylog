# Try The MCP Server

Use this page to connect an MCP client to your local server and call its tools. For what the server offers see the [API contract](../reference/api-contract.md#mcp) and [Agent access](../architecture/agent-access.md).

## Prerequisites

- The app runs locally and you are signed in ([Run locally](run-locally.md)).
- A personal API token: create one in Settings > AI agents and copy it, since it is shown once.

## Steps

1. Start the MCP Inspector.

   ```sh
   npx @modelcontextprotocol/inspector
   ```

2. Connect with the **Streamable HTTP** transport to `http://localhost:5173/mcp`, and add the header `Authorization: Bearer <token>`.
3. Open the Tools, Resources and Prompts tabs, and run `list_measurements`.

To use curl instead, send `Accept: application/json, text/event-stream` and your own `User-Agent`, and expect each reply as an SSE `data:` frame.

## Check

The Tools tab lists `list_measurements`, `list_goals` and `list_water_totals`, and running `list_measurements` returns the seeded measurements.

## When It Fails

| Symptom                                       | Cause                                                     | Fix                                                                 |
| --------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------- |
| 401 `API_TOKEN_INVALID`                       | The header is missing, or the token is unknown or revoked | Send `Authorization: Bearer <token>`; create a new token if needed. |
| An SDK error about the `Accept` header        | The SDK rejects a request lacking either media type       | Send `Accept: application/json, text/event-stream`.                 |
| 405                                           | A method other than `POST` on `/mcp`                      | Use `POST`.                                                         |
| 403 `error code: 1010` against a deployed URL | Cloudflare blocks the default `urllib` `User-Agent`       | Send any custom `User-Agent`, such as `my-client/1.0`.              |
