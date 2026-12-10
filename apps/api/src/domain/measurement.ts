import {
  calculateDerivedValues,
  type DerivedMeasurementValues,
} from "../../../../domain/measurement"
import type { JointPain } from "../../../../contracts/measurements"

export type MeasurementFields = {
  id: string
  date: string
  weightKg: number
  bodyFatPercentage: number | null
  musclePercentage: number | null
  restingMetabolismKcal: number | null
  waistCm: number | null
  sleepHours: number | null
  disposition: number | null
  energy: number | null
  alcohol: number | null
  offProtocol: true | null
  sick: true | null
  jointPain: JointPain
  notes: string | null
  createdAt: string
  updatedAt: string
}

/**
 * Domain entity for a single date's body metrics. Height belongs to the
 * user, not the record, so derived values are computed on demand from a
 * height passed by the caller rather than stored on the instance.
 */
export class Measurement {
  readonly id: string
  readonly date: string
  readonly weightKg: number
  readonly bodyFatPercentage: number | null
  readonly musclePercentage: number | null
  readonly restingMetabolismKcal: number | null
  readonly waistCm: number | null
  readonly sleepHours: number | null
  readonly disposition: number | null
  readonly energy: number | null
  readonly alcohol: number | null
  readonly offProtocol: true | null
  readonly sick: true | null
  readonly jointPain: JointPain
  readonly notes: string | null
  readonly createdAt: string
  readonly updatedAt: string

  constructor(fields: MeasurementFields) {
    this.id = fields.id
    this.date = fields.date
    this.weightKg = fields.weightKg
    this.bodyFatPercentage = fields.bodyFatPercentage
    this.musclePercentage = fields.musclePercentage
    this.restingMetabolismKcal = fields.restingMetabolismKcal
    this.waistCm = fields.waistCm
    this.sleepHours = fields.sleepHours
    this.disposition = fields.disposition
    this.energy = fields.energy
    this.alcohol = fields.alcohol
    this.offProtocol = fields.offProtocol
    this.sick = fields.sick
    this.jointPain = fields.jointPain
    this.notes = fields.notes
    this.createdAt = fields.createdAt
    this.updatedAt = fields.updatedAt
  }

  getDerivedValues(heightCm: number | null): DerivedMeasurementValues {
    return calculateDerivedValues(this, heightCm)
  }

  toJSON(): MeasurementFields {
    return {
      id: this.id,
      date: this.date,
      weightKg: this.weightKg,
      bodyFatPercentage: this.bodyFatPercentage,
      musclePercentage: this.musclePercentage,
      restingMetabolismKcal: this.restingMetabolismKcal,
      waistCm: this.waistCm,
      sleepHours: this.sleepHours,
      disposition: this.disposition,
      energy: this.energy,
      alcohol: this.alcohol,
      offProtocol: this.offProtocol,
      sick: this.sick,
      jointPain: this.jointPain,
      notes: this.notes,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    }
  }
}
