---
status: draft
---
## Goal

Represent a stored Product photo (photo plus thumbnail) so that one with metadata or over a limit cannot exist, and share its limits with the front.

## Acceptance criteria

Those of the issue.

## Out of scope

Tables, routes, screens, and enforcing the 65-photo and request body limits.

## Decisions

| Limit | Value |
|---|---|
| Long side of the photo | 1600 px |
| Side of the thumbnail | 256 px |
| Thumbnail | 15,360 bytes |
| Photo and thumbnail together | 307,200 bytes |
| Photos per Business (not enforced) | 65 |
| Request body (not enforced) | 460,800 bytes |

- Both files are checked as exact `bytes` and already rewritten before any shape or limit.
- There is one way to build the value: `from_upload` rewrites and then calls the constructor.
- The checksum is derived, never passed in.
- The Python constants are the authority for `photoLimits.json`.
- No glossary entry and no ADR here: GH-2324's definition part owns both.
- The error messages are diagnostics, not text of the app.

## Risks

- The image is not decoded: damaged image data, and bytes hidden inside valid data or tables, go undetected.
- The part that adds a route must enforce the photo count and request body limits.
- Shared limits do not prove that a screen prepares photos within them.

## Screens

none

## Slices

### stored-photo-rules

#### Acceptance criteria

Those of the issue.

#### Risks

- none
