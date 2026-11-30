import path from "node:path"
import { fileURLToPath } from "node:url"
import js from "@eslint/js"
import { FlatCompat } from "@eslint/eslintrc"

import prettierConfig from "./prettier.config.mjs"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all,
})

// A Tailwind arbitrary value at a class-token boundary: `p-[13px]`, `bg-primary/[0.5]`, `[mask-type:luminance]`.
// Bracketed variants (`data-[state=open]:`) are followed by `:`, so the lookahead lets them through. `\x2f` is a slash, which esquery's regex syntax can't hold.
const ARBITRARY_VALUE =
  "(^|[\\s:])(-?[a-z][\\w-]*-\\[[^\\]\\s]*\\]|-?[a-z][\\w-]*\\x2f\\[[^\\]\\s]*\\]|\\[[a-z-]+:[^\\]\\s]+\\])(\\x2f[\\w.]+)?(?=\\s|$)"
const ARBITRARY_VALUE_MESSAGE =
  "Arbitrary Tailwind values bypass the ADR 0051 scale: use a scale utility, or name the value in src/styles/tokens.css."

export default [
  {
    ignores: [
      ".agents/**",
      ".e2e-state/**",
      "**/dist/**",
      "coverage/**",
      "node_modules/**",
      "**/playwright-report/**",
      "**/test-results/**",
      ".wrangler/**",
      "apps/api/.wrangler/**",
    ],
  },
  ...compat.extends("@rocketseat/eslint-config/react"),
  {
    rules: {
      "prettier/prettier": ["error", prettierConfig],
    },
  },
  {
    // Vite's dev optimizer pre-bundles a whole barrel (MBs over the LAN); the build tree-shakes it.
    files: ["apps/web/src/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@phosphor-icons/react",
              message:
                'Import each icon from "@phosphor-icons/react/dist/csr/<Icon>".',
            },
            {
              name: "react-day-picker/locale",
              message:
                'Import the locale from "react-day-picker/locale/pt-BR".',
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: `Literal[value=/${ARBITRARY_VALUE}/]`,
          message: ARBITRARY_VALUE_MESSAGE,
        },
        {
          selector: `TemplateElement[value.raw=/${ARBITRARY_VALUE}/]`,
          message: ARBITRARY_VALUE_MESSAGE,
        },
      ],
    },
  },
  {
    files: ["tests/e2e/**/*.spec.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@playwright/test",
              message:
                "Import from ./fixtures, which answers unmocked /api calls.",
            },
          ],
        },
      ],
    },
  },
]
