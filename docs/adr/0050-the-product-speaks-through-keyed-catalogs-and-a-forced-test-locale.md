---
status: accepted
date: 2026-10-24
summary: "el producto habla con catálogos con claves y un idioma de prueba forzado"
---

# The product speaks through keyed catalogs, and a test locale is forced, never requested

GH-316 lays the foundation for more than one product language. It ships no second language
(#317 does), and English stays the only selectable one. This ADR records the decision and
amends ADR-0049, which assumed one language for good.

## Decision

- **The front uses i18next with react-i18next. The back uses Babel/gettext.**
- **Texts are keyed by id. English is the source copy.** A language lacking a key falls back
  to English.
- **Two disjoint key trees.** The front's JSON and the back's `.po` share no key name.
- **Refusals stay codes.** The API's contract is the code. `detail` is an untranslated
  English diagnostic and is never rendered; refusal text comes only from the copy module,
  keyed by code.
- **The test locale `en-XA` is generated from English** (each value wrapped in `⟦…⟧`,
  accented and about 35 % longer, placeholders kept). It is selected only by
  `APOSTROPHE_FORCED_LANGUAGE`, never by a request, and is judged on layout only, never by
  character limits.
- **ADR-0049's "no translation library and no language switch" and its `SuccessToast`
  exemption are struck** (see its amendment).

## What was built

- **The copy loader** (`app/shared/copy/`): the only place Babel is imported. It takes its
  locales directory as an argument and reads `locales/<tag>/LC_MESSAGES/apostrophe.po`, with
  compiled `.mo` files committed. Nothing under `domain/` imports `app.shared.copy` or
  `babel`, and `app.shared.language` imports the standard library only.
- **Completeness.** A language is complete when every English message has a non-empty
  translation. A `fuzzy` entry (even with text) and an empty plural form count as missing.
  Validation reads `.po` files with Babel and never touches anything else. Missing keys of
  real languages are reported by a script and never fail the Gate.
- **Staleness tests.** A `.mo` stale against its `.po`, and a committed `en-XA` file that
  differs from the generator's output, fail the Gate. They compare parsed messages, never
  bytes, and run over the non-empty fixture locales as well as the real ones, so no check
  passes only because the catalog is empty.
- **Settings.** `selectable_languages` (default English) and `operator_language` (default
  English) are never read from the environment. `forced_language` comes from
  `APOSTROPHE_FORCED_LANGUAGE` and accepts only `en-XA`. A selectable or operator language
  that is `en-XA` or incomplete is refused at startup, naming the tag and the first missing
  key ids, never a value.
- **`BusinessLanguage.parse`** refuses `en-XA` and any language not selectable, with code
  `business.language_not_selectable`. No route registers it yet.
- **The pre-sign-in language** is `pre_sign_in_language(accept_language, forced,
  selectable)`, pure and never raising, built on Babel's `negotiate_locale`. Its signature
  cannot take a business, user, invitation or link. The forced language wins. A header that
  is absent, empty, over 1024 characters, holds a non-printable character, or has any
  malformed entry (a bad tag, a `q` outside `0..1` with three decimals, any other
  parameter) is void and gives English. `*` and `q=0` give no candidate; the rest are
  ordered by `q`. `en-XA` is never selectable, so `Accept-Language: en-XA` gives `en`.
- **`ShellPage`** (`app/static_spa.py`) is the only author of `index.html`, for `/`,
  `/index.html`, the client-route fallback and the shared front paths. It rewrites the root
  element's `lang` (the file must hold exactly one `<html>` start tag with exactly one
  `lang="…"` and end with `</html>`), and answers `Cache-Control: no-cache` and
  `Vary: Accept-Language` in every mode, with no `ETag` and no `Last-Modified`. It reads no
  cookie, path, query or token, so the page is byte-identical for one `Accept-Language`
  across every invitation and reset-link state. It re-reads the file when its size or mtime
  changes; a failed re-read keeps the last good bytes and logs nothing. A malformed file
  stops startup (`MalformedBuiltFront`).
