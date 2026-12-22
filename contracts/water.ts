import * as z from "zod"

import {
  WATER_CONTAINER_MAX_ML,
  WATER_CONTAINER_MIN_ML,
  WATER_CONTAINER_NAME_MAX_LENGTH,
  WATER_LOG_MAX_ML,
  WATER_LOG_MIN_ML,
} from "../domain/water"

const ContainerName = z
  .string()
  .trim()
  .min(1)
  .max(WATER_CONTAINER_NAME_MAX_LENGTH)
const CapacityMl = z
  .number()
  .int()
  .min(WATER_CONTAINER_MIN_ML)
  .max(WATER_CONTAINER_MAX_ML)

/** A named drink size; exactly one of a user's containers is the default. */
export const WaterContainer = z.strictObject({
  id: z.string(),
  name: z.string(),
  capacityMl: z.number(),
  isDefault: z.boolean(),
})
export type WaterContainer = z.infer<typeof WaterContainer>

/** Body of `POST /api/water/containers`. */
export const WaterContainerInput = z.strictObject({
  name: ContainerName,
  capacityMl: CapacityMl,
})
export type WaterContainerInput = z.infer<typeof WaterContainerInput>

/** Body of `PATCH /api/water/containers/:id`: at least one field. */
export const WaterContainerUpdate = z
  .strictObject({
    name: ContainerName.optional(),
    capacityMl: CapacityMl.optional(),
  })
  .refine((update) => Object.keys(update).length > 0)
export type WaterContainerUpdate = z.infer<typeof WaterContainerUpdate>

/** Response of `GET /api/water/containers`: the default first, then by capacity. */
export const WaterContainerListResponse = z.strictObject({
  items: z.array(WaterContainer),
})
export type WaterContainerListResponse = z.infer<
  typeof WaterContainerListResponse
>

/** Response of `POST` and `PATCH` on a container. */
export const WaterContainerResponse = z.strictObject({
  container: WaterContainer,
})
export type WaterContainerResponse = z.infer<typeof WaterContainerResponse>

/** Body of `PUT /api/water/logs/:id`; the id is made by the client. A negative amount removes water from the day's total. */
export const WaterLogInput = z.strictObject({
  amountMl: z
    .number()
    .int()
    .refine(
      (amount) =>
        Math.abs(amount) >= WATER_LOG_MIN_ML &&
        Math.abs(amount) <= WATER_LOG_MAX_ML,
    ),
  /** The device's ISO 8601 UTC instant. */
  loggedAt: z.iso.datetime(),
})
export type WaterLogInput = z.infer<typeof WaterLogInput>

/** `date` is the `YYYY-MM-DD` it was in the account's time zone when the log was written. */
export const WaterLog = z.strictObject({
  id: z.string(),
  amountMl: z.number(),
  loggedAt: z.string(),
  date: z.string(),
})
export type WaterLog = z.infer<typeof WaterLog>

/** Response of `PUT` on a log. */
export const WaterLogResponse = z.strictObject({ log: WaterLog })
export type WaterLogResponse = z.infer<typeof WaterLogResponse>

/** Response of `GET /api/water/today`: the logs of the account's local date, oldest first, and their sum. */
export const WaterTodayResponse = z.strictObject({
  date: z.string(),
  totalMl: z.number(),
  logs: z.array(WaterLog),
})
export type WaterTodayResponse = z.infer<typeof WaterTodayResponse>

/** Response of `GET /api/collector/water` and the MCP tool `list_water_totals`: one item per date with a log, oldest first. */
export const CollectorWaterResponse = z.strictObject({
  count: z.number(),
  filters: z.strictObject({
    from: z.string().nullable(),
    to: z.string().nullable(),
  }),
  items: z.array(z.strictObject({ date: z.string(), totalMl: z.number() })),
})
export type CollectorWaterResponse = z.infer<typeof CollectorWaterResponse>
