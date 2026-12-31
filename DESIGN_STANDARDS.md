# Design standards

The criteria the design roles apply to every screen, and the design rules they work to. This file holds the owner's four criteria and the rules that stay, in full; the Icon and text rule and Design capture are given in full in `docs/product/icon-and-text-rule.md` and `docs/product/design-capture.md`, and their sections below are the entry point. `docs/product/` and the ADRs win over a drawing: where a drawing and a written definition differ, the written definition governs.

## The owner's four criteria

The owner's four product and design criteria. Each one's full text lives where it is listed.

1. Drawing as guide: `DESIGN_STANDARDS.md`, "Drawing as guide".
2. Phone first: `DESIGN_STANDARDS.md`, "Phone first".
3. The primary user, with the priority line: `BRIEF.md`, "Problem and who has it".
4. Assume nothing: `DESIGN_STANDARDS.md`, "Assume nothing", with its test also in `BRIEF.md`.

## Drawing as guide

The drawing is a guide, not an exact spec. A difference from the drawing is fixed only when it changes what the person understands or does. A pixel or layout difference from a drawing that changes neither is not a finding and opens no issue. That judges only the difference from a drawing: a visual fault in the running app is always a finding, with or without a drawing, on phone and computer ("Visual bar").

- A difference from the drawing is a finding only if the owner, on the phone, would read or do something differently. That covers:
  - a change of meaning (wording, label or icon);
  - a control, step or field that is missing, extra or reordered;
  - a figure or state that is hidden or shown differently;
  - a tap target too small.
- A difference from the drawing in colour, contrast or size counts only when it carries meaning or legibility. A status told by colour alone breaks the Stock status rule, and text the owner can no longer read on the phone also counts. Otherwise, a difference from the drawing in colour shade or font weight does not count.
- A difference that breaks a written rule (the icon and text rule, the attention icon, the mobile standard, the Visual bar) is a finding against that rule, not against the drawing.
- `docs/product/` and the ADRs win over a drawing. A difference from the drawing alone, with no written rule broken and no visual fault in the running app, is never a finding. A difference from the written definition always is.
- A product decision held only in a drawing (fixed copy, the order of a flow) binds only once it is written into `docs/product/`. Until then it is a guide like the rest of the drawing.
- Tie-breaker for a difference from a drawing: "would the owner, on the phone, read or do something differently?" If not, that difference is not a finding.

## Phone first

When a choice is needed, the flow working on the phone ships first, and the computer never wins a trade against the phone.

- What ships first is judged by "Working on the phone", which means three things:
  - the flow can be completed on a phone-sized screen;
  - touch targets meet the mobile standard;
  - the gate is green, Mobile check included.
- Meeting that definition does not finish a touched screen, because the "Visual bar" still applies: a visual fault on a screen the task touches is fixed in that task before it merges, and one found elsewhere opens its own issue.

## Assume nothing

The owner's fourth criterion: the app never hard-codes one business's way of working. Each business runs it its own way, through settings with neutral defaults.

- The owner's examples are product type, units, currency, payment methods, pricing rules, channels, and so on. The list is open, so "it isn't on the list" is never a defence.
- A label, unit, field, option list or default drawn as fixed, as the only choice for every business, is a finding. A default that fits only one business is the same finding as a fixed word on screen.
- There are no ready-made business-type presets.
- Sample data and a seller's own data are not findings, for example a variety called "Blue Dream", 3.5 g in a drawing, or a seller's header text.
- Criterion 4 applies to new scoping, design and review. It does not reclassify what exists. Choices already written down are existing assumptions, not findings against new work that follows them: the brief's constraints, the formats and inputs in `CODING_STANDARDS.md` §10, the ADRs and `docs/product/`. #330 sweeps them and #318 makes them customizable.
- New work extends an existing choice when it reuses, unchanged, a word, unit or option list that `CONTEXT.md`, `BRIEF.md` or the code already fixes for every business (for example a new field in grams or whole pesos, or another "cash or transfer" choice). That finding is recorded as a review comment linking #330 (and #318 when the customizable model is what is missing), and the change merges; it does not wait for the sweep.
- Anything the new work adds to or changes in such a choice (a further fixed option, a new unit next to grams), or that appears in none of `CONTEXT.md`, `BRIEF.md` or the code, is the new work's own assumption. Its finding blocks the merge like any finding: before merge, the choice becomes a setting with a neutral default, or the PM rules it borderline and decides with criterion 4's test.
- When the reviewer cannot tell which case applies, they ask the PM before merge, and the PM decides.
- It works alongside "Drawing as guide" and does not reopen it.
- Test: Would this still be right for a business that sells something else, in other units, other ways? If not, it is a finding.