- **The shell-script guard** (`tests/architecture/test_no_shell_output.py`): no
  `scripts/*.sh` (not `scripts/design/`) prints literal text with `echo`, `printf` or
  `cat <<`. Operator output comes from the Python commands.

## Amendment: the front's runtime language (GH-316, part 5)

- **Boot.** `web/src/i18n/language.ts` reads the server-written `<html lang>` once. When it
  is not `en`, `main.tsx` awaits `startLanguage()` before the first render, so Entrar never
  flashes in English. Signed in, `GatedLayout` takes `shown_language` from `/auth/me`
  through `useShownLanguage`, which decides readiness during render: an English business
  mounts in the same commit its `me` arrives in, any other waits for its chunk. The language
  is never read from `localStorage`, `navigator.language`, a URL or any other request input,
  and `language.ts` is the only module that calls `changeLanguage`. `<html lang>` always
  holds the language actually applied. The manifest is untouched.
- **Every boundary resets.** `resetToBootLanguage()` runs beside every cache clear: login,
  accept, logout and reset submit (`boundary()`), the invitation lookup, the reset-link
  lookup, and a 401 on a gated screen (`handleUnauthorized`, which goes through
  `boundary()`). It empties the attempted set and applies the language boot ended in, so the
  last business's language never shows on the screens that follow. `changePassword` is not
  a boundary (no clear, same session) and does not reset.
- **Failure and late results.** A chunk that fails or does not settle within
  `LANGUAGE_LOAD_TIMEOUT_MS` ends in English with one recorded miss
  `{language, ns: '*', key: '*'}` (recorded only under the test runner). A language already
  attempted in the session is never loaded again, and only the latest request may apply: a
  result that arrives late, repeated, or after a reset never calls `changeLanguage`.
- **Pinned init.** The one init sets `interpolation.escapeValue: false`,
  `initAsync: false`, `react.useSuspense: false` and `fallbackLng: 'en'`, and no call site
  passes interpolation options.
- **The one exception to "a part edits only its own files".**
  `web/src/i18n/resources.generated.d.ts` is committed and written only by
  `npm run i18n:types`. Parts that conflict on it resolve by rerunning that script, never by
  hand.

## Amendment: the front's key seam (GH-378, part 1)

The shared words of the front move onto keys on this runtime. Part 1 builds the seam and
moves no copy; nothing visible changes. No copy module under `web/src/copy/` and nothing
under `web/src/copy/locales/` changes, and `baseline_exceptions.json` stays `[]`. The two
files that hold the checks do change, because the keyed check lives in them:
`web/src/copy/limits.ts` and `web/src/copy/copyLimits.test.ts`.

- **`web/src/i18n/options.ts`** exports `productionOptions` (`lng`, `fallbackLng`,
  `initAsync: false`, `interpolation.escapeValue: false`, `react.useSuspense: false`).
  The singleton in `index.ts` spreads it; the parity instance of the resolver tests spreads
  it too and never sets `saveMissing`. Its only import is the `InitOptions` type.
- **`web/src/i18n/resolve.ts`**: `resolveKey(bundle, 'ns:path', args?, tag = 'en')`, a pure
  function with no import at all (not even a type), so node, Playwright and the checks read
  English without the instance.
  - It walks the namespace, then the dotted path.
  - **Plurals.** With a numeric `count`: `<base>_zero` at 0 when it exists, otherwise
    `<base>_<Intl.PluralRules(tag).select(count)>`, otherwise `<base>_other`; if that is
    missing too, it throws.
  - **Interpolation.** `{{name}}` is filled in one pass: a substituted value is never
    interpolated again, and nothing is escaped.
  - **Throws** on a missing key (a plural key called without `count` included), on an
    object where a string was expected, on `$t(` in a value, and on a placeholder with no
    argument. Messages name the key and the placeholder, never a value.
  - `loadBundle(tag, root?)` (`web/scripts/i18n/loadBundle.ts`) reads
    `web/src/copy/locales/<tag>/*.json` from disk.
  - Parity: `web/src/i18n/parity.ts` is the reference. It builds a fresh instance on the
    production options (never the app singleton) and lists the cases; a test pins `resolveKey` to a fresh `i18next.createInstance()` initialised with
    `{...productionOptions, ns, resources}`, over every plural base at count 0, 1 and 2 and
    every other leaf, over a committed fixture and over the real `en` folder.
