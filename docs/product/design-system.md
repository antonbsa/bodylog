# Design System

Which component to use for each case and which gap goes between which blocks. Read it before changing the UI; how each screen looks and behaves is in [UI direction](ui-direction.md). The reasoning is in [ADR 0051](../decisions/0051-adopt-tailwind-and-shadcn-ui-design-system.md), [ADR 0065](../decisions/0065-type-in-form-sheets-not-dialogs.md) and [ADR 0066](../decisions/0066-compose-forms-with-one-inset-and-gap-scale.md).

## Foundations

- **Stack.** Tailwind CSS 4 and shadcn/ui on Radix primitives, `vega` style, `neutral` base color, Phosphor icons. Colors and themes are in [UI direction](ui-direction.md#themes-and-tokens).
- **Components.** Each control is built once from shadcn's components, which follow shadcn's look and are overridden only where a mobile touch UI requires it. The component holds its own spacing, so a screen doesn't repeat it.
- **Spacing.** 4, 8, 12, 16, 24, 32.
- **Text.** `xs` 12 (notes and helper text, metadata, chart axes), `sm` 14 (secondary values, section titles), `base` 16 (row labels, values, inputs, buttons), `xl` 20 (dialog and sheet titles), `3xl` 30 (page title, and the week's number of an expanded metric on wide Home).
- **Numeric display exceptions.** The only text sizes outside the subset: the Home hero (today's weight) `5xl` 48px, the Trends stats `2xl` 24px and the calendar day cells `lg` 18px.
- **Radii.** From the `vega` style.
- **Touch.** One button size, 48px tall with 16px text. Any tap target is at least 44px and body text is 16px.
- **Lint.** `npm run lint` flags arbitrary values (`p-[13px]`, `[mask-type:luminance]`) in `apps/web/src`; bracketed variants such as `data-[state=open]:` pass. It also flags a utility outside the scale (`h-5`, `gap-0.5`), which would otherwise generate no CSS without any error. A raw `<button>` in `apps/web/src/routes` fails too: use a component from the table below, or disable the line with the reason it is an exception.

## Which component

| Case                                      | Component                                                       |
| ----------------------------------------- | --------------------------------------------------------------- |
| A short form                              | `FormSheet`: a sheet on a touch screen, a dialog with a mouse   |
| A long form                               | A page, as Entry and Goal                                       |
| A header with Cancel                      | `ScreenHeader`                                                  |
| The submit button of a full-screen page   | `ScreenFooter`                                                  |
| The way back from a Settings subscreen    | `BackLink`                                                      |
| Confirming an action                      | `ConfirmationDialog`                                            |
| Reading something, such as instructions   | `Dialog`                                                        |
| Picking from a list                       | `Sheet`, as `ChoiceRow` and the calendar, with `wide="popover"` |
| Picking several, or reading a long list   | `Sheet` with `wide="dialog"`, as the joint picker               |
| A row of a list in a sheet                | `OptionRow`                                                     |
| The icon of a metric                      | `MetricIcon`                                                    |
| The title of a group or of a Home card    | `SectionTitle`                                                  |
| A button holding only an icon             | `IconButton`                                                    |
| A failed load that can be retried         | `LoadError`                                                     |
| Choosing among a few exclusive options    | `SegmentedControl`                                              |
| Turning something on or off               | A row with a `Switch`                                           |
| A group of settings                       | `SettingsSection` with rows                                     |
| A settings row that acts or opens         | `SettingsRow`                                                   |
| A field in a card row (Entry, Goal)       | `FieldRow`, as `NumberField` and `ScaleField`                   |
| A label with helper text beside a control | `FieldHeading`, or `SettingsRowText` in a settings row          |
| A millilitre or time value in a form      | `MlField` or `TimePicker`                                       |

**Buttons.** `primary`, `secondary` and `danger`, plus the text-only `plain` (a header dismiss such as Entry's "Cancel", or a header's action) and `plain-danger` (a destructive text action such as "Delete record"), with no larger page-level size.

**Icons.** An `IconButton` icon is 20px, as is a row's right caret; a down caret is 16px.

**Metric icons.** `MetricIcon` is the one icon of each measurement field, in the muted color and at the font size of its label, which is at least 14px so the icon stays readable. Its row is `items-baseline`: the icon centers itself on the capital letters, up from the baseline, which centering on the line box would miss. It identifies the metric and never carries status, so the name always sits beside it. The glyphs Phosphor has no good match for are in `metric-glyphs.tsx`, at the line width of Phosphor's regular weight; one copied from another set adds its license to [Third-party notices](../../THIRD_PARTY_NOTICES.md).

**Text fields** have two styles:

- In a card row (Entry, Goal): muted fill and no border; `NumberField`'s `due` tints it with the accent, for a field whose value is due again.
- Stacked in a form (form sheets and their dialogs): card fill and a border.

On a touch screen (`pointer: coarse`), focusing a filled `Input` or number field selects its whole value, so typing replaces it and leaving without typing keeps it; a tap on the field already in focus places the caret instead. With a mouse a click only places the caret, and a `Textarea` never selects, since a note is edited rather than replaced.

## Motion

Motion confirms a tap or shows where something came from; it never makes the user wait. Animate with CSS transitions and `tw-animate-css` classes, without an animation library, for at most 200ms; only data that moves to a new value (a bar, a level, the chart) takes longer.

- **Segmented choices.** One fill, `SegmentIndicator`, slides behind the checked option. `SegmentedControl` includes it, and History's switch uses it directly. A fill that appears, or whose control changes size, jumps instead of sliding. A choice of two units is one button instead (`UnitToggle`), with the same look: a click anywhere changes to the other. On the 1 to 5 scales, a hairline with tapered ends (`segment-divider`) separates the options, except beside the chosen one.
- **Copying.** `CopyIcon` turns into a check with a quarter turn, then fades back.
- **Press.** Every tappable element answers on `active:`, since the native tap highlight is off: a filled button shrinks slightly and darkens, a list row or icon button gets a muted fill, and text and Settings rows, which have no fill to darken, dim. A tab only turns from gray to blue as its screen opens. Disabled controls and the name in the sidebar don't answer. The halves of a split button don't shrink, which would pull them apart. Text in a `button` or `label` can't be selected; a link that acts as a control adds `select-none touch-callout-none`.
- **Fields that come and go.** `Reveal` opens and closes them by height, with the divider inside it, as Goal's deadline and the joint pain scales.
- **Loaded content.** `useLoadedFade` fades a card in when it replaces its skeleton. Data that was already there shows at once.
- **Screens.** On a touch screen, `screenEnterClass` fades a screen in for 150ms while the tab bar, the header and the footer stay put. There is no slide: tabs have no order to swipe through.
- **Values.** When the metric, unit or period changes, the marks of the line charts, in Trends and on wide Home, move to their new places in 400ms (`useChartMotion`, the only motion driven by JavaScript, since CSS can't blend two lines with different points) while the grid fades; the event bars, and a switch between them and a line, only fade in. On wide Home, a row and its chart grow or shrink together for 200ms, on the same curve (`ease-chart`), while the numbers it swaps fade in. The Home goal bar and the water glass glide to a new value. Numbers never count up.
- **Sheets.** The overlay darkens in the 200ms the sheet takes to slide; a dialog and its overlay take 100ms.
- **Toasts.** They slide in and fade out; one that is leaving can't be tapped.
- **Reduced motion.** `tokens.css` cuts every duration under `prefers-reduced-motion`. A looping animation also needs `motion-reduce:animate-none`, and JavaScript motion checks the preference itself.

## Headers

Entry, Goal and form sheets share `ScreenHeader`: a 56px row with Cancel (a `plain` button) on the left, the title (`base`, semibold, truncated only when it doesn't fit between the sides) in the middle and an optional action or status badges on the right, with both sides' labels on the 16px inset and a border below. Entry's title is for screen readers only, and its date bar sits under the row.

## Footers

Entry and Goal share `ScreenFooter`: a bar fixed at the bottom with a border above and the full-width submit button on the 16px inset, 12px from the bar's edges plus the safe area below. It is hidden while the iOS keyboard is open, and the page leaves room for its height.

## Gaps

| Between                                                | Gap  |
| ------------------------------------------------------ | ---- |
| The screen edge and its content                        | 16px |
| A sheet's edge and its content, header labels included | 16px |
| A dialog's edge and its content                        | 24px |
| A section title and the content above it               | 16px |
| A section title and its card                           | 8px  |
| Cards and controls stacked without section titles      | 12px |
| A field in a card row and the divider on each side     | 8px  |
| Fields and other blocks of a form                      | 16px |
| A field's label and its control                        | 8px  |
| A label and the helper text under it                   | 4px  |
| A form's content and its buttons                       | 24px |
| Stacked buttons                                        | 8px  |

An error line takes space only while there is an error, so what is below it moves when it appears.

A form sheet's title shows once: when the form has one field and the title already names it, the field's label is for screen readers only.

## Dialogs and sheets

- **Dialogs.** Stacked full-width actions with the safe action first, and one title and description style for alert and plain dialogs. Dialogs are 340px wide at most; the "How to connect" dialog, whose content is a step list and a command to read, is 420px (`--container-dialog-wide`), as is the Home card's "How to read the card". A dialog is at most 5/6 of the screen tall, like the bottom sheet, so the page behind always shows; past that a long-read dialog scrolls its body while the title and actions stay in place. The scrolling body clips anything drawn past its edges, so marks centred on a bar's ends sit inside an inset of half their width.
- **Sheets on wide screens.** From 1024px of width a `Sheet` becomes what its `wide` prop says: a `popover` on its trigger, 340px wide with a 12px inset and no overlay, for a pick that closes it, or a centered `dialog`, for content that stays open until it is dismissed. A popover needs a `SheetTrigger`, which it is placed on and returns focus to. The width decides this, while a form sheet follows the pointer.
- **Form sheets.** On a touch screen a form is a sheet that slides up to 12px below the safe area, at most the sheet width, with the [shared header](#headers), whose action is the submit (a semibold `plain` button, whose label a spinner replaces while busy), and the fields below from the top; an extra action such as Delete comes last, below the fields. Nothing in it follows the keyboard; it opens with its first text field focused (a time or date field, which brings up a picker instead, isn't), focused while briefly moved above the screen since iOS ignores `preventScroll` inside the sliding sheet, and with the caret hidden until the slide ends. With a mouse (a fine pointer) the same form is a regular dialog: title on top, then the fields, then Cancel, the submit action and the extra action stacked.

## Exceptions

- History's Simple/Detailed switch uses 12px text, to fit beside the page title.
- History's week title keeps the section title's gaps but not its component: it is in the text color, holds the record count on the right and has a fixed 24px height, so it doesn't move when its skeleton is replaced.
- The group headings inside the "Visible fields" card use 12px.
