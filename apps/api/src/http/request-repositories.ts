import { ApiTokenRepository } from "../db/repositories/api-tokens"
import { GoalRepository } from "../db/repositories/goals"
import { MeasurementRepository } from "../db/repositories/measurements"
import { PushSubscriptionRepository } from "../db/repositories/push-subscriptions"
import { UserRepository } from "../db/repositories/users"

/** The repositories one authenticated request uses; the first three are scoped to its user. */
export type RequestRepositories = {
  measurements: MeasurementRepository
  goals: GoalRepository
  apiTokens: ApiTokenRepository
  users: UserRepository
  pushSubscriptions: PushSubscriptionRepository
}

export function createRequestRepositories(
  db: D1Database,
  userId: string,
): RequestRepositories {
  return {
    measurements: new MeasurementRepository(db, userId),
    goals: new GoalRepository(db, userId),
    apiTokens: new ApiTokenRepository(db, userId),
    users: new UserRepository(db),
    pushSubscriptions: new PushSubscriptionRepository(db),
  }
}
