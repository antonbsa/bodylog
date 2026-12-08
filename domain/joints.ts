import type { JointKey } from "../types/measurements"

/** pt-BR label of each joint, listed head to toe with left before right (ADR 0058); the key order is the order screens and files list joints in. */
export const JOINT_LABELS: Record<JointKey, string> = {
  neck: "Pescoço",
  shoulderLeft: "Ombro esquerdo",
  shoulderRight: "Ombro direito",
  elbowLeft: "Cotovelo esquerdo",
  elbowRight: "Cotovelo direito",
  wristLeft: "Punho esquerdo",
  wristRight: "Punho direito",
  lowerBack: "Lombar",
  hipLeft: "Quadril esquerdo",
  hipRight: "Quadril direito",
  kneeLeft: "Joelho esquerdo",
  kneeRight: "Joelho direito",
  ankleLeft: "Tornozelo esquerdo",
  ankleRight: "Tornozelo direito",
}

export const JOINT_KEYS = Object.keys(JOINT_LABELS) as JointKey[]

/** The pain level of one joint over the last 24 hours; a joint without pain has no level, so there is no 0 (ADR 0058). */
export const JOINT_PAIN_LIMIT = { max: 5, min: 1 } as const

export function isJointKey(value: unknown): value is JointKey {
  return typeof value === "string" && Object.hasOwn(JOINT_LABELS, value)
}

export function isJointPainLevel(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= JOINT_PAIN_LIMIT.min &&
    value <= JOINT_PAIN_LIMIT.max
  )
}

/** Key of a joint's metric on Início and Tendências, which list it beside the scalar metrics. */
export type JointMetricKey = `jointPain:${JointKey}`

export function jointMetricKey(joint: JointKey): JointMetricKey {
  return `jointPain:${joint}`
}

export function jointOfMetricKey(key: string): JointKey | null {
  const joint = key.startsWith("jointPain:")
    ? key.slice("jointPain:".length)
    : null

  return isJointKey(joint) ? joint : null
}
