---
status: accepted
date: 2026-12-22
summary: "El chequeo de teléfono admite reglas de disposición y tamaños de computadora: una entrada puede dar `screens`, las listas crecen también la primera vez que se juzga una pantalla, tamaño y regla, y un tamaño de computadora solo vale en una regla de disposición o en `unreachable`"
---

# El chequeo de teléfono admite reglas de disposición y tamaños de computadora

Amends docs/adr/0048-the-phone-check-measures-the-dom-for-what-a-person-reads.md.

GH-1818 (parte de GH-1810, el chequeo de disposición pedido en GH-1802). El modelo de infractores tiene que poder
guardar reglas de disposición y tamaños de computadora antes de que el recorrido juzgue alguno. Este cambio no
corre ninguna regla nueva ni agrega ninguna celda: `raw-control` queda declarada con su lista vacía.

## Decisión

1. **Dos conjuntos de tamaños.** `SIZES` sigue siendo los cuatro tamaños de teléfono, que recorren `cells.ts`,
   `mobile.spec.ts` y `confirmLayer.spec.ts`. `COMPUTER_SIZES` suma `1024x700`, `1280x620`, `1280x920` y
   `1440x900`. `Size` es la unión de los dos. Una entrada sin `sizes` sigue queriendo decir solo los cuatro de
   teléfono, así que ninguna entrada existente cambia sus celdas.
2. **Un grupo de reglas de disposición.** `LAYOUT_RULES` es una lista cerrada, y cada miembro tiene que ser una
   `Rule` para que `tsc` la acepte. Empieza con `raw-control`, una regla de elemento.
3. **La forma `screens`.** Una entrada da exactamente una de `screen` o `screens`, una lista no vacía de pantallas
   conocidas. Se expande a un infractor por pantalla, tamaño y tema, así que `diffOffenders`, `offendersOfCell` y
   el recorrido no cambian. Las dos formas conviven, sin migración.
4. **Un tercer caso de crecimiento.** Una celda puede agregarse en el mismo cambio que hace que el recorrido juzgue
   por primera vez esa pantalla, tamaño y regla. Las condiciones están escritas solo en `docs/product/gate.md`.
5. **Un tamaño de computadora solo en una regla de disposición o en `unreachable`.** El cargador lo acepta solo
   para `COMPUTER_SIZE_RULES`, es decir `LAYOUT_RULES` más `unreachable`, y lo rechaza para cualquier otra regla:
   ningún recorrido juzgaría esa celda, así que nunca se podría quitar. `unreachable` no es una regla de
   disposición: `LAYOUT_RULES` dice qué reglas tienen un recolector y un caso de fixture, y `unreachable` la reporta
   el propio recorrido cuando no llega a la pantalla.

## Límite conocido

Ningún recorrido visita todavía un tamaño de computadora, así que no se lista ninguna celda de computadora hasta
la parte que agregue ese recorrido. La guarda se amplió antes, en GH-1874, y mientras tanto una prueba mantiene
las listas sin celdas de computadora.
