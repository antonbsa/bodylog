#!/usr/bin/env node
/**
 * Fails if a translated catalog lacks a key of en.json, has one en.json lacks,
 * has an empty value or uses a different set of `{param}` placeholders than
 * en.json (ADR 0056).
 *
 * Usage: node infra/scripts/check-i18n.mjs [locales-dir]
 */

import { readdirSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const SOURCE = "en"
const DEFAULT_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../apps/web/src/locales",
)

/** The sorted, distinct `{param}` names of a message. */
function paramsOf(message) {
  return [...new Set([...message.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))]
    .sort()
    .join(", ")
}

/**
 * Compares every catalog with the English one and returns one line per problem.
 * @param {Record<string, Record<string, string>>} catalogs by language, with `en`
 * @returns {string[]}
 */
export function checkCatalogs(catalogs) {
  const source = catalogs[SOURCE]
  const problems = []

  for (const [language, catalog] of Object.entries(catalogs)) {
    if (language === SOURCE) {
      continue
    }

    for (const key of Object.keys(source)) {
      if (!Object.hasOwn(catalog, key)) {
        problems.push(`${language}: missing key "${key}"`)
      }
    }

    for (const [key, message] of Object.entries(catalog)) {
      if (!Object.hasOwn(source, key)) {
        problems.push(`${language}: unknown key "${key}" (not in ${SOURCE})`)
      } else if (message.trim() === "") {
        problems.push(`${language}: empty value for "${key}"`)
      } else if (paramsOf(message) !== paramsOf(source[key])) {
        problems.push(
          `${language}: "${key}" has params {${paramsOf(message)}}, ${SOURCE} has {${paramsOf(source[key])}}`,
        )
      }
    }
  }

  return problems
}

function readCatalogs(dir) {
  return Object.fromEntries(
    readdirSync(dir)
      .filter((file) => file.endsWith(".json"))
      .map((file) => [
        file.slice(0, -".json".length),
        JSON.parse(readFileSync(join(dir, file), "utf8")),
      ]),
  )
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const problems = checkCatalogs(readCatalogs(process.argv[2] ?? DEFAULT_DIR))

  if (problems.length > 0) {
    console.error(`check-i18n: ${problems.length} problem(s)\n`)
    console.error(problems.join("\n"))
    process.exit(1)
  }

  console.log("check-i18n: every catalog matches en.json")
}
