---
status: draft
---
## Goal

Make `web/src/components/DateRow.tsx` the one shared date field, with limits, an error and the year, and bring its two current users up to it: the Expense form and the stock entry summary. A seller who records something that may not have happened today can then see at a glance which day and year it will be filed under, and save it without filing it under the wrong one. Price and Record payment gain only the year in their date text.

## Acceptance criteria

- In `DateRow`, today reads "Today dd/mm", another day of the current year reads `dd/mm`, and a day of another year reads `dd/mm/aaaa`, all computed from the `today` prop and never from the device's clock.
- `chipDate` keeps its name and uses `formatDate(iso, todayIso)` for every day but today, and `web/src/format/dates.test.ts` covers this year, another year (`15/10/2025`) and today.
- An empty `value` shows only the label.
- `DateRow` takes `value`, `today`, `label`, `onChange`, `min?`, `max?`, `required?`, `allowEmpty?`, `disabled?`, `describedBy?`, `error?` and `onRefused?`, with no variant or class prop, and `today` sets no limit by itself.
- Expense and the stock entry summary pass `max={today}` and are required, and the dates each accepts and sends are the same as before.
- `onChange` is never called with a day outside the limits, an unreal day, or `''` without `allowEmpty`, and the visible text is always the caller's `value`.
- Typing a year that reports `0002`, `0020`, `0202` and then `2026` never wipes the input or raises an error part way, both with a `min` and without one.
- `onRefused` fires on change once the year is 1000 or later, and an out-of-limits day with a smaller year is judged on blur.
- On blur, an empty or unreal draft is dropped, and an out-of-limits day stays in the input with `onRefused` and is dropped without it.
- Emptying the input after a refused day and leaving it returns to the accepted day and calls `onChange(value)` once, and a changed `value` prop drops the draft.
- The input is labelled, has `autocomplete="off"`, lists the visible day, then `describedBy`, then the error in `aria-describedby`, sets `aria-invalid` on error, and is not remounted when an error appears.
- On Expense, with a later day or an empty value in the input, Enter sends no request; leaving the field brings back the last accepted day, and a click on Save sends that day. This is checked in a real browser.
- Expense shows no message of its own for a later day.
- In the stock entry summary, a later day is refused with its reason under the row, stays in the native input, and blocks submitting by click and by Enter.
- `EntrySummary.tsx` has no `useEffect`, ref or `querySelector` for `aria-describedby`, and still reports `{ kind: 'valid', date }` and `{ kind: 'future' }`.
- The shared CSS in `web/src/styles/app.css` gives the field a row of at least 44 px, a 16 px input, at least 8 px to any edge or neighbour, a value that neither wraps nor shrinks, and the focus, error and disabled looks the request describes, with no screen-specific override.
- The native date text stays hidden through its text fill, not through `opacity: 0`, and the comment that cites `.fecha-fila__input` is reworded.
- The Playwright project `dates-en-us` (locale `en-US`, 390x844) matches only `web/e2e/datesEnUs.spec.ts`, `secure-origin` ignores that file, and `web/src/architecture/e2eShape.test.ts` asserts the project.
- `web/e2e/datesEnUs.spec.ts` checks on Expense "Today dd/mm", `dd/mm`, `dd/mm/aaaa` and a fully transparent computed `-webkit-text-fill-color`.
- The field keeps its role and its accessible name "Date", and any e2e landmark that moves is migrated in the same diff.
- `docs/product/expenses.md` carries the two wordings the request gives, and no other mention of the form's date there reads only "Today".
- `docs/product/shared-controls.md` holds exactly one "Fechas" section and its job.
- The delivery lists the Expense form as looked at in 320, 390, 1024, 1280 and 1440 px, in light and dark.
- The delivery lists Price and Record payment as looked at once each with a day of another year, at 320 px in light and dark, with the date readable in full and its row unbroken.
- The delivery states that the stock entry summary is covered by component tests only.

## Out of scope

- Moving Price, Record payment, Stock entry and Take from stock to the shared date field.
- Any change to Sales or New sale.
- A new message on Expense for a later day.
- A `min` on Expense or on the stock entry summary.
- Wiring the stock entry summary into a screen.
- Editing or committing generated docs.

## Decisions

- Enter on Expense may be blocked by the browser while the input holds a later day or is empty.
  - Reason: it is a computer-only case that loses nothing typed elsewhere and keeps the seller from filing under a day they did not mean.
- The rule that the device's text is never visible covers the date written in the field, not the browser's validation hint.
  - Reason: the hint belongs to the browser, and replacing it would add a message Expense does not have today.
- Price and Record payment get one look at 320 px with a day of another year, without a new permanent browser test.
  - Reason: a year the seller cannot read defeats the job, and their fields move to the shared one in later parts.
- A date that does not fit on Price or Record payment gets the smallest fix that keeps the approved look, and a visible departure from a drawing goes to the owner.
  - Reason: redesigning those fields is not part of this task.
- A half-typed year before today still counts as an accepted day where there is no `min`.
  - Reason: the dates each form accepts must not change, and the row now shows the year.
- The "Fechas" section comes from the approved definition of `docs/product/shared-controls.md`, with commit `e036070c2` only as a reference.
  - Reason: the file must hold one section, and the approved definition already includes the interview's precisions.

## Risks

- If a seller types a later year on Expense, a half-typed year such as `0202` may remain as the last accepted day, and a click on Save would send it. The row shows that year. The current code appears to behave the same way, but this has not been run.
- The browser blocking Enter on Expense comes from reading the code and has not been run.
- The Enter state on Expense has not been compared with any approved drawing. If a drawing shows something different, the owner decides.
- The longer date on Price and Record payment may not fit at 320 px.
- The stock entry summary has no browser coverage until it is wired into a screen.

## Screens

The screens come from the design stage.

## Slices

### shared-date-field

#### Acceptance criteria

- `DateRow` implements the limits, the error, the year and the draft rule, with its look only in the shared CSS.
- The Expense form and the stock entry summary use it through props only, and accept and send the same dates as before.
- `chipDate` shows the year for a day of another year, so Price and Record payment show it too.
- The `dates-en-us` browser project passes on the Expense form.
- `docs/product/expenses.md` and `docs/product/shared-controls.md` describe the delivered behaviour.

#### Risks

- half-typed-year-stays-accepted
- enter-on-expense-not-run
- longer-date-may-not-fit-at-320