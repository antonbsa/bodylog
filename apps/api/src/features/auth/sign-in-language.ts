import { Language } from "../../../../../contracts/auth"

/** The language the web resolved for the device, for a new account; English when absent or not one of ours. */
export function parseSignInLanguage(value: string | undefined): Language {
  const parsed = Language.safeParse(value)

  return parsed.success ? parsed.data : "en"
}
