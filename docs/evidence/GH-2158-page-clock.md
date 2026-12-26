# GH-2158: el reloj de la página en los e2e

## La corrida de CI 51906547210 (artefacto `e2e-test-results-2`)

`gh run download 51906547210 -n e2e-test-results-2`, leyendo `trace.zip`.

- Primer intento: se llenó la fecha (`2026-09-27`), salieron `GET api/products?on=2026-09-27` y
  `GET pricing-settings`, y 11 ms después llegó `clockPauseAt`. El click resolvió
  `<button aria-label="Collect">` (sin cifra) y terminó sin error. No hubo ningún `POST` de la venta.
  La captura muestra el Total todavía cargando.
- Reintento: `clock.pauseAt: Error: Cannot fast-forward to the past`.

Causa del primer intento, confirmada: el tap ocurrió y el reloj frenado dejó el precio sin
dibujar, así que `collect()` volvió sin mandar nada.

## Código viejo

- Demora de 2 s antes de `pauseAt`, `npm run e2e -- paymentReveal pressed -g "a sale saved|keeps 4.5"`:
  3 fallas, las tres `Cannot fast-forward to the past`.
- Lectura `api/products?on=` retenida: el confirm se llama `Collect`, no sale `POST`, y
  `page.waitForResponse` (`accountRow.ts:21`) agota el timeout del test (bajado a 90 s solo para esto).

## Código nuevo

- La misma demora, justo antes del `pauseAt` de `helpers/clock.ts`: 4 pasaron (claro, oscuro y los
  dos de `paymentReveal`).
- Lectura retenida y soltada a los 5 s: pasa. Justo después de `setSaleDate` el confirm se llama
  `Collect`, así que la condición de listo no puede pasar con el total de la fecha anterior.
- `POST` abortado: falla a los 16952 ms con `request failed`.
- `POST` sin respuesta: falla a los 17002 ms con `sent, no answer`.

Las demoras, retenciones y bloqueos eran temporales y no quedaron en el código.

## Repeticiones (2 núcleos, `CI` sin definir, carga de la máquina 18 a 28 sobre 16 núcleos)

- `env -u CI taskset -c 0,1 npm --prefix web run e2e -- pressed -g "keeps 4.5:1" --repeat-each=20`:
  40 pasaron (7.6m). `-g` elige los dos tests de Undo.
- `env -u CI taskset -c 0,1 npm --prefix web run e2e -- paymentReveal --repeat-each=5`: 20 pasaron (3.2m).
- El archivo entero con `--repeat-each=20` no entra en el tope de 10 minutos de un comando, así que
  las otras 15 vueltas fueron en dos partes, con las mismas variables:
  - `... paymentReveal -g "saved from the card" --repeat-each=15`: 30 pasaron (7.9m).
  - `... paymentReveal -g "page clock refuses|says which" --repeat-each=15`: 30 pasaron (3.0m).
- En total, cada uno de los cuatro tests de `paymentReveal.spec.ts` corrió 20 veces sin fallas.

## Otros archivos

Búsqueda en `web/e2e`: solo `paymentReveal.spec.ts` y `pressed.spec.ts` manejaban el reloj así.
`mobile/cells.ts` usa `setFixedTime`, que no frena timers. `cobroHoja.spec.ts` usa
`savedPaymentRow` con el reloj corriendo y no cambia.
