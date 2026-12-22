# UI Direction

## Purpose

Current-state description of the mobile UI. The approved interactive prototype is the visual reference: `docs/product/prototype/mobile-redesign.html` (open it in a browser; it has a "Protótipo" panel to jump between screens and states and to switch theme). This document records what the prototype does and the rules behind it; it does not repeat every pixel value. The reasoning behind the decisions lives in the ADRs linked below, and the history of the redesign in `docs/history.md`.

Mobile is the target and must be fully functional as an installed iPhone PWA. Desktop only needs to stay consistent with mobile. Registration is the product: it must be fast, practical and accessible above everything else.

Decisions: `0030-allow-charts-in-trends.md`, `0031-use-neutral-variation-color.md`, `0032-add-waist-sleep-disposition-and-notes-fields.md`, `0033-use-bottom-navigation.md`, `0034-support-light-dark-and-system-themes.md`, `0035-use-seven-day-weekly-target.md`, `0053-body-state-measurement-fields.md`. The design system (Tailwind CSS 4 and shadcn/ui, scale, touch and dialog rules) is `0051-adopt-tailwind-and-shadcn-ui-design-system.md`, which supersedes `0026-use-radix-ui-components.md`, and `0065-type-in-form-sheets-not-dialogs.md` amends its dialogs for forms that bring up the keyboard; see Design system below.

## Principles

- Minimal: low density, generous whitespace, no gradients, no glow, no decorative filler (greetings, health scores, mascots, 3D figures, judgment labels such as "Good" or "Normal").
- Changes are never classified as good or bad.
- Interface copy is English with `pt-BR` and `es` translations (ADR 0056), casual, direct and short. Repo text stays English.
- Touch targets are at least 44px. Inputs use 16px or larger text so iOS does not zoom.
- Zoom is disabled (pinch, double-tap and focus auto-zoom) at the owner's choice, to behave like a native app; form controls stay at 16px or more.
- Respect `prefers-reduced-motion`.
- A button that confirms an update of existing data ("Atualizar", or "Salvar" on an existing record) is disabled until a field differs from the stored data, and disables again when the edits are reverted. Buttons that create stay enabled so an empty form shows its validation errors.

## Navigation

Bottom tab bar: Home, History, a central add button, Trends, Settings (`0033-use-bottom-navigation.md`).

- The bar sits in the layout flow (full-height flex column, not `position: fixed`), with safe-area bottom padding, a solid background and a thin top border.
- Each tab is an icon (Phosphor) above a 12px label. The active tab uses the accent color and `aria-current="page"`.
- In the tab layout, switching tabs and opening or closing the Entry screen replace the history entry instead of pushing, because the iOS edge-swipe gesture follows browser history and native tab apps do not stack tabs. Cancelar returns to the origin tab (kept in location state), save and delete go to Home, and a future desktop layout without the bottom bar may use normal history.
- A screen in the tab layout opens at the top, wherever the previous one was scrolled to. Settings is the exception: coming back from a screen opened over it (`/settings/fields`, `/meta`, Entry) restores its position, until another tab is visited. Tapping the tab of the current screen scrolls it to the top, smoothly unless reduced motion is on.
- Only the tab content area rubber-bands at its edges on iOS; the page itself does not, so the tab bar never moves. The Entry screen scrolls the page, so it has no rubber-band.
- The central button is a 48px circle on the same plane as the bar, without a label. It opens today's Entry and signals the mode it opens: with no record for today it is an accent circle with a plus, `aria-label="Registrar medida"`; once today has a record it is a neutral circle (card fill, border) with a pencil, `aria-label="Editar medida de hoje"`. While the lookup is pending or failed it shows the plus. No floating action button and no gear menu.
- A one-line sync strip is docked on top of the bar, inside it, so toasts rise above it and it shows on every tab. By precedence it reads Offline (with how many changes sit on the device), Syncing, Waiting to sync (online, a run stopped and the changes stay queued), or Synced for about 3 seconds after a run that sent changes and ended done; otherwise it is empty. Failed changes stay as cards above the tab content, since they need their buttons.
- The bar is hidden on Login and on the Entry screen.
- Each main screen starts with a large bold page title that takes focus on navigation.

## Screens

### Login

The "BodyLog" eyebrow, the "Sign in" title, one line of intro and a "Sign in with GitHub" button with the GitHub mark. A sign-in that comes back with an error shows its message above the button ("You cancelled the sign-in…", "The sign-in expired…", "Couldn't sign in…"). Successful sign-in goes to Home. Under `npm run dev` a secondary "Sign in as dev" button follows.

### Home

