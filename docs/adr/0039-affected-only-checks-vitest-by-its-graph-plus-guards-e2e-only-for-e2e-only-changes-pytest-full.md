---
status: accepted
date: 2026-10-08
summary: "los chequeos afectados: vitest por su grafo, e2e solo para cambios de e2e, pytest completo"
---

# Affected-only checks: vitest by its graph plus the guards, e2e only for e2e-only changes, pytest full

agentic-system ADR-0046 lets a product declare, in `.agentic/stack.yaml`, an affected-only
form of a check (a command with the literal `{base}`, the task base sha) and a list of
`affected_fallback` globs. The Developer's and the reviewer's gates run the affected form
and rerun the check in full when it fails; the merge gate and CI always run the full
commands. The system reads only the exit code, and the contract is that an affected command
exits non-zero when it selects nothing. `checks`, `ci` and `.github/workflows/ci.yml` do
not change.

## Decision

1. **`tests` (pytest) has no affected form.** No selection plugin is installed, and the
   suite's guards read the whole repository (architecture, isolation sweep, gated routes,
   refusal codes, no-secrets, ADR numbers, migrations, naming, contrast, design tokens):
   any per-module selection would skip them. pytest already runs with `-n auto`. Revisit
   when pytest becomes the gate's slowest check.
2. **`web-tests` and `web-e2e` go through one wrapper**, `scripts/affected.py`, standard
   library only: `uv run --no-project python scripts/affected.py <vitest|e2e> {base}`.
   It lists the changed paths as `git diff --name-only --no-renames <base>` plus
   `git ls-files --others --exclude-standard`; a git failure or an empty list exits 1.
3. **vitest.** `vitest run --changed` builds its graph from transformed dependencies and
   drops an edge whose path does not exist, which a `?raw` import always is (the query is
   in the path). The whole-tree guards (`architecture/*`, `inAppState`, `routes.test.ts`)
   read their inputs through `import.meta.glob(..., { query: '?raw' })` or `readdir`, so a
   change to a file they scan never selects them; and the changed list leaves out
   untracked files. Proof, from a real base: a new `src/screens/HexProbe.tsx` with a hex
   literal, plus an edit to `src/format/money.ts`, makes plain `vitest run --changed` print
   `Test Files 42 passed (42)` with exit 0, missing `hexColors.real.test.ts`, which then
   fails in the wrapper's guard pass. The wrapper:
   - lists the selection (`vitest list --changed=<base> --filesOnly`) and exits 1 when it
     is empty, because `vitest run --changed` prints "No test files found, exiting with
     code 0" and exits 0;
   - runs `--changed=<base>`, and only when it passes runs the guard set.
4. **The guard set is discovered on every run, never listed.** A guard is a
   `web/src/**/*.test.{ts,tsx}` whose text, or the text of one relative non-test import of
   it (`./` or `../`, resolved through `.ts`, `.tsx`, `/index.ts`), matches
   `import\.meta\.glob\b`, `\breadFile`, `\breaddir`, `\bexistsSync`, `\?raw\b` or
   `\?url\b`. The rule errs toward running: an extra guard costs seconds, a skipped one
   gives a green on a partial set. **The limit:** a helper two imports away is not found.
   Revisit at the first guard helper that imports another helper.
5. **e2e.** The sound set is exactly `web/e2e/**/*.spec.ts` and `web/e2e/helpers/**`.
   Playwright's `--only-changed` follows only the import graph of the specs; that graph
   never reaches the backend, the built bundle (`web/dist`) or the files the specs read
   with `readFileSync`. So any changed path outside the sound set prints
   `affected: unsound -> full` and exits 1 before anything is built. Inside it, the wrapper
   lists the selection (`playwright test --list --only-changed=<base>`, no build, no server)
   and exits 1 when it is empty, because `--only-changed` exits 0 on an empty selection
   (a new helper no spec imports lists `Total: 0 tests in 0 files`); otherwise it runs
   `npm --prefix web run e2e -- --only-changed=<base>` and returns its code unchanged.
   Listing first also means an empty selection never pays for `vite build`; a non-empty
   one pays it once, as the full form does.
6. **Fallback breadth.** The list applies to every check at once and its `*` crosses `/`,
   so it holds only what can mislead a selection: workflows, lockfiles, `pyproject.toml`,
   `web/package.json`, the vite, playwright and tsconfig files, `web/src/test-setup.ts`,
   `web/e2e/env.ts` and `freePort.ts`, `app/legacy_front_paths.json`, `app/migrations/*`,
   `tests/conftest.py`, `tests/fixtures/*`, `tests/fakes/*`, and the wrapper itself
   (`scripts/affected.py`, `scripts/__init__.py`). `app/**` and `web/src/**` are left out
   on purpose: either would force every check to full on nearly every task. The system
   adds `.agentic/stack.yaml` itself. No e2e-sound path matches a fallback glob, or a
   spec-only change could never be affected-only; `tests/test_stack_affected.py` checks it.
7. **What it saves.** Only changes confined to specs and their helpers skip the full
   e2e. Of the last 50 merged commits on master (first-parent, up to `064d380`), 1 touches
   only that set. No duration is promised: a unit-test change costs vitest's selection plus
   the guard set (8 files today; ver el agregado del 2026-12-24), and the e2e saving is rare.
8. **Known risks.** (a) The graph rules were read from vitest 5.0.3: a vitest upgrade is
   the trigger to rerun the real-base proofs (the four guard diffs, an empty selection and
   an unknown sha). (b) The wrapper diffs `<base>` against the working tree while vitest
   diffs `base...HEAD`; the wrapper can only judge a larger set than vitest runs, the safe
   direction. (c) A new file with no test importing it selects nothing, so the wrapper exits
   1 and the gate runs the full check; the guard pass runs after a non-empty selection.

