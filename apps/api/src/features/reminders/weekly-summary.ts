import { addDays } from "../../../../../domain/date"
import { sevenDayAverage } from "../../../../../domain/goal"
import { goalProgress } from "../../../../../domain/goal-progress"
import { WEEKLY_SUMMARY_TIME } from "../../../../../domain/reminder"
import {
  getPreviousWeekRange,
  getWeekRange,
} from "../../../../../domain/week-range"
import { describeError } from "../../db/describe-error"
import { GoalRepository } from "../../db/repositories/goals"
import { MeasurementRepository } from "../../db/repositories/measurements"
import {
  PushSubscriptionRepository,
  type WeeklySummaryCandidate,
} from "../../db/repositories/push-subscriptions"
import { userToday } from "../../http/user-settings"
import type { AppBindings } from "../../types"
import { isReminderDue } from "./due"
import {
  type ReminderDeps,
  reminderDeps,
  sendToDevices,
} from "./send-to-devices"
import { weeklySummaryPayload } from "./weekly-summary-notification"

const JOB = "weekly-summary"
const UTC_MONDAY = 1

/** On Sunday evening, local time, sends the week's goal progress to its devices with the summary on (ADR 0072). */
export async function runWeeklySummary(
  env: AppBindings,
  now: Date,
  deps: ReminderDeps = {},
): Promise<void> {
  // It is Sunday evening somewhere only on Sunday and Monday in UTC, so the other days cost no query.
  if (now.getUTCDay() > UTC_MONDAY) {
    return
  }

  const resolved = reminderDeps(env, deps)
  const subscriptions = new PushSubscriptionRepository(env.DB)

  for (const candidate of await subscriptions.listWeeklySummaryCandidates()) {
    // One user's failure never stops the others.
    try {
      await sendSummary(candidate)
    } catch (error) {
      resolved.log({
        error: describeError(error),
        job: JOB,
        userId: candidate.userId,
      })
    }
  }

  async function sendSummary(candidate: WeeklySummaryCandidate) {
    const { language, lengthUnit, timeZone, userId, weightUnit } = candidate
    const today = userToday(timeZone, now)
    const week = getWeekRange(today)

    if (
      today !== week.weekEndDate ||
      !isReminderDue(timeZone, WEEKLY_SUMMARY_TIME, now)
    ) {
      return
    }

    const goal = await new GoalRepository(env.DB, userId).getActive()

    if (!goal) {
      return
    }

    const records = await new MeasurementRepository(env.DB, userId).list({
      from: getPreviousWeekRange(week.weekStartDate).weekStartDate,
      to: today,
    })
    // The 7 days ending on Sunday are the week itself.
    const progress = goalProgress(records, goal, today)

    if (progress.weight.current === null) {
      return
    }

    await sendToDevices({
      deps: resolved,
      devices: candidate.devices,
      job: JOB,
      payload: weeklySummaryPayload({
        language,
        previousWeightKg: sevenDayAverage(records, addDays(today, -7)).weightKg,
        progress,
        units: { length: lengthUnit, weight: weightUnit },
        week,
      }),
      subscriptions,
      userId,
    })
  }
}
