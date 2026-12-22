---
status: Accepted
area: web
amends: ["0051"]
amended-by: ["0066"]
---

# 0065 — Type in Form Sheets, Not Dialogs

## Status

Accepted

## Context

ADR 0051 made every small task a centered dialog. On the iPhone PWA, a centered dialog with a text field fights the keyboard: iOS pans the page to reveal the focused field while the fixed dialog stays put, so the dialog jumps up and then back. Moving the dialog to the visible area and scrolling it to the field in JavaScript was tried and dropped. iOS reports the keyboard's height only after it opens, and switching between a text and a numeric field changes that height, so every reveal either lags or moves twice. Entry has none of this, because it is a page and iOS scrolls it natively.

Both platforms keep centered dialogs off phone forms. Apple's HIG puts a scoped task in a sheet, with Cancel on the leading edge of the top toolbar and Done on the trailing edge, and shows Mail's and Messages' compose sheets at full height only ([Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)). Material puts tasks that need the keyboard in a full-screen dialog on phones, with close and Save in the top bar ([Dialogs](https://m2.material.io/components/dialogs)). Both were prototyped on the water container editor on an iPhone, next to the dialog, and the iOS form sheet won.

## Decision

- **On a touch screen, a form is a form sheet.** The sheet is nearly full height, leaving a strip of the page above it. Its header holds Cancel on the left, the title in the middle and the submit action on the right, and the fields sit at the top. That covers adjusting today's water, adding or editing a container, creating an API token, and editing the height, the daily water target, the stop time and the reminder time. The time forms bring up the native picker rather than the keyboard, but they share the Settings screen with the others, so they share the layout too; their field isn't focused on open, so the picker waits for a tap.
- **Nothing follows the keyboard.** The fields and the action stay above where any iPhone keyboard opens, so the sheet never moves when the keyboard opens, closes or switches type. iOS can still pan the page to a focused field that the keyboard wouldn't cover, taking the header off the screen, so a field focused on open or by a tap is briefly moved above the screen while it takes focus; Safari ignores `preventScroll` inside the sheet.
- **A mouse keeps the dialog.** With a fine pointer (`pointer: coarse` doesn't match) the same form is ADR 0051's centered dialog, with the title on top and Cancel, the submit action and any extra action such as Delete stacked below the fields; no on-screen keyboard fights it there.
- **Dialogs stay for everything else.** Confirmations, alerts and read-only explanations keep ADR 0051's centered dialog with stacked actions.

## Consequences

- The form sheet replaces ADR 0051's stacked actions with header actions for these forms.
- Each form is written once: the form sheet components pick the sheet or the dialog layout from the pointer, so the same fields and actions render both ways.
- An open form holds back the reload for a new deploy (ADR 0063), edited or not, so no form has to report its own edits.
