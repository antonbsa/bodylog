import { resolveLanguage, LANGUAGES } from "../../domain/language"
import { DAILY_REMINDER_FALLBACK_BODY } from "../../domain/reminder"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { createTranslator, translate } from "../../domain/messages"
import { LANGUAGE_NAMES } from "../../apps/web/src/lib/language"

describe("resolveLanguage", () => {
  it("prefers the stored language over the device's", () => {
    expect(resolveLanguage("es", "pt-BR")).toBe("es")
    expect(resolveLanguage("en", "pt-BR")).toBe("en")
  })

  it.each([
    ["pt-PT", "pt-BR"],
    ["pt-BR", "pt-BR"],
    ["pt", "pt-BR"],
    ["es-MX", "es"],
    ["ES", "es"],
    ["fr-FR", "en"],
    ["en-US", "en"],
    ["", "en"],
    [undefined, "en"],
  ])(
    "maps the device language %s to %s when nothing is stored",
    (device, expected) => {
      expect(resolveLanguage(null, device)).toBe(expected)
    },
  )

  it("ignores a stored value that is not a supported language", () => {
    expect(resolveLanguage("fr", "es-MX")).toBe("es")
    expect(resolveLanguage("pt-br", undefined)).toBe("en")
  })
})

describe("translate", () => {
  it("returns the message in the requested language", () => {
    expect(translate("en", "settings.title")).toBe("Settings")
    expect(translate("pt-BR", "settings.title")).toBe("Ajustes")
    expect(translate("es", "settings.title")).toBe("Ajustes")
  })
})

describe("service worker fallback", () => {
  it.each(LANGUAGES)(
    "matches the daily reminder's message in %s",
    (language) => {
      expect(DAILY_REMINDER_FALLBACK_BODY[language]).toBe(
        translate(language, "notification.daily.body"),
      )
    },
  )
})

describe("Spanish catalog", () => {
  const read = (file: string): Record<string, string> =>
    JSON.parse(readFileSync(`domain/locales/${file}.json`, "utf8"))

  // Words spelled the same in Spanish, or technical values kept as the CSV headers.
  const SAME_AS_ENGLISH = new Set([
    "settings.fields.field.alcohol",
    "settings.csvFormat.requiredDate",
    "settings.csvFormat.requiredWeight",
    "settings.import.result",
    "settings.import.resultWithSkipped",
    "settings.tokens.count_one",
    "settings.tokens.count_other",
    "settings.tokens.tokenLabel",
    "week.day.sat",
    "overview.target.reach",
    "water.container",
  ])

  it("translates every key instead of mirroring English", () => {
    const en = read("en")
    const es = read("es")
    const untranslated = Object.keys(en).filter(
      (key) => es[key] === en[key] && !SAME_AS_ENGLISH.has(key),
    )

    expect(untranslated).toEqual([])
  })
})

describe("createTranslator", () => {
  const t = createTranslator({
    en: { greeting: "Hello {name}", only: "Only in English" },
    "pt-BR": { greeting: "Olá {name}" },
    es: {},
  })

  it("returns the language's own message", () => {
    expect(t("pt-BR", "greeting", { name: "Ana" })).toBe("Olá Ana")
  })

  it("falls back to English for a key the catalog lacks", () => {
    expect(t("pt-BR", "only")).toBe("Only in English")
    expect(t("es", "greeting", { name: "Ana" })).toBe("Hello Ana")
  })

  it("substitutes every occurrence, numbers included, and keeps unknown placeholders", () => {
    const counted = createTranslator({
      en: { line: "{n} of {n} for {who} {missing}" },
      "pt-BR": {},
      es: {},
    })

    expect(counted("en", "line", { n: 3, who: "Ana" })).toBe(
      "3 of 3 for Ana {missing}",
    )
  })
})

describe("catalogs", () => {
  const catalog = (name: string) =>
    JSON.parse(
      readFileSync(
        new URL(`../../domain/locales/${name}.json`, import.meta.url),
        "utf8",
      ),
    ) as Record<string, string>
  const en = catalog("en")

  it("give every English key a non-empty pt-BR and es message", () => {
    for (const language of ["pt-BR", "es"]) {
      const messages = catalog(language)

      for (const key of Object.keys(en)) {
        expect(messages[key], `${language} ${key}`).toBeTruthy()
      }
    }
  })

  it("have plural keys in pairs", () => {
    const keys = Object.keys(en)

    for (const key of keys.filter((key) => key.endsWith("_one"))) {
      expect(keys).toContain(key.replace(/_one$/, "_other"))
    }
  })
})

describe("translate plurals", () => {
  const dates = (language: "en" | "pt-BR", count: number) =>
    translate(language, "settings.import.dates", { count })

  it("follows the CLDR rule of en: 1 is singular, 0 and 2 are plural", () => {
    expect(dates("en", 1)).toBe("1 date")
    expect(dates("en", 0)).toBe("0 dates")
    expect(dates("en", 2)).toBe("2 dates")
  })

  it("follows the CLDR rule of pt-BR: 0 and 1 are singular, 2 is plural", () => {
    expect(dates("pt-BR", 0)).toBe("0 data")
    expect(dates("pt-BR", 1)).toBe("1 data")
    expect(dates("pt-BR", 2)).toBe("2 datas")
  })
})

describe("LANGUAGE_NAMES", () => {
  it("names every supported language in itself", () => {
    expect(Object.keys(LANGUAGE_NAMES).sort()).toEqual([...LANGUAGES].sort())
    expect(LANGUAGE_NAMES).toEqual({
      en: "English",
      "pt-BR": "Português (Brasil)",
      es: "Español",
    })
  })
})
