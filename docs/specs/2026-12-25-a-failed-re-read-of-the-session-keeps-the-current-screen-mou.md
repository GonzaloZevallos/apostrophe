---
status: draft
---
## Goal

When the owner of a small business comes back to the app in the middle of something and the session cannot be re-read, the screen stays as they left it, so they can carry on without finding their place or typing again. Today a failed re-read of `GET /auth/me` replaces the whole screen with a notice even though `me` had already loaded, and what was typed is lost. After this change, a failed re-read of `me` alone takes nothing off the screen. This is part 1 of 3 of GH-2043.

## Acceptance criteria

- With `me` loaded, when only `GET /auth/me` fails by a dropped request, the nested screen is the same DOM node, text typed in an input is intact, and there is no `GatedLayout` notice.
- With `me` loaded, when only `GET /auth/me` answers 500, the same three things hold.
- With `me` loaded, when a re-read answers 401, `GatedLayout` renders nothing.
- With no `me` data, a `NetworkError` shows `SinConexion` and any other error except a 401 shows `ErrorGenerico`; the existing first-load tests pass unedited.
- After a failed re-read, the Business name, language, Money format and today's date stay those of the last successful read, and nothing new announces the failure.
- The header comment of `GatedLayout.tsx` describes the new order of checks.
- `docs/product/accounts.md` and `docs/product/offline-notice.md` carry the text given in the request, in Rioplatense Spanish, and the job story in their `## Jobs`.
- No test, document or code comment claims that typed text or a form survives when that screen's own reads fail.
- The implementation touches only `GatedLayout.tsx`, `GatedLayout.test.tsx`, `accounts.md` and `offline-notice.md`, and `ci-ok` is green.
- The pull request mentions the non-blocking follow-up "A failed refetch keeps an open form and what was typed".

## Out of scope

- Keeping typed text or a form when a screen's own reads fail.
- The Customer's card and its heading line, which belong to other parts of GH-2043.
- Changes to `networkMode`, retries, `SinConexion`, `ErrorGenerico` or anything under `app/`.
- A new shared helper, an ADR or a Playwright test.

## Decisions

- The job story is also added to `## Jobs` in both definitions.
  - Reason: each capability file lists every job it serves, and the request gave only the behaviour text.
- The rule covers any new read of `GET /auth/me` that fails once `me` has loaded, not only a return from another app.
  - Reason: the seller loses the same work whatever triggered the re-read.
- The computer gets the same behaviour with no work of its own.
  - Reason: the layout is shared and the product is phone first.
- The Spec file the system writes does not count against the four-file limit.
  - Reason: that limit is about the implementation, and the system adds the Spec by itself.

## Risks

A 401 checked after the cached data would leave a Business's data on screen with no valid session.
A different element tree on failure would remount the screen and lose what was typed.
A failed re-read is silent, so the name, language, Money format and today's date can be out of date until the next successful read.

## Screens

The screens come from the design stage. This task adds no new screen, state or text.

## Slices

### session-reread-keeps-screen

#### Acceptance criteria

- With `me` loaded, a re-read of `GET /auth/me` that fails by a dropped request or a 500 keeps the same DOM node and the typed text, with no `GatedLayout` notice.
- With `me` loaded, a re-read that answers 401 renders nothing.
- The existing first-load tests pass unedited.
- `accounts.md` and `offline-notice.md` state the rule and its limits in the same pull request.

#### Risks

- none