## Consequences

- **§7 (observability).** Nothing is emitted beyond one fixed stderr line per branch of
  the wrapper (`affected: ...`); it prints no file contents.
- **§8 (security, performance).** Nothing new is reachable: the wrapper runs only `git`,
  `npx vitest list`, `npx playwright test --list` and the two npm scripts the product
  already declares, in the same checkout. The base sha is refused if it starts with `-`.
  The cost grows with the number of test files for the guard discovery (a read of each
  `web/src` test file and its one-level imports), well under a second today.

## Agregado (2026-12-24): una selección demasiado grande de vitest queda para GitHub

Un cambio en un archivo que todo importa (un manifiesto, la config del lint, el cliente de
la API) selecciona casi toda la suite del front, y correrla en la máquina del developer
frena a las demás tareas.

- **El límite** es `MAX_LOCAL_TEST_FILES = 150` en `scripts/affected.py`. Con 150 todavía
  corre; con 151 el wrapper no ejecuta ningún test, imprime
  `affected: too large (<n> files, limit 150) -> full on GitHub` y sale con
  `TOO_LARGE_EXIT`.
- **Qué se cuenta:** la unión de lo que lista `vitest list --changed=<base> --filesOnly` y
  el conjunto de guards, cada archivo una sola vez. Las rutas listadas pasan antes por
  `web_relative`; una que no se puede ubicar (con un segmento `..`) cuenta igual como un
  archivo. Los guards entran en el límite.
- **Sale con 9, no con 1.** Para un chequeo `full_on_ci`, como `web-tests`, según
  agentic-system ADR-0125 el 9 de la forma afectada se lee como "no decidió nada, queda
  para CI": el chequeo no se vuelve a correr ni se rechaza la entrega. Un 1 es un rojo: un reintento y después la entrega
  rechazada, sin que el developer tenga algo que arreglar.
- **Margen:** el 2026-12-24 `discover_guards` encuentra 115 guards, así que quedan 35
  archivos para el resto de la selección.
- **El conjunto de guards crece con el árbol.** Cuando llegue a 150, todo cambio en el web
  irá a GitHub: hay que revisar la constante antes de eso.
- **Riesgo conocido:** los códigos de los procesos hijos pasan tal cual, así que un hijo
  que salga con 9 por su cuenta (Node lo hace ante un argumento inválido) se lee como "no
  decidió nada". CI igual juzga el head.

## Agregado (2026-12-26): los guards corren con cualquier diff

Los guards que leen todo el árbol se descubrían bien, pero no siempre corrían: el wrapper
salía antes de la pasada de guards cuando `--changed` no seleccionaba nada y cuando la
selección era demasiado grande. Los rojos aparecían recién en GitHub (GH-2197).

- **Selección vacía:** el wrapper imprime
  `affected: nothing selected -> guards only, full on GitHub` y corre los guards solos. Si
  fallan, sale con el código de esa corrida; si pasan, sale con `TOO_LARGE_EXIT` (9). Antes
  salía con 1, que para un chequeo `full_on_ci` es un rojo sin ningún test que arreglar.
- **Selección demasiado grande:** imprime
  `affected: too large (<n> files besides the guards, limit 29) -> guards only, full on GitHub`
  y corre los guards solos. Si fallan, sale con el código de esa corrida; si pasan, sale con
  `TOO_LARGE_EXIT` (9).
- **Sin guards no hay pasada:** con la lista vacía el wrapper no llama a `npm test`, que sin
  archivos correría toda la suite.
- **Descubrimiento:** `discover_guards` busca en `web/src` y en `web/scripts`, nunca en todo
  `web/`. Sigue siendo la única definición del conjunto, y la usa también
  `scripts/ci_changes.py`, así que la selección de CI en un pull request solo gana guards. Los
  patrones y el límite de un nivel de helpers no cambian.
- **El límite** es `MAX_LOCAL_SELECTED_FILES = 29` y cuenta solo los archivos seleccionados
  que no son guards. Con 29 todavía corre; con 30 no. El valor es 150 menos los 121 guards
  que encontraba el descubrimiento anterior (solo `web/src`) el 2026-12-26: deja el mismo
  margen que había ese día.
- **Medido** el 2026-12-26, 16 núcleos, `CHECK_WORKERS=4`, carga de 1 minuto antes y después:
  121 guards en 252,7 s (12,53 -> 8,85) y, con `web/scripts`, 137 guards en 351,1 s
  (17,20 -> 14,49). La máquina nunca estuvo libre y la segunda corrida tuvo más carga, así que
  la diferencia no se puede atribuir solo a los 16 archivos nuevos.
- **Costo conocido:** un diff que no selecciona ningún test del front ahora paga la pasada de
  guards. El descubrimiento lee cada archivo de test de `web/src` y `web/scripts` y sus
  imports de un nivel.

Reemplaza, del agregado del 2026-12-24: **El límite** (la constante, su valor y que el
wrapper no ejecutaba ningún test), **Qué se cuenta** (los guards ya no entran), **Margen** y
**El conjunto de guards crece con el árbol** (el árbol ya no gasta el límite). Siguen
vigentes **Sale con 9, no con 1**, que ahora vale cuando los guards pasan, también con la
selección vacía, y **Riesgo conocido**. De la decisión original reemplaza, en los puntos 3 y
8 (c), que una selección vacía salga con 1 y que los guards corran solo después de una
selección no vacía y en verde (un `--changed` en rojo sigue sin correrlos); la carpeta del
punto 4; y, en las consecuencias, que el descubrimiento lea solo `web/src`.