- **`web/src/i18n/placeholders.ts`**: `PLACEHOLDERS` maps a placeholder name to a `SAMPLES`
  kind (`web/src/copy/limits.ts` is the only place a worst-case value is defined). **Naming
  rule:** a placeholder is named by the CONTEXT.md term it holds, in camelCase (`variety`,
  `customer`, `date`, `amount`, `grams`); it takes a role prefix only when one string holds
  two of the same term (`fromDate`, `toDate`); the plural count is always `count`. A name
  missing from the registry is a problem for both checks below.
- **Keyed copy limits.** `LimitedCopy` stays `{kind, text}` (a module that still holds
  words, checked exactly as before); the keyed form is its own type beside it,
  `KeyedCopy` `{kind, key, args?}`, and a module lists `LimitedCopy | KeyedCopy` entries.
  A keyed module exports `NAMESPACE`,
  its `LONG_REFUSALS` holds keys, and `copyProblems(path, mod, locales)` resolves in `en`
  and in every real locale folder, excluding `en-XA` by name. A key missing in `en` fails;
  one missing in another real language is skipped; a key outside `NAMESPACE` fails; the
  over-80 scan walks the namespace's leaves (a plural base listed covers its forms).
- **`web/src/copy/baselineKeys/<ns>.json`** maps a baseline `source` to
  `{key, params?, fill?, trim?}`, `params[i]` naming the placeholder that receives `args[i]`
  of each recorded row, or to `{rows}` (see the amendment of 2026-12-29). Every mapped row renders in `en` equal to its baseline `text`. Every
  committed baseline entry is **either still exported by a `.ts` file or mapped exactly
  once, never both and never neither**; every entry the modules hold is in the committed
  baseline. A function wrapped in `counted()` maps to a plural base with `count` among its
  params; any other branching function is mapped by `rows` (see also the amendment of
  2026-12-30, GH-2390).
- **`web/scripts/i18n/codemod.ts`** (committed, on the TypeScript compiler API, no new
  dependency) rewrites `OBJ.name` into `t('<ns>:name')` and `OBJ.fn(a, b)` into
  `t('<ns>:fn', {p1: a, p2: b})` with the parameter names from `baselineKeys/<ns>.json`,
  and adds `useTranslation` to the enclosing component. It exits non-zero, naming the file
  and line and leaving the file byte-identical, on an alias, a spread or a computed access,
  a use at module top level, any file under `web/src/copy/`, and a wrong argument count
  (a spread argument and a function read without its call included), and also on:
  a use inside a function that is neither a component (PascalCase) nor a hook (`use*`); an
  existing local named `t`, or a `useTranslation` that is not a plain
  `const { t } = useTranslation()` at the top of the body; a type position
  (`typeof OBJ.x`); a copy read concatenated into a string or put in a template literal; a
  dependency list that is not an array literal; and an anonymous `memo` or `forwardRef`
  wrapper. It computes every file first and writes only if there is no error.
