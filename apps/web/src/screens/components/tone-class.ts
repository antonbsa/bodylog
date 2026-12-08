import type { GoalTone } from "../../utils/goal-tone"

/** A tinted pill: the weekly chips and the Início status. */
export const toneBadgeClass: Record<GoalTone, string> = {
  away: "bg-warning-muted text-warning",
  neutral: "bg-muted text-muted-foreground",
  toward: "bg-success-muted text-success",
}

/** Text or an icon alone. */
export const toneTextClass: Record<GoalTone, string> = {
  away: "text-warning",
  neutral: "text-muted-foreground",
  toward: "text-success",
}

/** A solid fill: track fills and dots. */
export const toneFillClass: Record<GoalTone, string> = {
  away: "bg-warning",
  neutral: "bg-muted-foreground",
  toward: "bg-success",
}
