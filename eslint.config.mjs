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

const ASCII_ELLIPSIS = [
  {
    selector: "Literal[value=/\\.\\.\\.$/]",
    message: 'User-visible text ends in "…", never "...".',
  },
  {
    selector: "TemplateElement[value.raw=/\\.\\.\\.$/]",
    message: 'User-visible text ends in "…", never "...".',
  },
]

// Vite's dev optimizer pre-bundles a whole barrel (MBs over the LAN); the build tree-shakes it.
const WEB_BARREL_IMPORTS = [
  {
    name: "@phosphor-icons/react",
    message: 'Import each icon from "@phosphor-icons/react/dist/csr/<Icon>".',
  },
  {
    name: "react-day-picker/locale",
    message: 'Import the locale from "react-day-picker/locale/pt-BR".',
  },
]
// Selectors every api file gets, repositories included.
const API_SYNTAX = [...ASCII_ELLIPSIS]
const SHARED_CODE_MESSAGE =
  "Each app imports only its own src/ plus root domain/ and contracts/."
const NO_API_SRC_IMPORT = {
  group: ["**/api/src/**"],
  message: SHARED_CODE_MESSAGE,
}
// zod stays out of the web bundle: web erases its contracts imports, so only type imports pass.
const WEB_CONTRACTS_TYPE_ONLY = {
  group: ["**/contracts/**"],
  message:
    "apps/web imports contracts type-only, so zod stays out of the bundle.",
  allowTypeImports: true,
}
const NO_SQL_OUTSIDE_REPOSITORIES = {
  // SQL stays behind repositories so the planned move to Postgres touches only them.
  selector: "CallExpression[callee.property.name='prepare']",
  message: "SQL goes in src/db/repositories/, never in a route or service.",
}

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
    files: ["apps/web/src/**"],
    rules: {
      "no-restricted-imports": "off",
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: WEB_BARREL_IMPORTS,
          patterns: [NO_API_SRC_IMPORT, WEB_CONTRACTS_TYPE_ONLY],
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
        ...ASCII_ELLIPSIS,
      ],
      "no-restricted-globals": [
        "error",
        {
          name: "fetch",
          message:
            "HTTP calls live in src/api/<resource>.ts on top of api() from api/client.ts.",
        },
      ],
    },
  },
  {
    files: ["apps/web/src/api/**"],
    rules: { "no-restricted-globals": "off" },
  },
  {
    // tests/tsconfig.json compiles src/utils for the web unit tests without the `@/` alias.
    files: ["apps/web/src/utils/**"],
    rules: {
      "no-restricted-imports": "off",
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: WEB_BARREL_IMPORTS,
          patterns: [
            NO_API_SRC_IMPORT,
            WEB_CONTRACTS_TYPE_ONLY,
            {
              group: ["@/*"],
              message: "src/utils imports stay relative.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/api/src/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["**/web/src/**"], message: SHARED_CODE_MESSAGE },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        NO_SQL_OUTSIDE_REPOSITORIES,
        ...API_SYNTAX,
      ],
    },
  },
  {
    files: ["apps/api/src/db/repositories/**"],
    rules: { "no-restricted-syntax": ["error", ...API_SYNTAX] },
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
