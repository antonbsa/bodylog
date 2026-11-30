import { app } from "./app"
import { runDailyReminder } from "./features/reminders/daily-reminder"
import type { AppBindings } from "./types"

export default {
  fetch: app.fetch,
  scheduled(controller, env, ctx) {
    ctx.waitUntil(runDailyReminder(env, new Date(controller.scheduledTime)))
  },
} satisfies ExportedHandler<AppBindings>
