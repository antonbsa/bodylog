import { describe, expect, it } from "vitest"

import {
  createTranslator,
  resolveLanguage,
  translate,
} from "../../apps/web/src/lib/language"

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
    expect(translate("es", "settings.title")).toBe("Settings")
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
