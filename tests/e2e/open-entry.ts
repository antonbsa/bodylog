import type { Page } from "@playwright/test"
import { expect } from "@playwright/test"

// The badge text in every language (entry.badge.new / entry.badge.editing); the JSON catalogs can't be imported under Playwright's ESM loader.
const loadedBadge =
  /^(New measurement|Editing|Nova medida|Editando|Nueva medida)$/

/** Waits until Registro's day lookup has answered: the form resets on that answer, wiping anything typed earlier. */
export async function expectEntryLoaded(page: Page) {
  await expect(
    page.getByRole("status").filter({ hasText: loadedBadge }),
  ).toBeVisible()
}

export async function openEntry(page: Page, date: string) {
  await page.goto(`/entry?date=${date}`)
  await expectEntryLoaded(page)
}
