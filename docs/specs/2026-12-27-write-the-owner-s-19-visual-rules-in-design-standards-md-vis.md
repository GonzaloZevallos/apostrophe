---
status: draft
---
## Goal

Write the owner's visual rules once, in `DESIGN_STANDARDS.md`, "Visual bar", make the documents around them agree, and send every screen task there first. Documentation only.

## Acceptance criteria

- `DESIGN_STANDARDS.md` has exactly one "Visual bar" section: each rule with its name, what fails, what passes and a test or "review", how the bar applies and how it is maintained.
- No rule is stated twice; other documents link to the section.
- No sentence in the edited documents lets a role dismiss or postpone a visual fault in the running app.
- Nothing says or implies that the row slide (#1834) or drag ordering (#1836) is built.
- Only Markdown changes; `docs/adr/`, past specs and generated docs are untouched.

## Out of scope

Changing any screen, app text or test; building the slide or the drag; auditing today's screens; the documents of the sibling parts of GH-1890.

## Decisions

- A test is named only for what it covers on the task base; the rest of each rule is left to review.
  - Reason: a test named for more than it checks would let a reviewer skip the looking.
- A decision with no day in a source anyone can read carries the range the request gives.
  - Reason: a commit or issue date is not the owner's decision date.

## Screens

none
