import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// @ts-expect-error The script is plain JavaScript.
import { checkCatalogs } from "../../infra/scripts/check-i18n.mjs"

const script = new URL("../../infra/scripts/check-i18n.mjs", import.meta.url)
  .pathname

const en = {
  greeting: "Hello {name}",
  items_one: "{count} item",
  items_other: "{count} items",
}

const check = checkCatalogs as (
  catalogs: Record<string, Record<string, string>>,
) => string[]

describe("checkCatalogs", () => {
  it("accepts catalogs with the same keys and params", () => {
    expect(
      check({
        en,
        es: {
          greeting: "Hola {name}",
          items_one: "{count} elemento",
          items_other: "{count} elementos",
        },
      }),
    ).toEqual([])
  })

  it("reports a key a translation lacks", () => {
    expect(
      check({
        en,
        "pt-BR": { greeting: "Olá {name}", items_one: "{count} item" },
      }),
    ).toEqual(['pt-BR: missing key "items_other"'])
  })

  it("reports a key en.json lacks", () => {
    expect(
      check({
        en,
        es: { ...en, extra: "Sobra" },
      }),
    ).toEqual(['es: unknown key "extra" (not in en)'])
  })

  it("reports an empty value", () => {
    expect(check({ en, es: { ...en, greeting: " " } })).toEqual([
      'es: empty value for "greeting"',
    ])
  })

  it("reports a different set of params, in either direction", () => {
    expect(
      check({
        en,
        es: { ...en, greeting: "Hola", items_one: "{count} {unit}" },
      }),
    ).toEqual([
      'es: "greeting" has params {}, en has {name}',
      'es: "items_one" has params {count, unit}, en has {count}',
    ])
  })

  it("accepts the same params in another order or repeated", () => {
    expect(check({ en: { a: "{x} {y}" }, es: { a: "{y} {x} {y}" } })).toEqual(
      [],
    )
  })
})

describe("check-i18n command", () => {
  function run(catalogs: Record<string, unknown>) {
    const dir = mkdtempSync(join(tmpdir(), "check-i18n-"))

    try {
      for (const [language, catalog] of Object.entries(catalogs)) {
        writeFileSync(join(dir, `${language}.json`), JSON.stringify(catalog))
      }

      return spawnSync(process.execPath, [script, dir], { encoding: "utf8" })
    } finally {
      rmSync(dir, { force: true, recursive: true })
    }
  }

  it("exits 1 and names the problem when a key is missing", () => {
    const result = run({ en, es: { greeting: "Hola {name}" } })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('es: missing key "items_one"')
  })

  it("exits 0 when the catalogs match", () => {
    expect(run({ en, es: en }).status).toBe(0)
  })

  it("passes on the real catalogs", () => {
    expect(
      spawnSync(process.execPath, [script], { encoding: "utf8" }).status,
    ).toBe(0)
  })
})
