---
status: draft
---
## Goal

Que el mantenedor que cambia o revisa Stock entry o el paso de Opening stock del Onboarding pueda juzgar el cambio con los docs y el Gate, sin abrir el código. Para eso, esta tarea hace dos cosas:
- agrega un estado del Mobile check que llega en el teléfono a la línea de rechazo del Quantity field en Stock entry;
- pone `docs/product/quantity.md` y `docs/product/stock.md` de acuerdo con lo que se entregó en la parte 2 de GH-1649.

No cambia nada de lo que un vendedor ve ni hace.

## Acceptance criteria

- `web/src/mobile-standard/statesRecords.ts` tiene un WalkState nuevo, solo de Stock entry. Elige un Product, tipea una cifra con decimales de más para su Unit (1,234 en un Product en `gram` si el negocio de muestra lo tiene; si no, una cifra que rechace la Unit de otro Product que tenga) y sale del campo. La línea de rechazo del Quantity field queda visible.
- El Mobile check pasa sin infractores nuevos y sin entradas nuevas en las listas de infractores. El resultado móvil de `npm --prefix web run e2e` va adjunto al PR.
- Ningún localizador e2e se satisface volviendo a poner un rótulo viejo. Todo uso del rótulo "Grams" de Stock entry en e2e pasa por un solo helper de `web/e2e/helpers/` (D-69509906).
- `docs/product/quantity.md` no tiene ningún pasaje "Planificado: QuantityField en los formularios" sobre Stock entry ni sobre el paso de Opening stock.
- El texto actual de `quantity.md` dice lo que se entregó en esas dos pantallas:
  - el rótulo en el plural de la Unit;
  - la línea de ayuda en la Unit de la fila;
  - el rechazo con las palabras propias del campo, nunca el `detail` de la API.
- `quantity.md` dice dónde está montado hoy el Quantity field: las líneas de "Take from stock", la fila de línea de New sale sin ruta, y Stock entry con Opening stock. No queda ninguna oración que diga que ninguna pantalla lo monta, ni que el retiro no lo tiene.
- `quantity.md` dice que el Mobile check recorre el rechazo en Stock entry.
- `docs/product/stock.md` tiene el criterio 25 y M15 de Stock entry. El criterio 24 y M14 quedan sin cambios y no se renumera nada.
- M9 y la restricción del Mobile check de `stock.md` nombran el estado nuevo.
- `stock.md` ya no tiene ningún pasaje que contradiga la pantalla de Stock entry.
- La confirmación "Before deleting" de una Stock entry sigue descrita en gramos, hasta #1376.
- Los dos docs están en español rioplatense, con términos del glosario y palabras de pantalla en inglés.

## Out of scope

- Cualquier cambio de comportamiento o de texto de pantalla en Stock entry o en el Onboarding.
- Un estado propio del Mobile check para el paso de Opening stock.
- Los pasajes del retiro, del umbral y de New sale.
- La confirmación "Before deleting" de una Stock entry, que es de #1376.
- Arreglar infractores del Mobile check preexistentes.
- Cambios en `CONTEXT.md` o en los ADRs.

## Decisions

- El criterio 24 y M14 de `stock.md` quedan como están, y Stock entry recibe un criterio 25 y un M15 nuevos.
  - Reason: el 24 y M14 describen el detalle de un retiro (GH-1467 parte 2); el pedido los nombró por desliz.
- La cifra del WalkState es un ejemplo: 1,234 en `gram` si existe, y si no, una cifra que rechace la Unit de un Product del negocio de muestra.
  - Reason: lo que el estado tiene que alcanzar es el rechazo por decimales, no una Unit en particular.
- El paso de Opening stock no recibe un WalkState propio.
  - Reason: usa el mismo Quantity field y las mismas palabras de rechazo.
- Un infractor preexistente se informa en el PR y recibe su propio issue, sin arreglarlo acá.
  - Reason: arreglarlo convertiría una parte de pruebas y docs en un cambio de pantalla.
- El estado nuevo se suma a M9 y a la restricción del Mobile check de `stock.md`, y a `mobile-check.md` o al registro de pantallas solo si ya listan estados.
  - Reason: un estado recorrido que ningún doc lista haría dudar del doc.

## Risks

- Puede que el negocio de muestra no tenga ningún Product cuya Unit rechace una cifra. En ese caso el estado no se puede construir, y es un bloqueo a levantar.
- Si se editan mal las secciones compartidas de `quantity.md`, pueden quedar afirmaciones falsas sobre New sale, el retiro o el umbral.

## Screens

none

## Slices

### stock-entry-refusal-walk-and-docs

#### Acceptance criteria

- Un WalkState nuevo de Stock entry deja visible la línea de rechazo del Quantity field después de salir del campo con una cifra que la Unit del Product rechaza.
- El Mobile check pasa sin infractores nuevos ni entradas nuevas en las listas. El resultado móvil de `npm --prefix web run e2e` va adjunto al PR.
- `quantity.md` describe en presente el Quantity field de Stock entry y de Opening stock, dice los tres lugares donde está montado y no deja ningún pasaje planificado sobre esas dos pantallas.
- `stock.md` lleva el criterio 25, M15, el estado nuevo en M9 y en la restricción del Mobile check, el bloque "Planificado en GH-1049" corregido y la referencia a GH-1649, sin tocar el criterio 24, M14 ni la confirmación "Before deleting".

#### Risks

- sample-business-has-no-refusing-unit
- false-claims-in-shared-planned-section