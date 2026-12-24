---
status: draft
---
## Goal

The Operator who sets up or updates an installation behind a proxy can trust that the sign-in limits (Login brake) count each real visitor. The app refuses to start with a proxy setting that trusts every address and explains how to fix it. It also reads every forwarded address line, so a visitor's forged line never decides the address counted. Sellers see nothing new.

## Acceptance criteria

- `0.0.0.0/0`, `::/0`, `0.0.0.0/1,128.0.0.0/1` and the IPv6 equivalent of that pair are refused at start-up, with an http and an https public address.
- The refusal message names `APOSTROPHE_TRUSTED_PROXIES`, says that every visitor could claim any address, says to list only the proxy's own address or ranges, and contains no configured value.
- An https public address with no trusted proxies is still refused, as today.
- `127.0.0.1/32`, Render's three ranges as written in `deploy/README.md`, and every value shown in `.env.example` start.
- With a trusted peer and two `X-Forwarded-For` lines, where the proxy adds the real address last, the forged first line never changes the address counted.
- From an untrusted peer, no header changes the address counted.
- An installation with no trusted proxies and no https public address starts and signs in as before.
- `.env.example` shows one labelled, commented value for a proxy on the same computer and one for the published install on Render, warns never to list the home network's range, and says a value covering every address stops start-up.
- `README.md`, `README.es.md` and the pull request description warn that an installation trusting every address will not start after the update until the value is corrected.
- `deploy/README.md` says a value covering every address stops start-up, no longer describes the app running with it, and keeps the three Render ranges unchanged.
- `docs/product/tunnel.md` is linked from `docs/README.md` and the term Tunnel is in `CONTEXT.md`, both in Spanish, with everything not built yet marked "Planned in GH-1901 (not yet in the code)".

## Out of scope

- The `Secure` rule of the session cookie.
- The tunnel instructions.
- The Login brake's limits.
- Any screen or in-app text.
- The live app's configuration.
- The other parts of GH-1901.
- Committing generated docs (`docs/architecture/generated/**`, `docs/api/**`, `docs/architecture/decisiones.md`).

## Decisions

- Only ranges that add up to a whole IP version are refused; a wide but partial range, such as a home network's, gets a warning in `.env.example`.
  - Reason: The request limits the refusal to all of IPv4 or all of IPv6.
- The Tunnel page and term land now, with every unbuilt statement marked as planned in GH-1901.
  - Reason: An unmarked page would tell a reader that protections exist when they do not.
- `deploy/README.md` is corrected although the request does not name it.
  - Reason: It describes the app running with a value that will now stop start-up, so the Operator would read two instructions that disagree.
- `README.es.md` carries the same update note as `README.md`.
  - Reason: It mirrors the same section, and an Operator who reads only the Spanish file would miss the warning.
- `.env.example` describes the refused and discouraged values in words and never shows them as values.
  - Reason: Every value shown there must start and be safe to paste for its labelled case.

## Risks

- An installation that trusts every address today will stop starting after the update. This is intended, and the warnings in both READMEs and the pull request description reduce the surprise.
- A home installation that lists its own network's range still starts, so there the only protection is the warning in `.env.example`.
- The Tunnel page was written without access to the text on the GH-1901 branch, so it must be compared with that text before merging.

## Screens

none

## Slices

### trusted-proxies

#### Acceptance criteria

- Trusted ranges that cover all of IPv4 or all of IPv6, whole or split, stop start-up with an http and an https public address, and the message names the setting, the reason and the fix without showing the configured value.
- An https public address with no trusted proxies is still refused, and every value shown in `.env.example` and `deploy/README.md` starts.
- An installation with no trusted proxies and no https public address starts and signs in as before.
- With a trusted peer and two `X-Forwarded-For` lines, the forged first line never changes the address counted; from an untrusted peer, no header changes it.
- `.env.example`, `README.md`, `README.es.md`, `deploy/README.md` and the pull request description carry the values and warnings listed in the acceptance criteria above.
- `docs/product/tunnel.md` is linked from `docs/README.md`, the term Tunnel is in `CONTEXT.md`, and everything unbuilt in them is marked as planned.

#### Risks

- existing-installation-stops-starting
- wide-partial-range-still-accepted
- tunnel-text-differs-from-branch