import path from "node:path"
import { fileURLToPath } from "node:url"
import js from "@eslint/js"
import { FlatCompat } from "@eslint/eslintrc"
import betterTailwindcss from "eslint-plugin-better-tailwindcss"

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

// Besides the plugin's defaults (`className`, `cn`, `cva`): props and constants whose name ends in "Class", tables of classes, and react-day-picker's `classNames`.
const CLASS_SELECTORS = {
  extends: [
    {
      kind: "attribute",
      name: "^(classNames|.*Class)$",
      match: [{ type: "strings" }, { type: "objectValues" }],
    },
    {
      kind: "variable",
      name: "^(.*Class|GRID_COLUMNS)$",
      match: [{ type: "strings" }, { type: "objectValues" }],
    },
  ],
}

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
    message:
      'Import each locale from its own path: "react-day-picker/locale/en-US", "react-day-picker/locale/es" or "react-day-picker/locale/pt-BR".',
  },
]
const WEB_SYNTAX = [
  {
    selector: `Literal[value=/${ARBITRARY_VALUE}/]`,
    message: ARBITRARY_VALUE_MESSAGE,
  },
  {
    selector: `TemplateElement[value.raw=/${ARBITRARY_VALUE}/]`,
    message: ARBITRARY_VALUE_MESSAGE,
  },
  ...ASCII_ELLIPSIS,
  {
    selector: "MemberExpression[property.name='randomUUID']",
    message:
      "crypto.randomUUID is undefined over plain HTTP (dev:lan on a phone): use newUuid() from @/lib/uuid.",
  },
]
const NO_RAW_BUTTON_IN_ROUTES = {
  selector: "JSXOpeningElement[name.name='button']",
  message:
    "Routes use a shared button (SettingsRow, Button, IconButton, OptionRow); docs/product/design-system.md says which. An exception is disabled in place with its reason.",
}
// Selectors every api file gets.
const API_SYNTAX = [
  ...ASCII_ELLIPSIS,
  {
    selector:
      "CallExpression[callee.property.name='json'][arguments.1.value>=400]",
    message:
      "Throw an AppError subclass from infra/errors.ts; handleAppError builds the failure body.",
  },
]
// Only code with no request user (or no request) builds repositories; the rest reads c.get("repositories").
const NO_REPOSITORY_CONSTRUCTION = {
  selector: "NewExpression[callee.name=/Repository$/]",
  message:
    'Read repositories from c.get("repositories"); only http/request-repositories.ts and code with no request user construct them.',
}
const REPOSITORY_CONSTRUCTION_ALLOWED = [
  "apps/api/src/db/**",
  "apps/api/src/e2e.ts",
  "apps/api/src/http/request-repositories.ts",
  "apps/api/src/features/auth/{oauth-flow,routes,session}.ts",
  "apps/api/src/features/reminders/{daily,water}-reminder.ts",
  "apps/api/src/features/reminders/weekly-summary.ts",
]
const SHARED_CODE_MESSAGE =
  "Each app imports only its own src/ plus root domain/ and contracts/."
const NO_API_SRC_IMPORT = {
  group: ["**/api/src/**"],
  message: SHARED_CODE_MESSAGE,
}
// zod stays out of the web bundle: web erases its contracts imports, so only type imports pass.
const WEB_CONTRACTS_TYPE_ONLY = {
  group: ["**/contracts/**", "@contracts/*"],
  message:
    "apps/web imports contracts type-only, so zod stays out of the bundle.",
  allowTypeImports: true,
}
const NO_RELATIVE_WEB_IMPORT = {
  group: [".", "..", "./*", "../*"],
  message:
    "Import web source through @/, @domain/*, @contracts/* or @errors, not relative paths.",
}
const NO_WEB_IMPORT = {
  group: ["**/web/src/**"],
  message: SHARED_CODE_MESSAGE,
}
const NO_RELATIVE_SHARED_IMPORT = {
  group: ["../**/domain/**", "../**/contracts/**", "../**/infra/**"],
  message:
    "Import root shared code through @domain/*, @contracts/* or @errors, not relative paths.",
}
const NO_DRIZZLE_OUTSIDE_DB = {
  // Queries stay behind repositories so the planned move to Postgres touches only them.
  group: ["drizzle-orm", "drizzle-orm/**"],
  message: "Queries go in src/db/ (repositories), never in a route or service.",
}
const NO_REACT_IN_LIB = {
  group: [
    "react",
    "react/*",
    "react-dom",
    "react-dom/*",
    "react-router",
    "react-router/*",
    "react-day-picker",
    "react-day-picker/*",
    "@tanstack/react-query",
    "@phosphor-icons/react",
    "@phosphor-icons/react/*",
  ],
  message: "lib/ holds pure logic without React (ADR 0061).",
}
const ROUTES_USE_HOOKS_MESSAGE =
  "Routes read and write server data through the per-resource hooks in @/hooks (ADR 0059)."
