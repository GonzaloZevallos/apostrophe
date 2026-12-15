---
status: draft
---
## Goal

En New sale, la lista de Products se cotiza desde el único read de líneas de la Sale (`lineRead`, que da `useNewSalePricing`), ya no desde la conversión propia del draft, que no miraba la Unit. Una línea rechazada muestra en la fila de su Product que no tiene precio y por qué, con las mismas palabras que la línea. Así quien vende arregla o saca la línea en vez de confiar en un precio que la Sale rechazaría. Ninguna ruta monta la Sheet hasta GH-496.

## Acceptance criteria

- `pricedDraftLines` recibe `lines: readonly PricedLine[]` y las cotiza con `saleLines.saleLineInputsOf`.
- `pricedRows` recibe `lines: readonly PricedLine[]` y `draftIds: readonly number[]` en lugar del draft.
- Un Product que está en el draft y no tiene respuesta con precio tiene `pricing: null` y se muestra como No price.
- Una línea que está en `priced` y que el cálculo de precio dejó sin respuesta sigue tirando un error.
- Las filas que no están en la Sale conservan `rowPrices` sobre la Bulk basis de las líneas con precio, y solo de ellas.
- `ProductResultsTable` recibe una prop `lineRead: LineRead | null` (null es cargando) y nunca llama a `readLinesOf`.
- `NuevaVentaProductos` saca sus `priceInputs` de `saleLineInputsOf(lineRead?.priced ?? [])`.
- Una línea que está en `lineRead.refused` muestra la marca No price sin + y nunca la marca Loading. Debajo, enseguida y con el Attention icon, muestra una línea `FieldRefusal` con el `refusal` de esa entrada, impreso tal cual.
- Mientras `lineRead` es null, todo Product que está en la Sale muestra la marca Loading.
- Una fila rechazada conserva los controles que ya tenía para bajar o sacar la línea, y no se agrega ningún control.
- `NuevaVentaSheet.tsx` y `NewSaleSheetHost.tsx` pasan el `lineRead` de `useNewSalePricing`.
- `saleDraft.ts` ya no exporta su propio `saleLineInputsOf`.
- `productRows.test.ts`: con una línea rechazada, dos líneas que llegan al Bulk minimum solo junto con ella se cotizan a precio de lista, igual que después de sacar esa línea.
- El test de pantalla "a date change that drops a Product refuses its line" pasa: la fila muestra el último nombre conocido, No price y "This product is no longer available. Remove the line.", sin tocar nada.
- Los tests que ya existen de `ProductResultsTable` y `NuevaVentaProductos` están actualizados a las props nuevas.
- `readLinesOf(` se llama fuera de los tests solo en `sales/useNewSalePricing.ts` y `sales/saleLines.ts`, y el cast `as PricedLine` aparece solo en `sales/saleLines.ts`.
- `NuevaVenta.tsx`, `pricing.ts` y los archivos de `web/src/mobile-standard/offenders` no cambian.
- Los jobs de CI `web` y `vitest` están en verde.

## Out of scope

- Montar la Sheet de New sale en una ruta (GH-496) y agregar algo a la Navigation.
- Conectar la edición y los pasos de una línea, y borrar `saleDraft.lineEditOf` y `saleDraft.lineEditChanged` de dos argumentos (parte switch de GH-1545).
- Textos nuevos, controles nuevos y un conteo o resumen de rechazos.
- Dejar fija arriba, o mostrar fuera de la búsqueda, una fila rechazada.
- Cambios en `NuevaVenta.tsx`, `pricing.ts` o los archivos de offenders.

## Decisions

- Una fila rechazada pierde solo su +, y conserva sin cambios los controles que ya tenía para bajar o sacar la línea.
  - Reason: sacar la línea es el arreglo al que apunta el motivo, y sumar cantidad a una línea que no se puede cotizar no le sirve a nadie.
- Mientras el read no respondió, los Products de la Sale muestran Loading, y las filas que no están en la Sale se cotizan como si ninguna línea contara para el Bulk minimum.
  - Reason: mostrar un precio "por ahora" que no mira la Unit rompería la regla de una sola respuesta.
- Una fila rechazada sigue las reglas normales de búsqueda y orden.
  - Reason: la línea misma muestra el mismo motivo y la Sale no se puede guardar con una línea rechazada, así que fijarla arriba sería comportamiento nuevo sin valor.
- No hay conteo ni resumen de rechazos.
  - Reason: cada fila y cada línea explican lo suyo, y un conteo repetiría lo mismo en un elemento que nadie dibujó.

## Risks

Las filas que no están en la Sale pueden pasar brevemente del precio de lista al Bulk price cuando responde el read. Se acepta: es la respuesta correcta en cada momento.
La línea de rechazo, el − que se conserva y la marca Loading todavía no se compararon con el dibujo de New sale. Se juzgan en la Design capture, según Drawing as guide.

## Screens

Las pantallas salen de la etapa de diseño.

## Slices

### products-list-priced-from-line-read

#### Acceptance criteria

- La lista de Products de New sale cotiza los Products de la Sale solo desde `lineRead.priced`, y las otras filas sobre la Bulk basis de esas líneas solamente.
- Una línea rechazada muestra No price sin + ni Loading, y debajo su `refusal` tal cual, con el Attention icon y sin tocar nada.
- Mientras `lineRead` es null, los Products de la Sale muestran Loading.
- `saleDraft.saleLineInputsOf` se borró, y los tests de `productRows`, de pantalla, de `ProductResultsTable` y de `NuevaVentaProductos` pasan en `web` y `vitest`.

#### Risks

- bulk-price-flicker-on-load
- drawing-unverified-refusal-row
