# See Loading States

Use this page to make spinners and skeletons visible: the local API answers too fast to notice them.

## Prerequisites

- The app runs locally ([Run locally](run-locally.md)).

## Steps

1. Start the servers with `API_THROTTLE_MS` set to a number of milliseconds. It delays every `/api` call.

   ```sh
   API_THROTTLE_MS=1500 npm run dev
   ```

2. To keep it across restarts, put `API_THROTTLE_MS=1500` in `.env.local` (in a worktree `.env.local` is not shared, so the inline form is quicker). Never put it in `.env.development`: Vite gives that file precedence over `.env.local`, so it would silently override your value.

## Check

Reloading a screen shows its loading state for about the delay you set. Unset or `0` turns the delay off.

## When It Fails

| Symptom                              | Cause                                                           | Fix                                                                                                                             |
| ------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| No delay                             | The value is `0`, not a number, or is set in `.env.development` | Use the inline form or `.env.local`, with a positive number.                                                                    |
| Calls to `:8787` directly are fast   | The throttle applies only to calls through the Vite dev server  | Browse through `http://localhost:5173`.                                                                                         |
| Data shows at once, with no skeleton | The query is persisted on the device                            | In DevTools, under Application > IndexedDB > `keyval-store` > `keyval`, delete only the `weekilo-query-cache` key, then reload. |