const NO_QUERY_CLIENT_IN_ROUTES = {
  name: "@tanstack/react-query",
  importNames: ["useQueryClient"],
  message: ROUTES_USE_HOOKS_MESSAGE,
}
const NO_API_VALUE_IMPORT_IN_ROUTES = {
  group: ["@/api/*"],
  message: ROUTES_USE_HOOKS_MESSAGE,
  allowTypeImports: true,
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
    files: ["apps/web/src/**/*.{ts,tsx}"],
    plugins: { "better-tailwindcss": betterTailwindcss },
    settings: {
      "better-tailwindcss": {
        cwd: __dirname,
        entryPoint: "apps/web/src/styles/tokens.css",
      },
    },
    rules: {
      // tokens.css resets the spacing scale, so a utility outside it, such as `h-5`, silently generates no CSS.
      "better-tailwindcss/no-unknown-classes": [
        "error",
        { selectors: CLASS_SELECTORS },
      ],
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
          patterns: [
            NO_API_SRC_IMPORT,
            WEB_CONTRACTS_TYPE_ONLY,
            NO_RELATIVE_WEB_IMPORT,
          ],
        },
      ],
      "no-restricted-syntax": ["error", ...WEB_SYNTAX],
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
    // Flat config replaces rule options, so the apps/web/src entries are repeated.
    files: ["apps/web/src/routes/**"],
    rules: {
      "no-restricted-syntax": ["error", ...WEB_SYNTAX, NO_RAW_BUTTON_IN_ROUTES],
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [...WEB_BARREL_IMPORTS, NO_QUERY_CLIENT_IN_ROUTES],
          patterns: [
            NO_API_SRC_IMPORT,
            WEB_CONTRACTS_TYPE_ONLY,
            NO_RELATIVE_WEB_IMPORT,
            NO_API_VALUE_IMPORT_IN_ROUTES,
          ],
        },
      ],
    },
  },
  {
    // Same restrictions as apps/web/src/**, plus the React ban.
    files: ["apps/web/src/**/lib/**"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: WEB_BARREL_IMPORTS,
          patterns: [
            NO_API_SRC_IMPORT,
            WEB_CONTRACTS_TYPE_ONLY,
            NO_RELATIVE_WEB_IMPORT,
            NO_REACT_IN_LIB,
          ],
        },
      ],
    },
  },
  {
    // Same restrictions as apps/web/src/routes/**, plus the React ban; must follow the entry above.
    files: ["apps/web/src/routes/**/lib/**"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [...WEB_BARREL_IMPORTS, NO_QUERY_CLIENT_IN_ROUTES],
          patterns: [
            NO_API_SRC_IMPORT,
            WEB_CONTRACTS_TYPE_ONLY,
            NO_RELATIVE_WEB_IMPORT,
            NO_API_VALUE_IMPORT_IN_ROUTES,
            NO_REACT_IN_LIB,
          ],
        },
      ],
    },
  },
  {
    files: ["apps/web/src/api/**"],
    rules: { "no-restricted-globals": "off" },
  },
  {
    files: ["apps/api/src/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            NO_WEB_IMPORT,
            NO_RELATIVE_SHARED_IMPORT,
            NO_DRIZZLE_OUTSIDE_DB,
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        ...API_SYNTAX,
        NO_REPOSITORY_CONSTRUCTION,
      ],
    },
  },
  {
    files: REPOSITORY_CONSTRUCTION_ALLOWED,
    rules: { "no-restricted-syntax": ["error", ...API_SYNTAX] },
  },
  {
    files: ["apps/api/src/db/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [NO_WEB_IMPORT, NO_RELATIVE_SHARED_IMPORT] },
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
                "Import from tests/e2e/fixtures, which answers unmocked /api calls.",
            },
          ],
        },
      ],
    },
  },
]