## Choosing from a set

How a screen lets the owner pick from a set of options. The Selector is the control for every set that can grow (`docs/product/selector.md`); chips are the exception.

- A Growable set (options read from the business's data or settings) is always chosen with the Selector, whatever its size. Two options is not an exception.
- Chips and segmented buttons are only for Fixed sets declared in `web/src/components/fixedSets.ts` with a reason. A control that draws chips takes a `FixedSet`; it never maps business data or settings.
- The guard in `web/src/architecture/choiceControls.ts` fails, naming `file:line`, on a chip class, `role="radio"`, `role="tab"` or `aria-pressed` outside `SegmentedChoice`, `Pestanas` and the raw sites registered in `fixedSets.ts`, and on any native `<select>`.
- The guard does not catch a data-mapped list of plain buttons used as a choice, with no pressed state, role or chip class, nor a class name built away from the markup. Review enforces those. The reviewer asks: "Does any new choice map business data or settings to buttons instead of the Selector?" A yes is a finding that blocks the merge.
- Any later picker over business data or settings (GH-318: units, time zone, Money format, Payment methods) is built on the Selector, because the guard bans the native select.

## Icon and text rule

How every screen labels its entries, actions and notices: which controls are icon-only, which are text only and which are icon + text; how long an always-visible line may be; and what may move behind More info. It decides how things are labelled, never what they do.

The full rule, including the attention icon and the tappable notice, is `docs/product/icon-and-text-rule.md`.

## Design capture

The evidence a reviewer uses to judge that a screen looks as designed: the design file and the built app are captured side by side from the screens registry (`scripts/design/screens.json`), with pinned fonts, by `scripts/design/comparisons.mjs`, and when a change needs a before/after pair, the raw captures are compared by exact AE with `scripts/design/ae.mjs` (ADR-0042). It is review evidence attached to a PR and judged by eye; it is never a step of the gate (docs/product/gate.md).

The full text is `docs/product/design-capture.md`.

Los dibujos del rediseño en `pantallas/` son el objetivo de la épica #494; `docs/design/redesign/README.md` los indexa; se copiaron de la rama `design/redesign-2026-10-29` en `25f6cb18`; `fuente/telefono/X.dc.html` y `fuente/compu/X.dc.html` son `pantallas/X.dc.html`. Qué garantiza: `docs/product/drawing-as-guide.md`.

## Palette

The app's colors are the owner's Yerba palette, in a light and a dark theme. The values live in `docs/product/design-system/tokens.css` and `tokens.ts` (and the app's copy, `web/src/styles/tokens.css`); no other file carries a literal color. The contrast table that proves every text pair is in `docs/product/design-system/README.md`.

- **Light:** background `#f6f7f5`, surface `#ffffff`, ink `#15201a`, muted `#56645c`, border `#dce3de`, primary `#1e6b47` and its soft tint `#e2f1e8`, debt `#a35706`, button `#1e6b47` with white text.
- **Dark:** background `#0e1411`, surface `#18211c`, ink `#e7eee9`, muted `#9aaaa1`, border `#2a362f`, primary `#5cc594` and its soft tint `#1f3a2c`, debt `#e8a54b`, button `#5cc594` with dark text (never white).
- **Also in both:** gain `--positivo` (`#1e7a45` light, `#6bd39a` dark), loss `--negativo` (`#c0352b`, `#f07a6e`), primary-dark `--acento-oscuro` (`#14532f`), warm accent `--acento-calido` (`#e3a23b`, text on it is ink only, `--acento-calido-texto`).
- **Derived** (the owner gave no value; each is a tint or shade of the owner's hues): `--tenue`, `--deuda-fondo`, `--deuda2`, `--deuda-linea`, `--critico`, `--critico-texto`.
- **Deviation:** light debt moved from the owner's `#a85a06` to `#a35706` because it read 4.35:1 on the soft tint; the ratio and the move are in the README.
- **Chart series:** `--serie1` to `--serie5`. Light: `#1e6b47`, `#e3a23b`, `#4c7fd0`, `#b8457a`, `#b9c2bc`. Dark, brighter variants of the same hues: `#5cc594`, `#f0b95a`, `#7fa8e8`, `#e07aa8`, `#7f8c85`. A series is a mark, always labelled directly, touching it.
- **Expenses series:** `--gasto1`, `--gasto2`, `--gasto3`, `--gasto-otros`. Light: `#1e6b47`, `#a85a06`, `#1c6fa8`, `#7e8c84`. Dark: `#5cc594`, `#e8a54b`, `#5aa9e6`, `#7e8c84`. Both themes are the values drawn in `Gastos.dc.html` and `GastosOscuro.dc.html`. A series is a mark, always labelled directly, touching it.
- Every text pair is at least 4.5:1 in both themes; decorative borders are exempt.
- **Color never alone:** no state told by color alone: a sign, arrow or word on every gain, loss, debt or state; chart series labelled directly. The color census (`web/src/architecture/colorCensus.ts`) lists every rule that uses a debt, state, gain, loss or series token.

## Logo

The Yerba mark is a white apostrophe on a green (`#1e6b47`) rounded square. It is the same in both themes and in every Business, Language and screen.

- **One source.** `web/public/icons/mark.svg` is the only source of the mark. Nothing under `web/src` copies its markup or path data: the app draws it with an `<img>` of that file.
- **Everything derives from it.** The favicon is that SVG, with `icon-192.png` as the fallback. The PNG icons (`icon-192.png`, `icon-512.png`, the maskable `icon-maskable-512.png` and `apple-touch-icon.png`) are rendered from it by `scripts/design/icons.mjs` (`npm --prefix web run icons`), offline, without editing the SVG. The renderer writes `web/public/icons/icons.json` with the SVG's SHA-256 and each icon's size, never a PNG hash.
- **Maskable and apple-touch** are full-bleed and opaque, with the apostrophe inside the 80 % safe zone. The 192 and 512 icons are the rounded square on transparency.
- **The check** is `web/src/design/icons.test.ts`: it decodes the PNGs, and fails when the SVG changes without the PNGs being rendered again.
- **The installed app does not change:** the manifest's `id`, `name` and `short_name` are never edited by a rebrand.

### Wordmark

The wordmark is "apostrophe" in lower case, Geist 600, with the ’ (U+2019) in `--acento` (`#1e6b47` in light, `#5cc594` in dark). `BrandMark` (`web/src/components/BrandMark.tsx`) draws it, with the mark from `mark.svg`; it is the only place either is drawn.

- **Where it shows.** The mark with the wordmark (the lockup) goes at the top of Sign in, of both invitation screens (new Business and joining one), of the first Onboarding step, and above "+ New sale" in the computer's side rail. The mark alone goes inline at the start of Home's header on the phone, and only when the business name fits whole beside it: CSS decides, by wrapping the mark onto a clipped second line, so the header never gets taller and the name never loses a character. Nowhere else: no other Tab root, card, detail, Sheet, Catalog, Sale bill or Telegram text.
- **Not a control.** Tapping the brand does nothing: no link, no hover or press state.
- **Fixed name.** Its accessible name is "apostrophe" in every Business, theme and Language, the Test locale included (`brand.wordmark` and `brand.mark.label` are verbatim keys). Beside the wordmark the mark is decorative and the ’ is `aria-hidden`; alone in Home's header the mark is an image named "apostrophe" while it is visible.

## Theme

The owner's decision of 2026-10-29 wins over ADR-0026 (the ADR is not edited here).

- **Automatic by default.** With nothing stored the app follows the phone's light or dark setting live, and re-checks when the seller comes back to the app.
- **A stored choice wins.** Light or Dark is chosen only in Settings → Appearance (Theme: Automatic, Light, Dark) and stored on that device as `tema` = `claro` or `oscuro`. Automatic is no key; any other value or a storage error also reads as Automatic.
- **The attribute is the resolved theme.** No `data-tema` on `<html>` is light, `oscuro` is dark. Only `web/src/theme.ts` writes it and the key; only `web/src/theme/systemTheme.ts` asks the system.
- **Old choices.** An old Dark still opens dark. An old Light stored nothing, so it now follows the phone.
- **Other tabs** pick up a change when they next load; there is no live sync between windows.
- **Accepted cost:** one light frame on a dark phone with nothing stored. A device that cannot report its setting reads light.

## Mobile standard

This section is a pointer and holds none of the standard's requirements.

- The mobile standard is `CODING_STANDARDS.md` §10 "Phone", the one authoritative text. The design README's "En el celular" restates it; where the two differ, §10 wins.
- §10's requirements and checks are written rules, not differences from a drawing, so the test in "Drawing as guide" never exempts them.
- The Mobile check itself is in `docs/product/mobile-check.md` and `docs/product/gate.md`.

## Typeface

Geist is the typeface of every screen, at weights 400, 500, 600 and 700, bundled with the app through `@fontsource/geist` (imported only in `web/src/main.tsx`): the app fetches no font from outside the installation. `--fuente` is `'Geist', system-ui, -apple-system, sans-serif` and is the same in `docs/product/design-system/tokens.css`, `tokens.ts` and `web/src/styles/tokens.css`. The drawings in `pantallas/` still name Plus Jakarta Sans; a design capture answers that request from the self-hosted Geist files, so both sides are drawn in Geist (ADR-0042).

### Tabular figures

A figure the eye scans down a column, along a row or in a total draws its digits tabular: one rule in `web/src/styles/app.css` sets `font-variant-numeric: tabular-nums` on the figure classes (`cifra-xl`, `cifra-l`, `cifra-m`, `cifra-s`, `cifra-n`), and never on `html`, `body` or `:root`. Covered: money, quantities in grams, percentages shown as figures and Days left. Not covered: dates and times, phone numbers, a count inside a sentence ("3 customers", "and 3 g without cost") and free text. The Mobile check enforces it in the rendered page with the `tabular-figures` rule: a visible element whose whole text is a figure and whose computed `font-variant-numeric` lacks `tabular-nums` fails. That rule has no offenders file; a violation is fixed by putting the figure in its class, never listed.

## Visual bar

The owner's rules for every screen of the running app, on the phone and on the computer unless a rule says otherwise. A screen task reads this section first.

1. **Nothing overlaps, is cut or touches an edge.** Fails: less than 8 px between a control and a divider, an edge or another control; an open list, a focus outline or a label covered or cut. Passes: at least 8 px, and all three seen whole. Test: `web/e2e/mobile.spec.ts` rules `answer-covered`, `h-scroll` and `name-overflow`, at phone sizes; `web/e2e/sharedControls.spec.ts`, at phone widths only, for the gap between a payment method's name and its "Move … up" button; review for the rest, including the general 8 px, open lists and focus outlines.
2. **Nothing shared moves.** Fails: an element repeated across screens (initials, title, bottom bar, side menu, Close, main button) whose box differs between screens or while loading; hover, focus or selection that changes a size or a place. Passes: the same box on all of them, also while loading. Test: `web/e2e/nothingSharedMoves.spec.ts`, on the phone for the initials, title or date, header row, bottom bar and + of the five Tab roots at 320 and 390 px, light theme, in five states (loading, error, empty, data, offline), and on the computer for the side rail and the root page titles at 1280 px, light theme, with data only, where the test holds the title tops listed in `TITLE_TOP_OFFSETS` at their listed offsets from Analysis, so it does not prove that those tops are equal; the list grants no exception. Also `mobile.spec.ts` rules `chrome-shift` and `content-shift` when data arrives, at phone sizes, and `web/e2e/sheetHeader.spec.ts` for the Close and title edges on the forms it opens. Review for the rest: other screens, the rail in other states, dark theme, hover, focus and selection.
3. **One control, one look.** Fails: a screen that makes its own search, date, form field, text link, main button or money prefix. Passes: each is one shared piece with one height, padding and type. Test: `sharedControls.spec.ts`, at 320 px only, for the side padding of the icon-and-word buttons it opens and the size of the +; review for the rest, including the computer.
4. **Nothing as the browser draws it.** Fails: a frame, clear button, date text or focus outline left as the browser draws it. Passes: each drawn by the app. Test: `mobile.spec.ts` rule `raw-control` (native fieldset frame, native search clear button, unpadded textarea), at phone sizes; review for the rest, including date text, focus outlines and the computer.
5. **Rows line up.** Fails: a row's lines with different left edges, its figures with different right edges, or a row that grows because of a button. Passes: one left edge, one right edge and no growth. Test: review.
6. **Rows behave alike.** Fails: an action one kind of row offers and the others in the list do not; a row that stands for something with its own page and does not open it. Passes: every kind offers it, and the row opens the page. Test: review. Origin: #1948.
7. **Pinned main button.** Fails: on a phone form, a main button that is not fixed at the bottom or has no space around it; content showing below a fixed button; a last row that cannot be scrolled fully into view. Passes: the button stays fixed with space around it, as part of a solid band down to the bottom bar. The Sheet's pinned action and its known exceptions are ADR-0062. Test: `web/e2e/settings.spec.ts`, on the phone, for position and nothing covered in Business, Prices, Currency and decimals and Integrations, and in Catalog message only that a refusal text ends above the button and that the button is unpinned with the keyboard open; review for the rest, including the button's fixed position in Catalog message, the solid band and Sheets. Origin: #1947.
8. **Row actions by sliding.** Fails: on the phone, a list row's action drawn on the closed row, or reachable only by sliding; on the computer, an action the row has that is not visible. Passes: on the phone, sliding the row reveals its actions, and a keyboard and a screen reader reach them another way; on the computer they stay visible. The rule does not by itself justify adding an action. Test: review. Origin: #1834.
9. **Order by dragging.** Fails: the seller's own order set with arrows or with "Up" and "Down", or with no keyboard way. Passes: it is set by dragging, and also by keyboard. Test: review. Origin: #1836.
10. **Computer layout** (computer only). Fails: a stretched phone screen, forms of different widths, an off-centre dialog or unbalanced panels. Passes: its own layout, with one form width, centred dialogs and balanced panels. Test: review.
11. **Questions open in the middle** (computer only). Fails: a question that stops the seller and has to be scrolled to, sits under something else or is too wide to read. Passes: it opens in the middle of the window, above everything, at a readable width. Test: review. Origin: #1894.
12. **Composed as a whole** (computer only). Fails: a screen that opens on an empty half with an instruction, columns that do not share edges, or a browser scroll bar in the middle. Passes: it opens on something useful, with shared edges and no such bar. Test: review. Origin: #1899.
13. **A field looks like a field** (phone and computer). Fails: a field that cannot be told apart from its background, or an empty one that does not say what goes in it. Passes: it reads as a field on whatever background it stands, and says what goes in it. Test: review. Origin: #1895.
14. **Say it before saving** (phone and computer). Fails: what the seller enters does not fit what the business has, and the app is silent until saved. Passes: the app says so before saving; it informs and does not by itself forbid saving. Test: review. Origin: #1896.
15. **Quiet highlight** (phone and computer). Fails: a heavy box, a side bar, or a highlight that differs between places. Passes: a thin accent line on a field and a soft rounded fill on a row, the same everywhere. A pressed row, and a row in the middle of a gesture, meet the same bar as a resting one: no fill that touches text, no square block, no gap between a row and its action. The evidence of a task that adds or changes a gesture includes captures pressed, half way and pulled past its end. Test: `web/e2e/slidingRowLook.spec.ts` for a debtor's row, in light and dark at 320, 390 and 430 px: no pressed or focus fill half way and open, and no focus fill back at the start with the finger down; `web/e2e/slidingRowEdge.spec.ts`, at 320, 390 and 430 px in light and dark, for the last action's colour past the end of a sliding row; `web/e2e/customerRowPress.spec.ts`, for the pressed row of the phone's Customers list (its fill, radius, side shadows and clearance from the figures, in both themes at 320, 390 and 430 px, with a real finger held and `:active` forced); review for the rest. Origin: #1895.
16. **Say why a figure changed** (phone and computer). Fails: a figure the app changes by itself with no reason next to it. Passes: the reason is next to the figure. Test: review. Origin: #1897.
17. **A word matches the data.** Fails: a price or quantity with a fixed "g" or another Unit than its Product's. Passes: it shows its Product's Unit. Test: review.
18. **Looked at, not assumed.** Fails: a touched screen delivered without being opened in one of these views. Passes: before delivery, whoever builds opens every touched screen at 320, 390, 1024, 1280 and 1440, light and dark, with long, empty and loading content. Test: review.
19. **Newest first.** Every list of things that already happened goes from newest to oldest. The only exception is a list whose own job is to deal with the oldest first: "Owed to you" in Customers and Home, the Record payment preview, and the Reminder with its Sales still owing. Charts are not lists and stay left to right. Fails: any other such list that shows the oldest first. Passes: the newest is first. Test: `web/src/screens/clientes/accountRows.test.ts` and `ClienteFicha.test.tsx` for the Customer account; review for every other list. Origin: #1946.
20. **A price names its own Unit** (phone and computer). Fails: a Unit shown with a price that is not its Product's own, such as a fixed one, or `gram` assumed when the Unit is missing or unknown. Passes: the Unit shown is the Product's own; with a missing or unknown Unit the amount stands alone. An amount shown alone is not a fault. It narrows rule 17 for prices, adding the missing or unknown Unit and the automated test; quantities stay under rule 17. Test: `web/src/architecture/fixedPriceUnit.test.ts` for the English copy texts and the readers of the six price-Unit keys; review for the rest. Origin: #2209.

### How the bar applies

- A touched screen is one whose look or behaviour the change alters, through a shared piece too. All its faults are fixed in that task, even older ones or ones that already have an issue.
- Until #1834 and #1836 are delivered, a task that touches a screen without the slide or the drag names that issue and need not build it, as long as it does not make the fault worse. A new list or row gets no exception. Each exception ends when its issue is delivered.
- A plainly broken result that no rule names is still a fault. A matter of taste or a doubt goes to the owner without blocking.
- A rule's stated result wins over an older drawing. If the rule leaves open a visible choice that departs from an approved drawing, the owner decides.
- The change that builds a rule updates the written definition of that screen. A head-on conflict with an ADR goes to the owner.
- A required view nobody looked at is not a pass: the task does not merge until someone looks or the owner accepts the gap. A state that cannot occur is reported as not applicable, with the reason.
- Exceptions backed by an ADR (for example ADR-0062) or a dated owner decision stand. Other notes in product docs and lists of known offenders in tests excuse nothing. A new exception comes only from the owner, with a date.
- Maintenance: the issue that fixes an owner's correction also adds or sharpens the rule here, in the same pull request.
