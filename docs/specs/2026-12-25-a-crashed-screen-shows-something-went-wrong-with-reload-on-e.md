---
status: draft
---
## Goal

When a screen crashes while drawing, anyone using the app, signed in or not, reads "Something went wrong." and reloads with one tap, instead of landing on the router's default error page. The card already exists. This task (part 2 of 2 of GH-2024, blocked by #2035) puts it on every route, hides the dead copy of the screen behind a crashed form, and proves both. The phone comes first; the computer is covered too.

## Acceptance criteria

- Every route in `web/src/router.tsx` that draws something has `<CrashScreen />` itself as its `errorElement`, with no wrapper, and a test over `router.routes` fails when one is missing or of another type.
- When a screen, a section layout, `Shell`, `GatedLayout`, `Root`, `OnboardingLayout` or a public screen throws while drawing, exactly one alert shows "Something went wrong.", and neither the thrown message nor the router's default page appears.
- A crashed screen or section layout (Home, Settings, Products, Customers) keeps the Navigation where that address normally shows it.
- A crash in `Shell`, `GatedLayout`, `Root` or `OnboardingLayout` shows the card without the Navigation, and so does a crash in Sign in, Invitation or Reset.
- Reload does a full page load of the same address through `reloadPage()`.
- With a crashed Record payment, no `[inert]` pane and no `.behind-pane` is visible at a phone or a computer width.
- With a crashed New product at computer width, the Products list is still present and not inert.
- At computer width, the card of a crashed Record payment is as wide as `.cobro-paneles`, within 1 px.
- The pane rule in `web/src/styles/app.css` sits outside any media query, uses a descendant `:has(.crash-screen)` on its three selectors, and is guarded by `web/src/components/CrashScreen.css.test.ts` together with the existing width check.
- The browser spec shows that its pane check can fail: with the pane rules deleted, at least one deletion is confirmed and a pane becomes visible.
- The Mobile check walks the state `sale/crash-card` with no `offendersAs`, and no mobile offender list gains an entry.
- The entries for `CrashScreen.tsx` and `reloadPage.ts` are gone from `web/scripts/docs/front-exclude.json`.
- Nothing reads the caught error, shows technical text, or adds a console or report call, and no production code gains a switch only to make a screen throw.
- Existing messages and their keys are unchanged, and the card does not use `common:genericError`.
- `docs/product/crash-message.md`, `docs/product/error-records.md` and `CONTEXT.md` describe the card as delivered, and keep Go to Home and the card outside the routes marked Planned.
- `docs/evidence/GH-2024/crash-screen.png` shows the crashed sale detail, the crashed Record payment and "That's gone", on phone and computer, in light and dark.
- The diff touches every path the request lists under `required_paths`, and the pull request check `ci-ok` is green.

## Out of scope

- A Go to Home action on the card.
- Drawing the card for a failure outside the routes.
- Recording the crash or finding out why it happened.
- Failed requests and lost connection, including the Offline notice.
- Recovering what was typed before the crash, such as a Sale in progress.
- Redesigning the card or changing its texts.

## Decisions

- Success for Reload is the full load itself; if the cause is still there, the same card shows again.
  - Reason: the card cannot fix the cause, and promising that it does would be false.
- The card makes no promise that typed work survives.
  - Reason: Reload is a full load, and a Sale in progress lives only in memory.
- A form or Sheet that normally has no bar on the phone does not gain one when it crashes.
  - Reason: the Navigation stays where the address normally shows it, and Reload is the way on.
- An unknown address keeps leading to Home, as it does today.
  - Reason: this task changes what a crash shows, not where addresses lead.
- `Crash message` becomes a glossary term.
  - Reason: the capability file is named after this concept, and it must not be confused with the Offline notice or an Error record.

## Risks

The change sits exactly at the size cap (15 of 15). One more document or image goes over; the only allowed cut is the browser proof.
Nobody has run the walk state `sale/crash-card`. If the stubbed sale does not draw the card, another `card` route has to be used.
The browser spec runs only in CI, so a failure there shows up late.
The product definition was written without reading commit `ea8e391a5`, so the two texts must be reconciled when the commit's changes are applied.
If a screen crashes every time, Reload shows the same card again until Go to Home exists; where the Navigation is shown, it is the other way out.

## Screens

The screens come from the design stage.

## Slices

### crash-card-on-every-route

#### Acceptance criteria

- Every route that draws something shows the card exactly once when it crashes, with the Navigation kept where that address normally shows it and absent when `Shell`, `GatedLayout` or `Root` crashes.
- Reload does a full page load of the same address.
- No dead pane is visible behind a crashed form at a phone or a computer width, and a live list stays usable.
- The wiring and the pane rule land together.
- The browser spec, the walk state and the capture sheet are in the same pull request, and `ci-ok` is green.

#### Risks

- none