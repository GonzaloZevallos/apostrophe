---
status: draft
---
## Goal

Gives the seller a heading slot under the phone Settings search field. When the seller types a search, it shows how many settings matched ("1 result", "{n} results") or "Nothing found". It only shows this once the two reads behind the shown rows (`/business` and `/pricing-settings`) have answered or failed. The seller can then tell a real no-match from a slow or failed read without scrolling, and either open the right setting in one tap or try another word. This builds on the #1029 search and doesn't change what that search matches or how it is kept in the history.

## Acceptance criteria

- `SettingsSearch.tsx` renders a `<p>` heading slot that is always present. It is a polite live region (`aria-live="polite"`) and is empty on the first render.
- The slot is the same DOM node before and after it fills.
- While the field holds text that isn't only spaces, the slot takes a fixed `block-size` from a design token. With the field empty or search closed, it stays in the page but takes no space.
- While `/business` or `/pricing-settings` is pending, the slot is empty with no digit, the content has `aria-busy` true, and the matching shown rows are still listed.
- If no shown row matches while a read is pending, the area under the field stays empty and "Nothing found" is not shown.
- Once both reads have answered or failed, the slot shows "1 result" or "{n} results", where n is exactly the number of results listed.
- Once both reads have answered or failed and nothing matches, the slot shows "Nothing found" and no list is rendered below it.
- A failed read fills the slot the same way and adds no error text.
- "Nothing found" is registered in `web/src/copy/emptyStates.ts` and rendered from there. It has no echo of the typed text, no suggestion, no button, no illustration and no Attention icon.
- The copy keys `settings:search.results_one` ("1 result") and `settings:search.results_other` ("{n} results") exist, and the `en-XA` twin is regenerated.
- The slot is one caption line in secondary ink with the small-text token, directly under the field and above the list, left-aligned with the results. The count is not in Tabular figures.
- The slot's CSS lives under `ajustes-inicio__*` in `web/src/styles/app.css`, uses tokens only and works in light and dark.
- While the field holds text that isn't only spaces, the Business card and its three shortcuts stay hidden, as in #1029.
- The computer Settings, the front-end routes, the API requests and the signatures of `searchSettingsRows` and `useSettingsSearchEntry` are unchanged.
- The Testing Library tests (with `fetch` faked) cover:
  - results with the count;
  - no match;
  - typing while `/business` is held: rows listed, slot empty with no digit, `aria-busy` true, and the slot fills when the read answers and also when it fails;
  - the same node before and after the slot fills;
  - the slot as a polite live region that starts empty and takes no space when idle.

## Out of scope

- Search on the computer Settings.
- Any error text for a failed read.
- Changes to what the search matches, how it matches, or its history entry.
- Changes to the Business card or the shortcuts beyond hiding them, as decided on #1029.
- Returning focus after Cancel or back, the Design capture rows for the search, the search states in the Mobile check walk, and the `front-exclude.json` cleanup (all owned by #1044).

## Decisions

- The slot takes its fixed height only while text is being searched. When idle it stays in the page but takes no space.
  - Reason: Phone first. A blank band would push the Business card and shortcuts down and risk losing them from the first screen at 320 px, which #1029 guards.
- The count and "Nothing found" share one quiet caption line in secondary ink with the small-text token, directly under the field. The count is not in Tabular figures.
  - Reason: It answers "did my search work?" without competing with the results. It is a number inside a sentence, which the glossary keeps out of Tabular figures.
- "Nothing found" is plain text, with no illustration and no Attention icon.
  - Reason: No match is not a failure and doesn't ask the seller to act, so the Icon and text rule keeps the icon off. The existing ways out (edit, ×, Cancel) are enough.
- Every change of the slot is announced politely, with no debounce. The empty loading state is never announced.
  - Reason: It matches what is on screen, and because the slot stays empty while a read is pending, the seller never hears a count that could change.
- While a read is pending and no shown row matches, the area under the field stays empty rather than showing "Nothing found".
  - Reason: Success criterion 2: the seller never sees a "Nothing found" that could turn out wrong.

## Risks

The slot's position, its hidden-when-idle behaviour and the plain "Nothing found" look have no declared drawing. Their drawing check is `unverified` and goes to the owner.
Collapsing the idle slot by unmounting it would break the "same node" requirement and the live region's announcements. Its space must be toggled without remounting.
The first-screen check at 320 px with the slot in place is captured only by #1044.

## Screens

The screens come from the design stage.

## Slices

### settings-search-heading-slot

#### Acceptance criteria

- The heading slot under the phone Settings search field is a single, always-present, polite live region that starts empty. It takes a fixed token height only while searching and no space when idle.
- The slot stays empty with no digit while either read is pending. It shows "1 result", "{n} results" (equal to the results listed) or "Nothing found" (which replaces the list) once both reads have answered or failed.
- "Nothing found" comes from `emptyStates.ts`. `settings:search.results_one` and `settings:search.results_other` exist with `en-XA` regenerated. The CSS is token-only under `ajustes-inicio__*`, in light and dark.
- The required Testing Library tests pass, and the computer Settings, the routes and the API requests are unchanged.

#### Risks

- unverified-drawing-check
- slot-remount-breaks-live-region
