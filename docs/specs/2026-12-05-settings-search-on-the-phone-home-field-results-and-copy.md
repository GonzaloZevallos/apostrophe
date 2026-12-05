---
status: draft
---
## Goal

Give the seller on the phone a way to search Settings. Settings has five groups, and the seller can type a word from a setting's name and tap the matching row to open that setting's page in one step, without opening groups one by one. This part wires part 1's `searchSettingsRows` and `useSettingsSearchEntry` into the phone `SettingsHome` through a new `SettingsSearch.tsx`. Search is an extra way in and removes nothing: the Business card, the three shortcuts, the five groups and the bar stay. The computer Settings doesn't change.

## Acceptance criteria

- Step 0 is a stop point. With the field placed under the `h1` and above the Business card, the Design captures of `Configuracion` and `ConfiguracionOscuro` at 320, 375 and 430 px show all three shortcuts fully on the first screen. Otherwise the task stops, goes to the owner, and widens nothing.
- `web/src/screens/settings/SettingsSearch.tsx` is used by `SettingsHome.tsx`. It calls `searchSettingsRows` and `useSettingsSearchEntry` with their signatures unchanged, or any change is made together with part 1's tests and stated in the PR.
- The field is a single `<input>` that is never remounted, with `type=search`, `autoComplete=off`, `enterKeyHint=search`, a font of at least 16 px, placeholder and `aria-label` 'Search settings', and a magnifier icon. The native search cancel button is hidden.
- Search opens on `onClick` or `onChange`, never on `onFocus`.
- 'Cancel' closes search. A × named 'Clear' clears the text only, keeps focus and keeps search open.
- Each result is an `InAppLink` to its row's `to`, with `replace: true` and `state {enteredFrom:'settings'}`, keyed by `row.key`. It shows the registry icon in `--tinta2` with no tile, the label and the group name each on one line with an ellipsis, and a chevron. It is at least 44 px high, has an `:active` state, and its accessible name is the label plus the group name.
- An empty or whitespace-only field shows the Business card, the shortcuts and the five groups.
- While the text finds something or nothing, the Business card and shortcuts are hidden and the results, or 'Nothing found', start right under the field. They come back when the field is empty or search closes.
- The heading slot:
  - It is a `<p>` that is always rendered, with a fixed `block-size` from a token, and is a polite live region that starts empty.
  - It stays empty, with no digit and `aria-busy` true, while either read is pending.
  - Once both reads have answered or failed, it shows '1 result' / '{n} results' or 'Nothing found'.
  - 'Nothing found' replaces the list, with no echo of the text, no suggestion and no button.
- A row hidden by `shownRowsByGroup(ctx)` is never shown as a result.
- The bar stays while searching.
- CSS sits in the existing settings stylesheet under `ajustes-inicio__*`, tokens only, for light and dark.
- Copy:
  - In the `settings` namespace, with the `en-XA` twin regenerated: `search.placeholder` and `search.label` ('Search settings'), `search.cancel` ('Cancel', or a shared Cancel key if one exists), `search.clear` ('Clear'), `search.results_one` ('1 result') and `search.results_other` ('{n} results').
  - 'Nothing found' is registered in `web/src/copy/emptyStates.ts` and rendered from there.
- Screen tests (Testing Library, `fetch` faked):
  - results with the count;
  - no match;
  - typing while `/business` is held lists the matching rows with an empty slot, no digit and `aria-busy` true; the slot fills when the read answers, and also when it fails;
  - the slot is the same node before and after it fills;
  - × keeps search open;
  - a hidden row is never shown;
  - the card and shortcuts hide while the text finds something or nothing.
- Navigation tests (real router, `SettingsNavigation.test.tsx`):
  - a tap and then typing push one history entry;
  - Cancel and back each return to the groups;
  - a result opens its page with `enteredFrom: 'settings'`, and back (or '‹') lands on the groups with search closed;
  - a reload on a search entry shows the groups.
- No front path, redirect or route is added. `SettingsComputer`, `SettingsHomeList` and `useSheetStack` are unchanged. No offender list, tolerance or check is widened.

## Out of scope

- The focus return after Cancel or back, the Design capture rows for search in `screens.json`, the Mobile check walk states, the `web/scripts/docs/front-exclude.json` cleanup and the Mobile check run. All of these are in #1044.
- Search on the computer Settings.
- Searching group headings or row second lines.
- Any error text for a failed read. The Offline notice covers a network failure.

## Decisions

- While the field holds text that finds something or nothing, the Business card and its shortcuts are hidden, and they come back when the field is empty or search closes.
  - Reason: The owner accepted this in Decision 4. With the keyboard up, the card would push the first result under it, which defeats the one-tap job.
- The count reads '1 result' and '{n} results', and 'Nothing found' stands alone, with no echo, suggestion or button.
  - Reason: It follows the Writing standards' short-line rule and stays neutral for any Business (Assume nothing). The seller can still edit the text or tap ×.
- A failed read is handled the same way in search and in the groups, and adds no error text.
  - Reason: Search takes only the output of `shownRowsByGroup`, so it can never offer a row the groups don't show, and the Offline notice keeps its single wording.
- Search is phone-only in this part.
  - Reason: Phone first and invariant 4. The computer still reaches every setting from its own list.

## Risks

The field's height could push a shortcut off the first screen at 320 px. Step 0 catches this before the build, and it goes to the owner.
Part 1's hook needs `SheetRouterProvider`. Screen tests that don't render under it will throw.
The 400 hand-written line cap from Decision 2 is tight. Pulling #1044's work back in would break it.

## Screens

The screens come from the design stage.

## Slices

### settings-search-phone-home

#### Acceptance criteria

- Step 0 captures of `Configuracion` and `ConfiguracionOscuro` at 320, 375 and 430 px show all three shortcuts fully on the first screen with the field in place, or the task stops and goes to the owner.
- `SettingsSearch.tsx` provides the field, opening, Cancel and ×, the results, the heading slot and the hiding of the card and shortcuts, as described in the Spec's acceptance criteria.
- Copy keys exist in `settings` with the `en-XA` twin regenerated, and 'Nothing found' comes from `emptyStates.ts`.
- The screen tests and the navigation tests listed in the Spec pass.
- No route, redirect or front path is added, `SettingsComputer`, `SettingsHomeList` and `useSheetStack` are unchanged, and no check is widened.

#### Risks

- shortcuts-off-first-screen
- sheet-router-provider-required
- line-cap