1. "Last 7 days" card.
   - The 7-day weight average (today and the six days before it) as a large value, an em dash when the window has no record.
   - Without a goal: a discreet "Definir meta" text link to the goal page (ADR 0054).
   - With an active goal: below a divider, the weight line states the remaining distance ("Faltam 4,0 kg"), or "Meta 72,0 kg" once there is none to show, with the status as a pill holding an icon and the word: Adiantado (fast-forward), No ritmo (check), Atrasado (clock countdown), Na faixa and Fora da faixa (target), Prazo encerrado (calendar with an X), Meta atingida (sealed check); a goal without a pace shows no pill. The line reads "Faltam 4,0 kg em 19 dias" while the deadline is ahead. The weight bar runs from the start reference to the target, filled up to the 7-day average with a dot there, and a translucent pace window (today's expected value ± the margin, clipped to the bar) between the fill and the dot; it is absent once the goal is reached or the deadline has passed. The bar is labeled at its ends with the start value and date and the target value and deadline ("80,0 kg · 01/06", "72,0 kg · 01/07"). Manter with a tolerance draws the band (target ± tolerance) in the middle third of the track instead, captioned "Faixa de 74,0 a 76,0 kg"; Manter without one has no track and shows the distance as text. The status is green when toward the goal, amber when away and muted otherwise, in the pill, the fill and the dot; the icon and the word carry the meaning, color only reinforces it. Secondary targets (gordura, músculo, cintura) sit below as tiles, side by side (two or three, in a row of equal columns) or as one wide row when there is a single one. A tile has the status icon (or a neutral flag while it has only a distance to go) with the label, the 7-day average with its unit, a fixed-height gauge row and the target as a limit ("mín. 43,0 %" for muscle, "máx. 18,0 %" for body fat and waist; the wide row puts it beside the average). The gauge is a small pace-only track: the window is always its middle third, and the dot sits left of it when behind and right of it when ahead, with no start or target. A goal that is reached, within its limit at the start, past its deadline or without a pace shows its status word in the status color instead, or nothing without a status. These rows show even for fields the account hid in Settings (the goal defines what is tracked).
   - With an active goal, an info button at the card's top right opens a "Como ler o card" dialog. With a Perder or Ganhar weight track it redraws the weight bar with the user's numbers and numbered pins (start, you, today's window pinned on its edge farther from the dot, target), numbered left to right as they sit on the bar, with one line per pin in that order. Each pin has a thin line down to the bar; a pin that would cover its left neighbour rises one level, so close pins stack instead of overlapping. Then comes the meaning of each status, whose heading cites the numbers of the you and window pins. For every goal it lists each targeted metric's accepted variation in the account's units, grouped by what it is measured from so each explanation is said once: a small caption ("Em torno do valor esperado para hoje") over divided rows with the metric on the left and its amount on the right ("Peso", "± 0,3 kg"); the other groups are Manter's tolerance around the target, the margin a Manter secondary limit is eased by, or why a metric has none (no deadline, already within its limit at the start, Manter without a tolerance). With secondary targets it ends with how to read their gauge.
   - An account with no record at all: an em dash, a short message and a full-width "Registrar hoje" button. Otherwise the card has no Registrar or Editar button; the central add button opens the Entry screen.
2. "Esta semana" card.
   - Header with the count of recorded days up to today as `4/7`. Below it, seven day dots with the letters S T Q Q S S D (Monday to Sunday): filled means recorded, hollow means missing, dimmed means future.
   - The current day has its letter in the accent color (bold) and an accent ring around its dot, separated from the dot by a surface-colored gap.
   - A line with the comparison week and its count: "vs 2–8 nov · 6/7".
   - One row per metric, in this order: peso, gordura, músculo, cintura, sono, disposição, energia, álcool, then (with "Dor articular" on) one "Dor · Joelho direito" row per joint with a level in either week compared, in catalog order, without the ones the account hid in Settings (peso always shows) and the two body-state scales until the account turns them on (ADR 0053). Each row shows the weekly average (partial current week) and a variation chip against the previous full week (neutral, or green and amber against an active goal, see Variation display).

While the first load is pending, Home draws both cards with skeleton blocks where the average, the count, the day dots and the chips go, so nothing shifts; a loaded field with no data keeps its muted dash. The overview card reserves its no-goal height, so an active goal's rows appear below it once loaded. A failed request shows its message and "Tentar de novo" inside the affected card, in the space the content would take. The weekly card uses `current` and `previous` only, so it always describes the actual current week.

The weekly block has no metabolism or derived values: metabolism shows only in the Entry screen, BMI in edit mode, and fat kg and muscle kg in edit mode and Trends (the kg unit of Gordura and Músculo).

### History

- Title row: "Histórico" on the left and, on the right, a one-tap switch (`role="switch"`, label "Visualização detalhada") that keeps the segmented look with two halves, "Simples" and "Detalhado"; the active half is highlighted and a tap anywhere on the switch flips the view. It fits on the title row down to 320 px with a 44 px touch height. Simples is the default; the choice is kept per device in `localStorage` (`bodylog-history-view`) and applies to every week card. An unknown stored value or blocked storage reads as Simples.
- Weeks listed newest first, each in its own card with a title row: the period and the count of recorded days, for example "9–15 nov · 4/7". Weeks start on Monday.
- Column headings above the list: Peso, Gordura, Músculo; a field the account hid has no column, and the grid refits the columns left.
- The first row of a card is a "Média" row on a tinted background with the week's average weight (kg), body fat (%) and muscle (%), aligned to the daily columns.
- Then one row per recorded day, newest first: date with weekday ("seg 09/11"), weight, fat, muscle, and a row of small markers (each with a screen-reader label): the note icon when the record has notes and the account shows Notas, a flag icon when it is marked off-protocol and a thermometer icon when it is marked sick, each only while the account shows that field (ADR 0053). The last column keeps one 18px slot per shown marker, so the icons line up across days. A missing value is an em dash.
- Detalhado is a compact table, one line per day: a date column plus up to seven metric columns (peso always, the others when the account shows them; the grid refits the columns left) in this order: Peso (kg), Gord. (%), Músc. (%), Cint. (cm), Metab. (kcal), Sono (h), Disp. (1–5). The heads (name over a smaller unit) stay in the pinned "Média" block; cells show the number only, with one decimal except metabolism (none, thousands separator of the UI language) and disposition (whole on a day, one decimal in "Média"). The date column shows "13/11" over the weekday ("sex"), and a note is a small dot beside the weekday (with the screen-reader label) instead of the icon; the flag and thermometer markers are 12px icons after the dot, and the date column grows 14px for each flag the account shows. Energy and alcohol are not History columns. A missing value is a muted em dash; weight is semibold. Column widths are proportional to their content. Cells use the `xs` size (12px) with tabular figures, so "1.850" fits its column at 320 px. The table never scrolls horizontally from 320 px up; the app already keeps a 320 px minimum layout width. The loading placeholder follows the chosen view.
- Tapping a row opens that date in the Entry screen in edit mode. No inline actions.
- Paging: only weeks with records are listed, 8 weeks per page. A "Carregar mais" button below the last card appends the next 8 older weeks and disappears on the last page; it stays in place and shows "Carregando" while loading. Weeks are paged whole, so each average matches the one in Home.
- Empty: a card with "Nenhuma medida ainda." and a "Registrar hoje" button that opens the Entry screen for today.
- Loading and error: while the first load is pending, one placeholder week card with skeleton blocks (following the chosen view) keeps a real card's height; a loaded field with no data keeps its muted dash; a failed load shows the message and "Tentar de novo" inside it.

### Entry

Full-screen route (for example `/entry?date=YYYY-MM-DD`), outside the tab layout. The page scrolls with the document: the header (Cancelar and date bar) is sticky at the top and the footer is fixed at the bottom. The scrollbar is hidden, since the document scrollbar would run under both and a page cannot inset it.

- Header: "Cancelar" (a text button, no fill) on the left and the mode badge on the right, then the date bar with a previous-day arrow, the date label ("qui, 12 nov") with a small caret that hints it opens a calendar, and a next-day arrow. The arrows are 44px circles; next is disabled on today. Tapping the date label or its caret (one button, read aloud as "Data da medida, qui, 12 nov, abrir calendário") opens a bottom-sheet calendar (react-day-picker, ADR 0038) styled after the iOS calendar: month title with previous/next buttons, weeks starting on Monday, the selected day as a filled accent circle, today in the accent color and a small dot under each day that already has a measurement (read aloud as ", com medida"). Future days are disabled and the calendar cannot go past the current month. The sheet slides up on open and down on close, with no motion under reduced motion. Choosing a day closes the sheet and goes to that date through the same discard check as the arrows; choosing the current day just closes it.
- The badge states the mode: "Nova medida" with a plus icon on the accent tint, or "Editando" with a pencil icon in the neutral tone (card fill, no border), like a card on the page. While the day loads it reads "Carregando" in the neutral tone without an icon; if the load fails the badge spot stays empty and the message with "Tentar novamente" shows at the top of the form. The header height never changes between these states. Selecting a date with a record loads it for editing; a date without one shows an empty form.
- Sections in order, each in a card:
  1. Balança: peso (kg), gordura (%), músculo (%), metabolismo (kcal).
  2. Calculados, only in edit mode: IMC, gordura (kg) and músculo (kg), read only, computed from the current weight and percentages. IMC always shows; gordura (kg) shows only while gordura is shown and músculo (kg) while músculo is.
  3. Medidas: cintura (cm).
  4. Como você está: sono (h, captioned "noite passada"), disposição, energia and álcool (ADR 0053), then "Dor articular" (ADR 0058): a row captioned "últimas 24h" with an "Adicionar" button ("Editar" once a joint is picked) that opens a bottom sheet, "Articulações com dor", listing the 14 joints in catalog order with a check on each picked one and a "Pronto" button; any number can be picked. Each picked joint gets a 1–5 scale labeled with its name ("Joelho direito"), with "Leve" and "Forte" under the ends and the "anterior: N" hint, in catalog order. A picked joint without a level is not recorded, tapping the selected segment clears it, and unpicking drops it.
  5. Contexto: two switches, "Pesagem fora do padrão" (captioned "outro horário, após comer/beber/treinar ou outra balança") and "Doente / com sintomas"; checked saves the flag and unchecked clears it (ADR 0053).
  6. Notas: a multi-line text area with the placeholder "Opcional".
- Only weight is required.
- Fields the account hid in Settings (ADR 0052) are not drawn, and a section left with no field (Medidas, Como você está, Contexto, Notas) is not rendered. Balança always shows, since weight can't be hidden. A hidden field shows anyway when the loaded record holds a value in it, filled and editable, so a value is never lost on save; the stored record decides, so the field stays while its value is cleared. The focus chain skips hidden fields.
- "Excluir medida" appears at the end only in edit mode (see states below).
- Footer: a full-width submit button fixed at the bottom: "Salvar" when creating and "Atualizar" when editing an existing record ("Salvando" and "Atualizando" while submitting). "Salvar" stays enabled, so an empty form shows the required-weight error; "Atualizar" follows the update-button rule in Principles.
- While the iOS keyboard is open the footer is hidden (the keyboard is detected when the visual viewport is more than 100px shorter than the layout viewport); the user closes the keyboard with "OK" to reach Salvar/Atualizar. iOS PWAs cannot pin elements to the visible area while the keyboard is open without an inner-scroll container, which breaks native focus scrolling and keyboard field navigation, so for the same reason the sticky header can also scroll out of view while the keyboard is open. The page keeps bottom padding equal to the footer height, and iOS scrolls the focused field into view natively; the app adds no scroll of its own on focus.

#### Input patterns

- Numeric fields use a right-to-left digit mask with a fixed decimal: digits fill from the right and the comma is inserted automatically, so typing `724` shows `72,4`. One decimal for weight, fat, muscle, waist and sleep; none for metabolism. Leading zeros are dropped and input is capped at 4 digits (3 for fat, muscle and sleep). Typed digits always append regardless of the caret position, delete removes the last digit, delete over a selection clears the field, and pasting a number such as `72,4` or `72.4` fills the field. The caret stays at the end.
- Every numeric input uses `inputMode="numeric"` (digits-only keypad), left-aligned labels with the value right-aligned with tabular figures, and the unit beside the field.
- Each numeric field shows the previous record's value as a discreet hint ("anterior: 72,6"), never prefilled, under the label, and the label and hint are centered on the input as one block; the validation error takes the hint's place while it shows. For disposição and energia the hint is the previous value as well, under its label; for álcool it is the previous band name ("anterior: Pouco"). The flags have no hint. The divider between fields sits 8px from the content on each side.
- Sleep has − and ＋ stepper buttons in 0.5 h steps around an editable digits-only input, bounded to 0–24 h. Pressing the buttons does not take focus from a focused input, so the iOS keyboard stays open; they remain focusable buttons for keyboard and screen-reader use. The field starts empty; the first tap on either button fills the previous recorded value (7,0 when there is none) and later taps step from the current value.
- Disposição is five segmented buttons, 1 to 5, captioned "agora, ao acordar", with end captions "Indisposto" (1) and "Disposto" (5). Tapping the selected value clears it.
- Energia (1–5, captioned "ontem, ao longo do dia", ends "Sem energia" and "Com energia") is segmented the same way. Álcool is four two-line segments (Nenhum 0, Pouco 1–2, Moderado 3–4, Muito 5+, the number being doses), captioned "ontem; 1 dose = lata de cerveja, taça de vinho ou dose de destilado", with no end captions, and tapping the selected one clears it (ADR 0053).
- Focus advances on its own: when a field reaches its digit cap on its first edit (before it is left), focus moves to the next one in the order weight, fat, muscle, metabolism, waist, sleep. Returning to a field, or retyping it after leaving, never advances, and sleep ends the chain. The move happens inside the input event so the iOS keyboard stays open; the keyboard accessory arrows remain the way to move manually, since the digits-only keypad has no "Next" key.
- Notes are trimmed on save.

#### Validation

Hard limits that block saving: weight 20–300 kg, fat and muscle 1–80%, metabolism 500–5000 kcal, waist 30–250 cm, sleep 0–24 h, energy 1–5, joint pain 1–5, alcohol 0–3 (integers). The error appears under the label, in place of the previous-value hint once the field has been changed and left, or on save (an error already shown updates live while retyping), for example "Use um valor entre 20 e 300 kg."; a missing weight shows "Informe o peso.". The field is marked `aria-invalid`. On save with errors, focus moves to the first invalid field and it is scrolled into view. There are no "unusual value" warnings beyond the previous-value hint.

#### Discard, date navigation and delete

- Changing the date (arrows or date picker) or tapping "Cancelar" with unsaved changes opens a dialog: "Descartar alterações?" / "Os valores digitados nesta medida serão perdidos.", with "Continuar editando" (initial focus, also what Escape does) and a danger "Descartar". Without changes the date loads or the screen closes immediately. Cancel returns to the tab the user came from.
- "Excluir medida" opens "Excluir medida de DD/MM?" / "Esta medida será removida do histórico.", with "Cancelar" (initial focus, also Escape) and a danger "Excluir". Confirming deletes, returns to Home and shows the toast "Medida de DD/MM excluída".
- Dialogs are `alertdialog` with a scrim, trapped focus, the page behind marked inert, and focus returned to the opener.
- Saving returns to Home and shows the toast "Medida de DD/MM salva"; the "Last 7 days" average reflects the new values.

### Meta

Full-screen route `/meta`, outside the tab layout, opened by "Definir meta" or "Editar" in Settings. It follows Entry's frame: a sticky header with "Cancelar", the page title ("Definir meta" or "Editar meta"), cards under section titles and a fixed full-width "Salvar" footer that hides while the iOS keyboard is open. Editing an existing goal follows the update-button rule in Principles.

- A summary card on top: "Atual" (the start reference weight) → "Alvo", each an `xs` label over an `xl` value with an `xs` unit, and one line below with the distance to the target ("8,0 kg até o alvo") or, for Manter, the band ("Faixa de 79,0 a 81,0 kg"); the left label reads "Em dd/mm" instead of "Atual" when the start is not today; it updates as the form changes and keeps its height while empty.
- Objetivo: segmented Perder, Ganhar, Manter. Choosing Manter fills the target with the current weight.
- Peso: "Peso alvo" as a Entry number row; for Manter, "Tolerância" (hint "Para cada lado do alvo."); otherwise "Prazo ou ritmo" with a hint that follows the choice and a segmented Nenhum, Prazo, Ritmo, then "Data do prazo" or "Ritmo semanal". The deadline row's value is a button ("Escolher" until chosen, then dd/mm/aaaa, with a caret) that opens Entry's bottom-sheet calendar limited to days after today, without record dots.
- Início da meta: a date row like the deadline's ("Início da meta", dd/mm/aaaa, with a caret), shown for every type, opening the same calendar limited to today and from the first weight record or the day after the previous goal ended, whichever is later; it defaults to the active goal's start when editing and to today when creating. When the edit changes the targets and the start is after the active goal's, the row's hint reads "Uma data posterior inicia uma nova fase; a meta atual fica no histórico."
- Outros alvos ("Opcionais, com o mesmo prazo do peso."): Gordura corporal, Músculo and Cintura as Entry number rows with the current value as the hint ("atual: 22,0"); an empty field is no target.
- Errors follow Entry: once Salvar is tapped, the error takes the hint's place and focus moves to the field. A Manter band that leaves out the current weight replaces the target's hint with a suggestion to use Perder or Ganhar. A save failure from the API is a toast and keeps the page.
- "Cancelar" with unsaved changes asks "Descartar alterações?" like Entry, and both Cancelar and a successful save return to Settings.

### Trends

(`0030-allow-charts-in-trends.md`, `0054-weight-goal-with-optional-secondary-targets.md`)

- A full-width button showing the current metric (Peso, Gordura, Músculo, Cintura, Sono, Disposição, Energia or Álcool, plus "Dor articular" once the field is on and a joint has a recorded level) with a caret, and, below it, a joint select (in the place of the kg/% control) while Dor articular is the metric, listing the joints with a recorded level in catalog order with the first as default, and a segmented period control: 14d, 30d, 90d, 1 ano, Tudo. Metabolism and BMI are not Trends metrics.
- The button opens a bottom sheet titled "Métrica" that lists weight and the metrics the account shows (up to nine, plus one "Dor articular" row) as rows: a check on the current one, the label, and the metric's last recorded value with its unit on the right ("—" when it has none; "N de 14" joints with a recorded level for Dor articular; Gordura and Músculo show it in the current unit). A right-aligned "Último registro" caption sits below the list. Picking a row selects the metric and closes the sheet; Escape and the scrim close it without a change. The sheet slides up on open and down on close, with no motion under reduced motion; at 320px the button and all rows are fully visible. A selected metric the account hides falls back to Peso (ADR 0052).
- With Gordura or Músculo selected, a "% / kg" segmented control sits on the screen below the picker button; it is hidden for the other metrics and the chosen unit stays when switching between Gordura and Músculo. In kg each day is weight × % / 100, and days missing the weight or the percentage are left out; the summary chip then shows the change in kg instead of p.p.
- A summary card with the average over the period and a neutral chip comparing the first and last week of the period ("Sem comparação" with fewer than two weeks).
- One line chart (hand-drawn SVG, about 240px tall): daily points in a muted neutral tone, the weekly average as an accent line with weekly dots, light grid lines and `xs` axis labels with tabular figures. For weight, and body fat, muscle and waist in % or cm, the user's own goal is a dashed line in a muted violet (a hue with no status meaning, unlike the green and amber of goal status) under the data, one segment per goal version in force in the period (ADR 0054): with a deadline or a weekly rate, straight from the start reference on the goal's start date to the target at the deadline (or the date the rate implies; secondary targets use the same date), then flat at the target; without a pace, for Manter, or for a secondary target without a start value or already within its limit at the start, flat at the target. Days without a goal and metrics without a target show no line, and the y axis widens to keep the line in view. No "ideal" or tolerance bands. Touching or dragging over the chart moves a marker and shows that day's value and its week average in a line above the chart; the legend names "Dia" and "Média semanal", plus "Meta" while a goal line shows.
- When fewer than 3 points exist in the period the card shows "Ainda não há dados suficientes para este período." and, when the metric has data, the date it starts. When the metric's history is shorter than the period, the chart starts at the first record and a note says so.
- A collapsed "Ver médias semanais como tabela" section lists week, average and days as an accessible table alternative.
- While the first load is pending, the summary and the chart are skeleton blocks in the space they will take; a failed load shows the message and "Tentar de novo" in that space.

### Settings

Grouped cards, in this order. Status feedback uses toasts (for example "CSV exportado", "24 medidas importadas"), not in-flow callouts.

1. A card without a title: Tema (segmented Sistema, Claro, Escuro), "Calendário começa no domingo" (a single row with a switch on the right, off by default and kept on the device; it only changes the date picker's first column, while weeks are always calculated Monday to Sunday) and "Altura" (the value, or "Não informada" with "Informe sua altura para calcular o IMC." below the label; tapping opens a form sheet to edit it).
2. "Meta": without a goal, one "Definir meta" row; with one, a row per summary line (objective and target, tolerance or pace, each secondary target) followed by "Editar" and a danger "Encerrar meta" that asks for confirmation. "Definir meta" and "Editar" open the Meta page.
3. "Lembrete": one row, "Lembrar de registrar", with a switch for this device (on while the browser holds a push subscription; another device of the same account starts off). Turning it on asks for notification permission and saves 07:00 the first time; turning it off keeps the time and doesn't ask permission again on the next turn on. While on, a "Horário" row opens below with the time as its value (tapping opens a form sheet with a native time input, "Cancelar" and "Salvar", like Altura) and the device's time zone read-only under the label ("Fuso: America/Sao_Paulo"); the row opens by animating its height and opacity, without motion under reduced motion. With permission denied the switch stays off and one line asks to allow notifications in the system or browser settings; where push isn't available the switch is disabled with "Instale o app na tela de início para receber lembretes" (ADR 0050).
4. "Campos do registro": one row, "Campos visíveis", with a muted "N de 12" count of the enabled optional fields and a trailing caret, linking to the `/settings/fields` screen (inside the tab layout, so the Settings tab stays current). That screen has a round back link ("Voltar", to Settings), the title "Campos do registro" and one card with four groups as small headings: Balança, Como você está, Contexto and Outros. Balança starts with "Peso" and a muted "Sempre visível" instead of a switch; every optional field (Gordura, Músculo, Metabolismo; Sono, Disposição, Energia, Álcool, Dor articular; Pesagem fora do padrão, Doente / com sintomas; Cintura, Notas) is a row with a switch on the right, and the four body-state ones and Dor articular start off (ADR 0053, ADR 0058). Each switch saves at once with no toast; a failed save puts the switch back and shows the error toast (ADR 0052), and a save still in flight keeps running when the user goes back.
5. "Dados": "Exportar CSV", "Importar CSV" (opens the file picker, with an info button for the format) and "Copiar instruções para agente", with "Para um agente de IA converter sua planilha em CSV." below the label.
6. "Agentes de IA": one line saying an agent connects with the URL and a token and only reads the measurements, the `/mcp` URL in a monospace box with a trailing copy icon (the copy and its failure are confirmed by a toast, with no reserved line under the box), one row per token (name, then "•••• last four · Criado em · Último uso" in secondary text, and a trailing danger "Revogar" that asks for confirmation), a "Criar token" row (replaced by a note at three tokens) and a "Como conectar" row with a chevron. "Criar token" opens a form sheet that asks for the name (focused, with Cancelar and "Criar token" in the header) and then shows the token once, with "Concluir" in the header, in a monospace box, already copied, with a trailing copy icon that turns into a check only when the user taps it; feedback in that sheet (and in "Como conectar") stays inline, since the modal hides toasts from screen readers. "Como conectar" opens a dialog with a segmented Claude.ai / Claude Code switch: numbered steps for the Claude.ai custom connector, or the wrapped Claude Code command with a copy icon and inline feedback. The long instructions live there so the screen stays short.
7. A danger "Sair" alone in the last card, set further apart.

## Variation display

(`0031-use-neutral-variation-color.md`)

A chip with an arrow icon, a word and the magnitude: "Subiu 0,4 kg", "Caiu 0,3 p.p.", "Estável" (an equals icon), or "Sem comparação" when either week has no value. "Estável" means the change rounds to zero at the displayed precision (one decimal), with no per-metric thresholds; the magnitude is the difference of the rounded averages. Units: kg (also for body fat and muscle shown in kg), p.p. for body fat and muscle percentages, cm, h and pts for disposição. The chip is gray by default. With an active goal (ADR 0054), the Home chip of a metric the goal targets is green when it moves toward the goal and amber when it moves away (for Manter weight: closer to or farther from the target); "Estável", "Sem comparação", untargeted metrics (sono, disposição, and any secondary without a target) and every chip without a goal stay gray, as do all Trends chips. Color is never the only signal: the arrow and the text stay. Red is reserved for errors, and the accent is never used for variations or data values.

## Visual system

### Themes and tokens

(`0034-support-light-dark-and-system-themes.md`, `0051-adopt-tailwind-and-shadcn-ui-design-system.md`)

`apps/web/src/styles/tokens.css` is the Tailwind `@theme` source (ADR 0051): shadcn's semantic color variables on the `neutral` base (background, foreground, card, muted, border and the rest), plus the scale below. Light is the base; the dark values apply under `prefers-color-scheme: dark` unless light is forced, and when dark is chosen explicitly (`data-theme`); Tailwind's `dark` variant is bound to that mechanism. Settings offers System, Light and Dark.

Dark uses neutral grays (no blue tint). Cards are separated from the page by fill alone, with no border: the light page is a soft gray (`oklch(0.97 0 0)`) under white cards, and the dark page `oklch(0.18 0 0)` sits under `oklch(0.22 0 0)` cards. Muted and secondary fills (`oklch(0.94 0 0)` in light) stay visible on both the page and a card, and `text-muted-foreground` keeps at least 4.5:1 on all of them. Cards use the radius of the `vega` style. The prototype's `:root` blocks hold the concrete values.

### Accent

The primary blue is the only accent: `#58a6ff` in dark and `#0969da` in light (`#58a6ff` on white is about 2.6:1 contrast). It is used only for the primary button, focus rings, the active tab and the central add button when it creates (the edit state is neutral), the selected disposição value, the today marker on Home, the mode badge tint and the weekly line of the trend chart. It is the `primary` color of the theme, so it changes in one place. Green (`success`) and amber (`warning`) are reserved for goal-relative tones (toward and away, ADR 0054): text on a soft tinted fill, at least 4.5:1 in light and dark. The only other hue is a muted violet (`goal`) for the goal line on Trends, chosen because it carries no status meaning.

### Typography

Manrope (bundled through `@fontsource-variable/manrope`, no font CDN) with `tabular-nums` on every number; API token details use the system monospace stack. Sizes come from the scale: the page title is `3xl` (30px, large and bold), the today weight on Home is the 48px display exception, and label-and-value pairs keep a clear scale: Home's weekly metric rows are an `xs` label, an `xl` semibold value and an `xs` unit, Trends' summary an `xs` label, a `2xl` value and an `xs` unit, with units secondary next to the value.

### Design system

(`0051-adopt-tailwind-and-shadcn-ui-design-system.md`)

- **Stack.** Tailwind CSS 4 and shadcn/ui on Radix primitives, `vega` style, `neutral` base color, Phosphor icons.
- **Components.** Each control is built once from shadcn's components, which follow shadcn's look and are overridden only where a mobile touch UI requires it.
- **Spacing.** 4, 8, 12, 16, 24, 32.
- **Text.** `xs` 12 (notes and helper text, metadata, chart axes), `sm` 14 (secondary values, section titles), `base` 16 (row labels, values, inputs, buttons), `xl` 20 (dialog and sheet titles), `3xl` 30 (page title).
- **Numeric display exceptions.** The only text sizes outside the subset: the Home hero (today's weight) `5xl` 48px, the Trends stats `2xl` 24px and the calendar day cells `lg` 18px.
- **Radii.** From the `vega` style.
- **Touch overrides.** One button size, 48px tall with 16px text, in `primary`, `secondary` and `danger`, plus the text-only `plain` (a header dismiss such as Entry's "Cancelar", pulled left so its label lines up with the gutter) and `plain-danger` (a destructive text action such as "Excluir medida"), with no larger page-level size. Any tap target is at least 44px and body text is 16px.
- **Dialogs.** Stacked full-width actions with the safe action first, and one title and description style for alert and plain dialogs. Dialogs are 340px wide at most; the "Como conectar" dialog, whose content is a step list and a command to read, is 420px (`--container-dialog-wide`), as is the Home card's "Como ler o card". A dialog is at most 5/6 of the screen tall, like the bottom sheet, so the page behind always shows; past that a long-read dialog scrolls its body while the title and actions stay in place. The scrolling body clips anything drawn past its edges, so marks centred on a bar's ends sit inside an inset of half their width.
- **Form sheets.** On a touch screen, a form is a form sheet, not a dialog (ADR 0065): it slides up to 12px below the safe area, at most the sheet width, with a header row of Cancel (a `plain` button) on the left, the title (`base`, semibold, truncated only when it doesn't fit between the buttons) in the middle and the submit action (a semibold `plain` button, whose label a spinner replaces while busy) on the right, both buttons' labels lining up with the 24px body inset, and the fields below from the top with no gap beyond each field's reserved error line; an extra action such as Delete comes last, below the fields. Nothing in it follows the keyboard; it opens with its first text field focused (a time or date field, which brings up a picker instead, isn't), focused while briefly moved above the screen since iOS ignores `preventScroll` inside the sliding sheet, and with the caret hidden until the slide ends. With a mouse (a fine pointer) the same form is a regular dialog: title on top, then the fields, then Cancel, the submit action and the extra action stacked.
- **Layout.** 16px screen gutter on every screen; a section title sits 16px above and 8px below its card.
- **Lint.** `npm run lint` flags arbitrary values (`p-[13px]`, `[mask-type:luminance]`) in `apps/web/src`; bracketed variants such as `data-[state=open]:` pass.

### Icons

Phosphor. The prototype draws simple stand-ins on a 24px grid with a 1.6px stroke (2px for the active tab).

### App icon

A symbol with no letters, so it survives a rename: a line of daily readings (one dot per day, today's dot larger) resting on a scale platform. The line starts and ends at the same height, so it never suggests a good or bad trend. Accent `#58a6ff` on `#111111` for app icons; the favicon is transparent and follows the color scheme (`#0969da` light, `#58a6ff` dark).

Sources live in `apps/web/icons/`: `symbol.svg` (the mark on a 256 grid), `app-icon.svg` (rounded tile, `purpose: any`) and `app-icon-full.svg` (full-bleed tile with the mark inside the maskable safe circle, used for `apple-touch-icon.png` and `icon-maskable-512.png`, since iOS paints transparent pixels black and maskable icons must be opaque). `apps/web/public/icon.svg` is the favicon and `favicon.ico` (16/32/48) its fallback. After changing a source, re-render the PNGs and the ICO at the sizes listed in `manifest.webmanifest` and `index.html`.

### Toasts

A pill above the tab bar, inverted colors (foreground on background), about 2.6 seconds, `role="status"`. Used for save, delete, import and export feedback.

Failures (save, delete, export, import, and a CSV import with row errors) use the same pill but stay until the user closes them with a "Fechar" (×) button, show the full error text and are announced with `role="alert"`. On Entry, which has no tab bar, the toast sits above the bottom action area; a failed save or delete stays on Entry. A new toast replaces the current one.

Inside a dialog or form sheet, feedback is an inline `role="status"` line instead of a toast, because a modal hides everything outside it, the toast region included, from screen readers. A failed save in a form is a `role="alert"` line by the field, and the form stays open: a form sheet also covers the toast.

## Formatting

Numbers and dates follow the UI language through `Intl`: English uses `72.4 kg` and `MM/DD/YYYY`, while `pt-BR` and `es` use a decimal comma (`72,4 kg`, `18,6%`) and `DD/MM/YYYY`, with day and month order and names following the language (`seg 09/11`, `9–15 nov` in pt-BR). Weight and length labels carry the account's unit (kg or lb, cm or in). Unavailable values are an em dash. Internal storage and API payloads stay numeric values and ISO dates.

## States

- Empty: Home and History offer "Registrar hoje"; Trends shows the "not enough data" message. The empty History is not drawn in the prototype.
- Validation and error: inline and reserved-space, see Entry.
- Confirmation: discard and delete dialogs, see Entry.
- Feedback: toasts.
- Loading, submitting and request-error states are not drawn in the prototype and are defined in the implementation tasks, following the same patterns: reserved space, no layout shift, errors in text and not color alone.
- Skeletons mark content areas on the first load: a gentle opacity pulse, static under reduced motion, hidden from screen readers while the region is `aria-busy`; spinners are for actions and short messages.

## Open points

- None open.
