---
status: draft
---
## Goal

Decide and document the format of a **Sealed copy** for the Operator: one file encrypted with `age` that holds the installation's database, for every Business, and the row count of every table. The task first verifies that `pyrage` and the official `age` tool work together, then records the decision in an ADR, a glossary entry and a product page.

This is part 1 of 2 of GH-1936. It writes no Sealed copy, so the risk of losing data does not drop. Nothing appears in the app.

## Acceptance criteria

- Before any document is written, and outside the repository, `pyrage` installs from a wheel for Python 3.13 on Linux x86_64 with source builds forbidden.
- The `age -d` of an official FiloSottile/age Linux amd64 release, called by full path, opens a file that `pyrage` wrote.
- The delivery reports the wheel's file name, the `pyrage` version, the exact names of its functions, X25519 types and exceptions, whether any exception derives from `BaseException` rather than `Exception`, the `age` release version and the sha256 of its archive.
- `docs/adr/20261224-a-sealed-copy-is-one-age-file-holding-a-tar-of-the-database-and-its-row-counts.md` exists in Spanish, about 35 lines, and its front matter holds exactly `status: accepted`, `date: 2026-12-24` and `summary`.
- The ADR records one tar inside one `age` file with the members `apostrophe.db` and `counts.json`, the latter shaped `{"tables": {"<table>": <rows>}}`, and the counts beside the database rather than inside it.
- The ADR records tolerant reading (extra members and extra keys are ignored), one recipient against several identities, and `pyrage` instead of the `age` binary with the verified version and names.
- The ADR says it extends ADR-0017 without amending it, and one dated context sentence names ADR-0016 and ADR-0017 and says that commit `75f5e5e17` removed the `backup.yml` workflow, no daily copy runs and the writer does not exist yet.
- `CONTEXT.md` has the **Sealed copy** entry exactly as the original request words it, including its `_In the app_` and `_Avoid_` lines.
- `docs/product/sealed-copy.md` exists in Spanish, about 40 lines, with the Operator's job, the current state, what the file holds, how to open it with `age -d`, the sealing rules and how it will be judged.
- The page says that nothing writes a Sealed copy yet, that it is neither the daily copy nor a Business export, and that the risk of losing data does not drop until a later task makes and stores copies.
- The page presents the sealing rules as rules for a writer that does not exist yet, and the judging criteria as not yet shown.
- `docs/README.md` has `- [Sealed copy](product/sealed-copy.md)` right after "Copia diaria", and the "Decisiones" bullet in `docs/architecture/README.md` links the new ADR.
- `uv run --no-project pytest tests/deploy tests/test_no_secrets.py tests/docs` passes and `ci-ok` is green.
- No key of any kind, not even a throwaway one, is committed.
- No document written here says that a daily copy runs today.

## Out of scope

- Any code, `pyproject.toml`, `uv.lock` and `docs/architecture/contenedores.md`, which belong to part 2.
- Making, storing or opening copies by command, and comparing row counts.
- Changes to `docs/product/restore-drill.md`, `deploy/README.md`, ADR-0016, ADR-0017, `docs/product/daily-copy.md`, `docs/product/accounts.md` or the generated docs, `decisiones.md` included.

## Decisions

- The promise that nothing can be read without the identity covers the content only: data, table names and counts.
  - Reason: The file's existence, its size and the fact that it is an `age` file stay visible, so a wider promise would be false.
- "One recipient against several identities" means that a copy is sealed for exactly one recipient, and opening accepts several identities, any one of which may match.
  - Reason: The request gave only the phrase, and this reading lets the Operator change keys and still open older copies.
- The page warns that the opened data is no longer encrypted.
  - Reason: The job is to keep the data without exposing any Customer, and opening the file ends that protection.
- The page does not list the old copies or the manual recovery procedures.
  - Reason: They belong to `deploy/README.md` and would go stale on a second page.
- If a check fails, the ADR, the page and the glossary entry are not merged.
  - Reason: They would record a format that nobody has verified.

## Risks

- `pyrage` may have no wheel for Python 3.13 on Linux x86_64, or the `age` release may be impossible to fetch. Either one stops the task with a report and no fallback.
- A reader could take the new page as proof that the data is protected today. The current state on the page says it is not.
- `docs/product/daily-copy.md` still says that `backup.yml` makes the daily copies. It stays unchanged here and is recorded as an `outside` finding.

## Screens

none

## Slices

### sealed-copy-format

#### Acceptance criteria

- The `pyrage` and `age` checks pass before any document is written, and the delivery reports their versions, names, wheel file name and archive sha256.
- The ADR, the glossary entry, the product page and the two links are in place as the acceptance criteria above describe.
- A reader of only the new page and the ADR knows what the file holds, how to open it with `age -d` and that nothing writes one yet.
- `uv run --no-project pytest tests/deploy tests/test_no_secrets.py tests/docs` passes, `ci-ok` is green and no key is committed.

#### Risks

- none