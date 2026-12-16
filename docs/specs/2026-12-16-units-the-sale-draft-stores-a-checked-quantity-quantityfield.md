---
status: draft
---
## Goal
Base para cablear el `QuantityField` en la fila de una línea de New sale (GH-1527 parte 1). La Sale in progress guarda la marca de chequeado que trae cada escritura de cantidad. El `QuantityField` gana un modo `decreaseOnly`. `useDeferredBlur` corre una sola vez, al desmontar, el blur que tenía retenido. Sirve a quien vende y arma una Sale en el teléfono: lo que ingresa en una línea se conserva tal cual, aunque la fila se vuelva a dibujar. Nada se rutea y el vendedor no ve ningún cambio hasta GH-1527 parte 2 y el flip de GH-496.

## Acceptance criteria
- `quantityWritten` lleva `checked: boolean` y guarda `quantityChecked: action.checked`. El doc de `DraftLine.quantityChecked` dice: lo pone un intento de guardar, una edición de línea o una escritura que el campo marca como chequeada (su blur, o un paso dado después de uno); lo borra una escritura tipeada.
- El reducer de `saleDraft.ts` no importa ninguna Unit ni hace cuentas con cantidades, y no existe una acción `typeQuantity`.
- `useSaleDraft` expone `writeQuantity(productId, text, checked)`. No queda ningún llamador ni test con la forma de dos argumentos (tsc). Los llamadores que dan un paso pasan el checked actual de la línea y las escrituras tipeadas pasan false.
- Tests del reducer: checked true se guarda, false lo borra, y una escritura que pasa el checked actual lo conserva.
- `QuantityField` acepta `decreaseOnly?: boolean`, false por defecto. Con la prop puesta:
  - el input es readOnly y el blur no hace nada ni reformatea;
  - − se activa según `stepQuantity(parse, floor).down` y escribe por `onTextChange`, conservando el checked actual;
  - + no se dibuja, y en su lugar hay un `span.quantity-field__step-empty` con `aria-hidden="true"`.
- La regla `.quantity-field__step-empty` vive en `web/src/styles/app.css` junto a `.quantity-field__step`, usa solo tokens y mide lo mismo que un paso (`QuantityField.css.test.ts`).
- Sin la prop, los tests existentes de `QuantityField` pasan sin cambios. `readOnly` y Unit null siguen todo fijos, con los dos pasos desactivados.
- `QuantityField.tsx` y `useDeferredBlur.ts` no importan nada de `web/src/sales` ni de `web/src/screens`.
- `useDeferredBlur`, al desmontar con un blur retenido (un listener de liberación o un frame pendiente): los descarta y corre el último callback exactamente una vez, de forma sincrónica, y nunca después. Lo cubre un test con un blur retenido bajo un puntero. El doc del hook lo dice.
- No cambian `NuevaVenta.tsx`, `web/src/mobile-standard/offenders`, los docs generados ni las claves de copy. `front-exclude.json` conserva su entrada de QuantityField.
- `docs/product/sale-lines.md`, `docs/product/sale-in-progress.md` ("Reglas → Líneas", viñeta de `quantityWritten`) y `docs/product/quantity.md` ("QuantityField (front)" y la métrica de `useDeferredBlur` al desmontar) describen el comportamiento nuevo.

## Out of scope
- Montar el `QuantityField` en la fila de una línea y decidir qué línea recibe `decreaseOnly`: es GH-1527 parte 2.
- Rutear la Sheet de New sale: es el flip de GH-496.
- El primer lector de `quantityChecked` y llamar a `attemptSave`.
- El chequeo contra el dibujo del lugar vacío: lo hace la primera pantalla que lo muestre.
- Sacar la entrada de QuantityField de `front-exclude.json`.

## Decisions
- La definición vive en `docs/product/sale-lines.md`, y `sale-in-progress.md` y `quantity.md` reciben solo la corrección de la frase que queda vieja.
  - Reason: `sale-lines.md` ya es dueño de `DraftLine`, de `writeQuantity` y de la fila de una línea. Así cada regla queda en su doc dueño, como pide la parte 5 de GH-1545.
- Al desmontar, el blur retenido corre durante el desmontaje y nunca después. La métrica de quantity.md "se aplica después de desmontar: 0" pasa a leerse así.
  - Reason: así la escritura de salir del campo ocurre exactamente una vez, sin chocar con la garantía vigente de que nada corre en un componente ya desmontado.
- Un paso de la fila pasa el `quantityChecked` actual de la línea, nunca true ni false fijos.
  - Reason: según el criterio 3, la marca solo la ponen un guardado, una edición o una escritura que el campo marca, y un paso no debe ponerla ni borrarla por su cuenta.
- `touches_ui` y `touches_copy` quedan en false.
  - Reason: ninguna pantalla monta el `QuantityField` ni la Sheet, y no hay claves de copy nuevas.

## Risks
- Un llamador de `writeQuantity` que pase un checked fijo en lugar del de la línea dejaría la marca vieja o la borraría. tsc obliga a pasar el tercer argumento, pero no su valor: lo cubren los tests de la fila.
- El flush al desmontar podría escribir en un borrador que ya se descartó si la Sheet entera se cierra con un blur retenido. La escritura va al estado en memoria de una apertura que se está cerrando y no llega a guardarse.

## Screens
none

## Slices
### draft-checked-decrease-only-blur-flush
#### Acceptance criteria
- `quantityWritten` guarda `checked`, y `writeQuantity(productId, text, checked)` reemplaza la forma de dos argumentos en todo llamador y test.
- `QuantityField` con `decreaseOnly`: input readOnly, blur inerte, − según `stepQuantity(parse, floor).down` conservando el checked, + reemplazado por un lugar vacío del tamaño de un paso. Sin la prop no cambia nada.
- `useDeferredBlur` corre una sola vez, al desmontar, un blur retenido, y nunca después.
- Los tests nuevos del reducer, de `QuantityField`, de su CSS y del hook están en verde. No cambian `NuevaVenta.tsx`, los offenders, los docs generados, las claves de copy ni `front-exclude.json`.
- `sale-lines.md`, `sale-in-progress.md` y `quantity.md` describen el comportamiento nuevo.
#### Risks
- stale-checked-from-caller
- flush-into-closing-draft
