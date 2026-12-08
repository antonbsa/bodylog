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

/** The pain level of one joint over the last 24 hours; 0 is "no pain" and a joint without a level is not recorded. */
export const JOINT_PAIN_LIMIT = { max: 5, min: 0 } as const

/** The joints without duplicates, in catalog order. */
export function normalizeTrackedJoints(
  joints: readonly JointKey[],
): JointKey[] {
  return JOINT_KEYS.filter((joint) => joints.includes(joint))
}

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
