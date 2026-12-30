---
status: draft
---
## Goal

A seller whose bot is already set up can get today's Catalog in their own Telegram chat, through the API, using the saved Bot settings and changing nothing. They can then read it as their Customers would, before they do, without risking what already works. This is part 1 of 9 of GH-2320 and delivers only the route `POST /pinned-catalog/test/saved`; a later part adds the "Send me a test" button.

## Acceptance criteria

- `POST /pinned-catalog/test/saved` sends today's Catalog to the saved own chat with the saved token and answers 204.
- The route declares no request body, and a body such as `{}` is ignored. The token and the chat come only from the saved Bot settings, and the Business only from the Session.
- For the same data, the text and bold sent equal what Publish sends, including the empty Catalog.
- On success and on every refusal there are 0 writes and 0 calls to the channel, and the only send goes to the saved own chat.
- The send succeeds with no channel saved.
- With no saved token it answers 422 `pinned_catalog.token_required`, also when the own chat is missing too, and sends nothing.
- With a saved token and no saved own chat it answers 422 `pinned_catalog.own_chat_required` and sends nothing.
- A text over Telegram's limit answers 422 `pinned_catalog.too_long` and sends nothing.
- A Telegram rejection answers 422 with the code Test it gives for that cause: `pinned_catalog.token_invalid`, `pinned_catalog.own_chat_not_started`, `pinned_catalog.own_chat_not_found` or `pinned_catalog.test_failed`.
- Telegram down, a 429 or no connection answers 422 `pinned_catalog.telegram_unreachable`.
- The token appears in no response, log or error.
- `send_saved_test` receives no settings writer and no pin recorder, takes the per-Business lock, and shares one private send with `test_send`.
- The route is in the isolation sweep, the gated-route test, the contract shapes and `tests/fixtures/openapi_snapshot.json`.
- Test it's own tests pass unchanged.
- `docs/product/pinned-catalog.md` says in Spanish that the API can send a test with the saved settings, only to the own chat, writing nothing, and that no screen offers it yet.
- No generated file, such as `docs/api/**`, is committed.
- The CI check `ci-ok` is green.

## Out of scope

- The "Send me a test" button, its readiness read, where its result shows, and every other screen change.
- First-time setup and changing the bot or the chats, which stay with Test it.
- Any change to Publish, Upkeep or what Test it does.
- New error codes.

## Decisions

- This send does not count as the Test send that Publish requires, and it neither unlocks nor blocks Publish.
  - Reason: Looking must cost nothing, and that includes the record of whether the settings were tested.
- When nothing qualifies, it sends the empty Catalog text instead of refusing.
  - Reason: The seller must read exactly what Publish would send.
- With an unknown saved Catalog language, it fails as Test it does today: no Telegram call, no write and no new error code.
  - Reason: The product already accepts this outcome for Test it, Publish and Upkeep, and no route can save such a value.

## Risks

Extracting the shared send could change Test it; its existing tests, left unchanged, guard against that.
No screen calls the route yet, so only the automated tests exercise it until the later part adds the button.

## Screens

none

## Slices

### saved-settings-test-send

#### Acceptance criteria

- `POST /pinned-catalog/test/saved` answers 204 after sending the text Publish would send, empty Catalog included, only to the saved own chat, with or without a channel saved.
- On success and on every refusal there are 0 writes and 0 calls to the channel.
- Every refusal answers 422 with its existing code, and a missing token is checked before a missing own chat.
- The route is covered by the isolation sweep, the gated-route test, the contract shapes and the OpenAPI snapshot.
- Test it's own tests pass unchanged.
- `docs/product/pinned-catalog.md` describes the send in Spanish and says no screen offers it yet.

#### Risks

- none