- **Two files later parts create**, listed here so the amendment names them all:
  `refusalKeys.json` maps a refusal code to a `refusals:` key (only the refusals part
  writes it); `commonTextReaders/<area>.json` lists the files that read `COMMON_TEXT` for
  one area (only that area's part writes it).
- **No front code imports the instance outside `web/src/i18n/`** (`main.tsx`'s side-effect
  import excepted): a helper takes `t` from its caller or returns a key, and nothing calls
  `t()` at module top level.

## Consequences

- A new language ships by adding a complete catalog and letting the operator choose it
  (#317), not by reworking the server.
- **Debt: `SuccessToast`.** ADR-0049 let toast unions keep their literals in
  `components/AvisoExito.tsx`. That permission is withdrawn here; the literals are still
  there and a later GH-316 front part removes them.
- English output, formats (`$ 11.000`, `$11.000`, dd/mm, `3,5 g`), routes, API field names,
  error codes and database names do not change.

## Amendment (2026-12-28): the Spanish Catalog literals live in the domain (GH-2315)

**Narrows** "texts are keyed by id" for one text only: the Catalog's Spanish layout.

- **Where.** Every Spanish Catalog literal is in
  `app/catalog/domain/spanish_layout.py`, as the defaults of a frozen words value. There is
  no `es` locale under `app/shared/copy/locales/`.
- **Why.** These literals are not a translation of the product. They are one layout the
  Business sends its Customers, with its own wording, order and grouping, which will become
  a per-Business template, so they are kept together. An `es` locale would instead start a
  product language: Spanish must not become selectable for the app.
- **What does not change.** The English Catalog lines still come from the copy module, and
  the domain still imports no translation library. The English nothing-to-offer line is
  passed into the Spanish value by whoever builds it, so it is not written twice.

## Amendment (2026-12-29): the baseline proves texts that branch (GH-350)

- **Two forms.** A source maps to one key for all its rows (`{key, params?, fill?, trim?}`),
  or to `{rows: [{key, params?, fill?}]}`, one item per committed row, in order. In an item a
  `null` in `params` leaves that argument unplaced.
- **Fill.** In an item, every unplaced text or number is in a `fill` value (a null argument
  is the text `null`), and what is left after removing them holds no letter or digit, so a
  `fill` never carries words. A boolean or a null needs no `fill`.
- **Placement.** In an item, every `params` and `fill` name is a placeholder of the key's
  text, except a numeric `count` given through `params`, which may only pick the form.
- **`trim`** is for a source with no args: the rendered text is trimmed before it is compared.
- A row whose text omits a text or number argument still cannot be proved by `rows`, except
  through a numeric `count`.
- The exceptions file, the refusal walk and the codemod refuse a `rows` mapping; the codemod
  refuses `trim` too.

## Enmienda (2026-12-30): el idioma del Catalog es la Catalog language (GH-2369)

- **De dónde sale.** El idioma del Catalog sale de `catalog_header_footer.catalog_language`,
  nunca del Stored language del Business. Con `spanish` sale la disposición en español.
- **Forced language.** Reemplaza solo a `english`. El texto en `spanish` no cambia.
- **Dónde se aplica.** Dentro del Catalog, la Forced language se aplica solo en el adaptador de
  `CatalogLanguage`.

## Enmienda (2026-12-30): el baseline prueba mudanzas parciales, filas de datos y plurales (GH-2390)

- **Filas de datos.** Un item de `rows` puede ser `{data: true}`: la fila repite su argumento y
  no tiene clave. La fila tiene un solo argumento, un texto o una lista de textos y números, y su
  texto es ese argumento como cadena.
- **Listas en un `fill`.** Una lista de textos y números sin ubicar cuenta como sus elementos:
  cada uno está en un `fill`, y la palabra que los une queda en la clave.
- **`MOVED_TO_KEYS` con puntos.** Una entrada es un export entero o una ruta (`SALES_TEXT.newSale`),
  y mueve ese nodo y todo lo que cuelga de él, por pasos enteros. Una ruta que no nombra nada
  detiene el recorrido.
- **Excepción para "1 things".** Una fuente sin `counted()` también admite excepción si su
  mapeo pasa un número como `count` a una clave plural en todas sus filas. Solo se excusan las
  filas con count 1 que difieren.
- **Límite.** Cuando la fila de `BASELINE_ARGS` de una fuente ya no existe, su excepción vale
  solo si una fila con count 1 difiere, y excusa solo esas filas.
