import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// The named sizes from styles/tokens.css, so twMerge knows `w-field` and `h-control` replace `w-full` and `h-10`-style utilities.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      container: [
        "switch",
        "dialog",
        "dialog-wide",
        "sheet",
        "form",
        "field",
        "field-sm",
      ],
      spacing: ["control", "tap", "icon"],
    },
  },
})

/** Joins class names and resolves conflicting Tailwind utilities (the last one wins). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
