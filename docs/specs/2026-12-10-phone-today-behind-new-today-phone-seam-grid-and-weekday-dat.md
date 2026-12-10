---
status: draft
---
## Goal

Lay the base of the new phone Today (GH-497) behind a constant, `NEW_TODAY_PHONE`, that ships false. The base is the `TodayPhone` tree with its header (a weekday date line from the Business day, the inert Editar slot, the Settings avatar and the Home | Analysis switch) and an empty 2-column card grid. It is built for the owner of a small business who opens the app on the phone between orders. It answers "which day is it, in my business?" and gives the later cards a place to sit. Nobody sees any change until part 10 of GH-497 flips the flag.

## Acceptance criteria

- `web/src/screens/inicio/HomeLayout.tsx` exports `NEW_TODAY_PHONE = false`, and no other module reads it.
- With the constant true, below 900 px and on `/`, `HomeLayout` mounts `TodayPhone` in place of the current phone header and body, while `/analysis`, the computer and every flag-false case keep the current header and body.
- With the constant false, a `HomeLayout` test shows the current Home mounted on phone and computer and no `TodayPhone`.
- `TodayPhone` lives in `web/src/screens/inicio/today/` and takes no flag.
- The `TodayPhone` header renders, in order: the date line, an empty Editar slot with no text, no accessible name, no role and nothing focusable, then `SettingsAvatar` and `HomeViewSwitch` unchanged.
- The `TodayPhone` tree has exactly one visually hidden h1 with today's text, and the date line is plain text, not a heading.
- `formatDateLine(iso)` returns "{weekday} {day} {month}" in English, for example "Thursday 29 October" or "Thursday 1 October", with no leading zero, no comma and no year.
- `formatDateLine` takes no language argument, reads only the ISO date from `me.today`, and works out the weekday from the calendar date, independent of the phone's clock and time zone.
- The weekday and month words come only from `web/src/copy/inicio.ts`.
- A unit test of `formatDateLine` covers every weekday, every month and single-digit days, and runs in a time zone other than UTC.
- A Testing Library test of the `TodayPhone` header checks that the Business day is shown even when the phone's clock says another day, that there is one hidden h1, that the slot has no name and nothing focusable, and that the only interactive elements are the avatar and the two switch options.
- Below the header there is an empty 2-column grid with a modifier that lets a wide card span both columns, with no placeholder text and CSS that uses tokens only.
- The new modules are listed in `web/scripts/docs/front-exclude.json` (D-62e6dc23).
- `formatTodayLong` and the current header stay unchanged.
- `docs/product/results.md` describes the header section, marked as the tree behind the flag.
- The CI job `ci-ok` is green, and the diff touches `web/src/copy/inicio.ts` and `docs/product/results.md`.

## Out of scope

- The Today cards (sales, owed, stock, So far, Money in, Best sellers, month Profit) and any placeholder in the grid.
- How the owner reaches Week and Month from the new tree, and how Analysis looks under it.
- Any function behind the Editar slot (#327).
- Wiring the new modules into a screen, flipping the flag, and deleting `formatTodayLong` (part 10 of GH-497).
- A mobile e2e run of the new tree.
- Any API change, and any change to the computer layout.

## Decisions

- The flag picks the tree by route: with it true on a phone, `/` mounts `TodayPhone` and `/analysis` keeps the current header and body.
  - Reason: the Today, Week and Month tabs live inside the body `TodayPhone` replaces, and a flag meant for Today must not take Analysis away from the owner.
- The weekday is computed from the calendar date itself, never by parsing the ISO date into a local-time Date.
  - Reason: never using the phone's clock has to hold on a phone set to another time zone too, where local parsing can shift the day.
- The grid ships empty, with no placeholder or empty-state text.
  - Reason: nobody sees it while the flag is false, and placeholder copy would have to be deleted when the cards arrive.
- No horizontal scroll on the new tree is measured by the mobile e2e check in the part that flips the flag.
  - Reason: no e2e test can reach the tree while the constant is false, so this part's tests check the header's structure.
- The screen keeps exactly one visually hidden h1 with today's text, and the date line is plain text.
  - Reason: the app relies on one h1 per screen, and the date is information, not a title.

## Risks

`formatDateLine` could be off by one day if the weekday is read from a local-time Date; the non-UTC unit test guards against it.
The new modules could fail the front docs check if they are missing from `front-exclude.json`.
The Week and Month tabs can't be reached from the new tree while the flag is on in a preview; this is accepted because the flag ships false.

## Screens

The screens come from the design stage (`Inicio.dc.html` and `InicioOscuro.dc.html`, used as a guide).

## Slices

### today-phone-header-and-grid

#### Acceptance criteria

- `NEW_TODAY_PHONE = false` is exported and read only in `HomeLayout.tsx`, and with it false the current Home is mounted, as the `HomeLayout` test shows.
- With it true, below 900 px and on `/`, `TodayPhone` replaces the current phone header and body, while `/analysis` and the computer keep the current ones.
- The `TodayPhone` header has a date line from `formatDateLine(me.today)` such as "Thursday 29 October" as plain text, an empty inert Editar slot, `SettingsAvatar` and `HomeViewSwitch` unchanged, and exactly one hidden h1, as a Testing Library test checks.
- `formatDateLine` passes a unit test that covers every weekday, every month and single-digit days, run in a time zone other than UTC, and its words come only from `web/src/copy/inicio.ts`.
- There is an empty 2-column grid with a modifier that lets a wide card span both columns, and its CSS uses tokens only.
- The new modules are in `front-exclude.json`, `docs/product/results.md` has the header section marked as the tree behind the flag, and `ci-ok` is green.

#### Risks

- weekday-timezone-shift
- front-exclude-missing-entry
