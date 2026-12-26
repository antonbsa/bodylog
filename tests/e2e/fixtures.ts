import { test as base } from "@playwright/test"

import {
  DEFAULT_MEASUREMENT_FIELDS,
  normalizeMeasurementFields,
} from "../../domain/measurement-fields"
import type {
  Language,
  OptionalMeasurementField,
  SessionResponse,
} from "../../contracts/auth"

import type { WeekEventDays } from "../../contracts/dashboard"

import type { Page } from "@playwright/test"

export { expect, type Locator, type Page, type Route } from "@playwright/test"

export const test = base.extend<{ unmockedApi: void }>({
  // Registered before each spec's own routes, so those take precedence. 500 is what the
  // Vite proxy returns when no API server runs, minus its ECONNREFUSED log noise.
  unmockedApi: [
    async ({ page }, use) => {
      await page.route(
        (url) => url.pathname.startsWith("/api/"),
        (route) => route.fulfill({ status: 500 }),
      )
      await use()
    },
    { auto: true },
  ],
})

/** The `eventDays` of a dashboard week without any occurrence. */
export const noEventDays: WeekEventDays = {
  alcohol: 0,
  jointPain: {},
  offProtocol: 0,
  sick: 0,
}

/** The `GET /api/auth/session` body for a signed-in user, stored in the zone the browser reports so the app sends no zone sync. */
export const signedInSession: SessionResponse = {
  user: {
    displayName: "Ana",
    email: "ana@example.com",
    heightCm: 180,
    id: "user-1",
    reminderTime: null,
    measurementFields: [...DEFAULT_MEASUREMENT_FIELDS],
    language: "pt-BR",
    weightUnit: "kg",
    lengthUnit: "cm",
    waterEnabled: false,
    waterTargetMl: null,
    waterStopTime: null,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  },
}

/** `signedInSession` for an account in English, the language of the screens whose specs select by English text. */
export const signedInEnglishSession: SessionResponse = {
  user: { ...signedInSession.user, language: "en" },
}

/** Answers the session with the default fields minus `hidden`; call after the spec's own mock so it takes precedence. */
export async function hideMeasurementFields(
  page: Page,
  hidden: OptionalMeasurementField[],
  language: Language = signedInSession.user.language,
) {
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      body: JSON.stringify({
        user: {
          ...signedInSession.user,
          language,
          measurementFields: DEFAULT_MEASUREMENT_FIELDS.filter(
            (field) => !hidden.includes(field),
          ),
        },
      }),
      contentType: "application/json",
    }),
  )
}

/** Answers the session with the default fields plus `shown`; call after the spec's own mock so it takes precedence. */
export async function showMeasurementFields(
  page: Page,
  shown: OptionalMeasurementField[],
  language: Language = signedInSession.user.language,
) {
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      body: JSON.stringify({
        user: {
          ...signedInSession.user,
          language,
          measurementFields: normalizeMeasurementFields([
            ...DEFAULT_MEASUREMENT_FIELDS,
            ...shown,
          ]),
        },
      }),
      contentType: "application/json",
    }),
  )
}
