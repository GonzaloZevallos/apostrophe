---
status: draft
---
## Goal

Each Business remembers its Catalog language, `english` or `spanish`: the language the app will write its Catalog in for Customers, separate from the app's own language (the Stored language). Every Business, existing or new, has `english`.

This is part 1 of 2 of GH-2316. It stores the value and shows it in the Operator's Business export. The seller gains nothing visible yet: nobody can choose the language, and the Catalog is not written in it.

## Acceptance criteria

- After the upgrade, every existing Business has `english`, and its header, footer and every other value are unchanged.
- The `catalog_language` column of `catalog_header_footer` is not null and has no default: an insert without it is refused.
- The downgrade to `0038` gives back exactly the earlier schema and data, also when a `spanish` was stored.
- The `0039` downgrade turns off SQLite foreign key enforcement before its first write and drops the column without rebuilding the table.
- A downgrade from head to `0022`, over a Sale and a row that references it, keeps those rows and leaves `PRAGMA foreign_key_check` empty.
- The migration's docstring says that the downgrade loses the choice, and that going past a revision that can refuse must be done one revision at a time.
- A new Business opens with `english`, also when its Stored language is another one.
- A header and footer save that gives no Catalog language, and a Spreadsheet import, leave the stored value as it is.
- The Business export includes `catalog_language` as stored, for that Business only.
- No code reads the stored value to build text or treats an unknown value as `english`.
- The Catalog text, the Pinned catalog and the API contract are unchanged, and `app/catalog/adapters/business_language.py`, `app/catalog/domain/text.py` and `app/pinned_catalog/` are not modified.
- `CONTEXT.md` has the Catalog language entry, and `docs/product/catalog-language.md`, linked from `docs/README.md`, says the choice is stored and exported and the API does not carry it yet; both are in Rioplatense Spanish.
- The check `ci-ok` is green on the pull request head.

## Out of scope

- Accepting or returning the Catalog language in the API, which is part 2 of GH-2316.
- Any control or label on a screen.
- Writing the Catalog in the chosen language, or changing where its fixed lines get their language.
- Making Spanish a Selectable language, or translating the app or the seller's own text.

## Decisions

- This part promises no visible failure when the stored value is neither `english` nor `spanish`; the rule that it must fail binds the first code that interprets the value, in part 2.
  - Reason: no code interprets the value yet, and the Business export copies it as stored.
- Keeping every other record on a downgrade counts as a success criterion of the feature, not only as a technical check.
  - Reason: the downgrade is the one place where this part could cost a seller real data.
- The product page and the glossary say that the job is not complete yet.
  - Reason: a stored value that nobody can choose gives the seller no benefit, and the documentation must not claim one.

## Risks

- A downgrade that leaves foreign keys on, or rebuilds a referenced table, could delete rows that reference a Sale. The deep downgrade test covers it.
- A header and footer save or a Spreadsheet import could reset a stored `spanish` without anyone noticing, because nothing shows the value yet. A test with a seeded `spanish` covers it.
- Another task could take migration number `0039` first. The migration and its test file then take the next free number.

## Screens

none

## Slices

### store-catalog-language

#### Acceptance criteria

- The upgrade gives every existing Business `english` and changes no other value, and an insert without `catalog_language` is refused.
- The downgrade to `0038` restores the earlier schema and data, and the downgrade from head to `0022` keeps a Sale and the row that references it, with `PRAGMA foreign_key_check` empty.
- The migration's docstring says that the downgrade loses the choice and when to go one revision at a time.
- A new Business opens with `english`, whatever its Stored language.
- A header and footer save that gives no Catalog language, and a Spreadsheet import, leave the stored value as it is.
- The Business export includes `catalog_language` as stored, for that Business only.
- The Catalog text, the Pinned catalog and the API contract are unchanged, and no code reads the stored value to build text or treats an unknown value as `english`.
- The glossary entry and the `catalog-language` page are in the pull request, in Rioplatense Spanish, with the page linked from `docs/README.md`.
- The check `ci-ok` is green on the pull request head.

#### Risks

- data-migration