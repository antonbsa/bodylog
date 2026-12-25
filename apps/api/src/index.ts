import { app } from "./app"
import { runDailyReminder } from "./features/reminders/daily-reminder"
import { runWaterReminder } from "./features/reminders/water-reminder"
import { runWeeklySummary } from "./features/reminders/weekly-summary"
import type { AppBindings } from "./types"

export default {
  fetch: app.fetch,
  scheduled(controller, env, ctx) {
    const now = new Date(controller.scheduledTime)

    ctx.waitUntil(runDailyReminder(env, now))
    ctx.waitUntil(runWaterReminder(env, now))
    ctx.waitUntil(runWeeklySummary(env, now))
  },
} satisfies ExportedHandler<AppBindings>
