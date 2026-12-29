---
status: draft
---
## Goal

A seller whose **Sign out** fails is told so, instead of leaving a device with the **Session** still open. An unexpected error caught by the account and business Settings screens leaves an **Error record**, so the **Operator** can find the fault without the seller describing it. The seller on the phone comes first, and Sign out is the most important case.

## Acceptance criteria

- A Sign out that fails with an unexpected error shows "Something went wrong. Try again." (`common:genericError`) under the buttons, sends exactly one report, and "Sign out" can be tapped again.
- A Sign out that fails with an error the API answers with, other than a 401, shows the same message, and the screen sends no report of its own.
- A dropped network on Sign out shows only the **Offline notice**, with no generic message and no report.
- A 401 on Sign out shows nothing, redirects nowhere and sends no report, and "Sign out" can be tapped again.
- Tapping "Sign out" again clears the previous notice, and the Offline notice and the generic message never show together.
- Every catch in `AccountGroup`, `BusinessGroup`, `CatalogMessageForm`, `CurrencyAndDecimals`, `IntegrationsGroup`, `InvitePartner` and `PricingGroup` (in `web/src/screens/settings/`) has `reportUnexpected(caught)` as its first statement.
- With a Session, an unexpected error in each of the six files other than `AccountGroup` sends exactly one report and leaves what the seller sees unchanged.
- No report carries personal data, the error's text or request values, and a report that fails changes nothing on screen.
- The Settings access and business block is gone from the pending list of the catch architecture test, and the test passes.

## Out of scope

- Redesigning Settings, new wording and automatic retries.
- Catches outside the seven files, including the Change password Sheet (`CambiarContrasena.tsx`) and the Settings lists.
- Copy and Share of the **Invitation** link: both stay as they are, with no message and no Error record. The silent Copy, and the mismatch between Share and `accounts.md`, are findings for their own issues.

## Decisions

- A 401 on Sign out shows no message and does not redirect.
  - Reason: The request excludes it, the current endpoint never answers one, and a redirect would add behaviour nobody asked for.
- The failure message clears when "Sign out" is tapped again and is discarded on leaving the screen, with no timer and no dismiss button.
  - Reason: It matches how the Offline notice already behaves on this screen.
- Only the notice for the latest attempt shows.
  - Reason: Two notices for one action would leave the seller unsure what happened.
- A failure the person did not cause, such as a background read, gets a report but no new message.
  - Reason: The message exists to say that something the person just did did not happen.
- An error thrown after Sign out has cleared the Session from the front is not reported.
  - Reason: Reports require a Session, and changing that rule is outside this task.
- Errors in these forms are also reported where the **Onboarding** uses them.
  - Reason: They are the same components, so the same catches run there.

## Risks

- The task is blocked by #2219, which may touch the same pending lists or `docs/product/error-records.md`; its changes must be kept when merging.
- The failed Sign out states were not checked against an approved drawing.

## Screens

The screens come from the design stage. The only visible change is the existing generic message under the buttons in Settings → Your account.

## Slices

### settings-access-and-business-errors

#### Acceptance criteria

- A failed Sign out shows the generic message for any failure other than a dropped network or a 401, and "Sign out" works again.
- A dropped network on Sign out shows only the Offline notice, and a 401 shows nothing.
- An unexpected error in any of the seven files sends exactly one report, and apart from Sign out nothing on screen changes.
- The catch architecture test passes with no pending entry for the seven files.

#### Risks

- none
