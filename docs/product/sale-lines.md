## Jobs

- Cuando entrego un pedido y agrego o edito una línea en New sale, quiero que la cantidad que tipeo y los pasos − / + sigan la Unit propia de ese Product (unidades, kilogramos, litros o cualquier otra), así registro la venta en pocos toques y nunca se guarda una cantidad que esa Unit no admite. (Parte 2 de GH-1545. Es el job del BRIEF "When I hand over an order…" acotado a la cantidad de una línea, y sirve a "Assume nothing", criterio 4. Esta parte es la base: ninguna pantalla llama todavía a las funciones nuevas, así que el vendedor no ve nada distinto. El job se juzga cuando la parte switch de GH-1545 las conecte.) Criterios de éxito propios:
  1. Todo rechazo de cantidad de una línea de New sale sale solo de `lineQuantityOf`, mediante `quantityRefusal` o la clave `lineProductGone`. Ningún otro archivo arma ni cambia ese texto.
  2. El vendedor no ve ningún cambio: New sale se comporta como hoy, `saleDraft.lineEditOf` y `saleDraft.lineEditChanged` de dos argumentos siguen andando hasta la parte switch, y `NuevaVenta.tsx`, `pricing.ts` y los archivos de `web/src/mobile-standard/offenders` no cambian.
  3. El guard rompe el build si otro archivo que no es de test bajo `src/sales/` o `src/screens/ventas/` nombra `parseQuantityInput` o `stepQuantity`.
  4. Tests rápidos y autocontenidos fijan el comportamiento: rechazo y aceptación según la Unit, el rechazo con Unit null, `too_large`, la comparación de cantidades por valor leído, los resultados de los pasos y la `bulkBasisOf` exacta en el tope. La oración nueva pasa `copyLimits.test.ts`, dentro de `REFUSAL_AIM` o listada en `LONG_REFUSALS`.
- Cuando armo una venta en el teléfono y una de sus líneas no se puede cotizar, quiero que la lista de Products muestre en la fila de ese Product que no tiene precio y por qué, con las mismas palabras que usa la línea, así arreglo o saco la línea en vez de confiar en un precio que la venta rechazaría. (Parte 3 de GH-1545. Sirve al mismo job del BRIEF "When I hand over an order…": un precio en la lista que la Sale rechazaría es la misma falla de cotizar de memoria, en otro lugar. Ninguna ruta monta la Sheet de New sale hasta GH-496, así que todavía nadie lo ve.) Criterios de éxito propios:
  1. **Una sola respuesta**: todo precio de la lista para un Product que está en la Sale sale del único read de líneas (`lineRead`). Nunca se muestra un precio para una línea rechazada, y nunca se calcula con una conversión que no mira la Unit.
  2. **Una línea rechazada explica por qué**: con las lecturas listas, muestra "No price", sin + y nunca con la marca Loading. Debajo aparecen enseguida, sin tocar nada, el Attention icon y el texto del rechazo tal como lo da el read.
  3. **Las otras filas no cambian**: una línea rechazada no suma para el Bulk minimum, y las otras filas se cotizan como si no estuviera.

# Líneas de New sale

## Qué es hoy

Una **Sale line** de la Sale in progress lleva un Product, el texto de su cantidad, un Gift y un Special price (sale-in-progress.md, "Líneas"). Desde la parte 2 de GH-1545, `web/src/sales/saleLines.ts` es el único módulo que lee, rechaza y mueve el texto de cantidad de una línea de New sale, y lo hace en la Unit del Product de esa línea (quantity.md, "Helpers de un campo de cantidad (front)").

Desde la parte 3 de GH-1545, la lista de Products de New sale (`NuevaVentaProductos` en el teléfono, `ProductResultsTable` en la computadora) se cotiza desde el único read de líneas, `lineRead` (`{ priced, refused }`, que da `useNewSalePricing`), y ya no desde la conversión propia del draft, que no miraba la Unit. `saleDraft.saleLineInputsOf` se borró, y el único que arma los inputs de precio es `saleLines.saleLineInputsOf`. Hasta la parte switch, sale-in-progress.md todavía describe la cotización de la lista sobre el borrador entero; donde difiera, rige este archivo.

La edición y los pasos de una línea siguen sin conectarse: la New sale en producción sigue con las reglas de sale-in-progress.md (a lo sumo dos decimales, sin mirar la Unit) y con `saleDraft.lineEditOf` y `saleDraft.lineEditChanged` de dos argumentos. Las conecta la parte switch de GH-1545, que además borra esas dos funciones viejas y `saleDraft.isQuantityHundredths`, y pone sale-in-progress.md de acuerdo. Ninguna ruta monta la Sheet de New sale hasta GH-496.

Antes de la parte 2, la lógica de edición y de pasos de una línea no conocía la Unit: un Product por kilogramo y uno por unidad se trataban igual, 2,5 pasaba en `unit` y los pasos ignoraban los decimales de la Unit.

## Reglas

### Cantidad de una línea: `lineQuantityOf`

- Es el único lugar que arma el texto de rechazo de la cantidad de una línea. Lee el texto con `parseQuantityInput(text, unit)` y lo rechaza con `quantityRefusal(parse, unit, 'positive')`, que le pasa `too_large` tal cual. Ningún componente ni hook arma o cambia ese texto.
- **Unit null**: una línea cuya Unit es null es una línea cuyo Product ya no se ofrece, por ejemplo porque se archivó, se eliminó o un cambio de fecha lo dejó afuera de la respuesta de products. Nunca es un Product sin Unit, porque todo Product tiene una Unit obligatoria (glosario: Unit). Se rechaza con la clave `sales:newSale.lineProductGone`, "This product is no longer available. Remove the line.", leída con `instanceText`. A esa línea nunca se le da una Unit por defecto, y `inputModeFor(null)` sigue siendo `'decimal'`.
- **Tope de tamaño**: ya no hay un chequeo propio contra `MAX_QUANTITY_HUNDREDTHS`. Lo cubre el `too_large` del parse compartido (13 dígitos enteros, quantity.md, "Tope de 13 dígitos enteros"), así que los valores aceptados no cambian. Un rechazo por tamaño se lee "Enter a smaller quantity.". La constante sigue exportada hasta que la parte switch borre `saleDraft.isQuantityHundredths`, su último uso.

### Edición de una línea: `LineEdit` y `lineEditOf`

- `LineEdit` es un tipo marcado `{ quantityText, gift, specialPrice }` que solo arma `lineEditOf`.
- `lineEditOf(buffer { quantityText, gift, specialText }, unit: Unit | null, format)` da `{ ok: true, edit }` o `{ ok: false, refusal }`, con un solo rechazo:
  1. `{ kind: 'quantity', text }`: la cantidad no pasa `lineQuantityOf`, y el texto es el que da `lineQuantityOf`;
  2. `{ kind: 'giftWithSpecial' }`: Gift con cualquier texto de Special price no vacío;
  3. `{ kind: 'specialZero' }`: un texto de Special price no vacío que no se lee como dinero o que da 0 o menos.
- El orden de los chequeos y las reglas del Special price son las de `saleDraft.lineEditOf`, y reusa `isSpecialPrice`, definido en `saleLines.ts` y reexportado por `saleDraft`. Un texto de Special price vacío es ningún Special price, no un rechazo.
- Ejemplos: 2,5 se rechaza en `unit`, 1,25 pasa en `kilogram`, y `10000000000000` en `unit` se rechaza con el texto de `quantityRefusal({kind:'too_large'}, 'unit', 'positive')`.

### ¿Cambió la línea?: `lineEditChanged`

- `lineEditChanged(line { quantityText, gift, specialPrice }, buffer, unit | null, format)` dice si lo tipeado en el detalle de línea difiere de la línea.
- Un buffer rechazado cuenta como cambio.
- Las cantidades se comparan por valor leído en la Unit de la línea: 1,5 y 1,50 en `kilogram` son iguales.
- Con Unit null, cualquier texto distinto del de la línea cuenta como cambio; con el mismo texto, la Unit null no cuenta como cambio por sí sola; deciden el Gift y el Special price.

### Pasos: `lineStepOf`

- `lineStepOf(text, unit: Unit | null)` da `{ up: string | null; down: string | null }`.
- Los dos son null cuando `lineQuantityOf` rechaza el texto: eso cubre una Unit null, un texto vacío y 0.
- Si no, usa `stepQuantity(parse, 'positive')` y escribe cada resultado permitido con `formatQuantityFigure`. Un paso mueve exactamente una unidad entera y nunca deja una línea en 0 ni la saca: `lineStepOf('1', 'unit')` da `{ up: '2', down: null }`.

### Lista de Products de New sale, cotizada desde `lineRead`

- **Una sola respuesta**:
  - `pricedDraftLines` recibe `lines: readonly PricedLine[]` y las cotiza con `saleLines.saleLineInputsOf`.
  - `pricedRows` recibe `lineRead: LineRead` y `nameOf`, ya no el draft, y no tiene ningún parámetro `draftIds`. Saca los ids de la Sale solo del `lineRead`: primero los de `priced`, después los de `refused`. Arma una fila por cada uno, con el nombre que da `nameOf` (el último conocido) y el Stock en null si la vista de Stock no tiene fila, y después una fila por cada Product listado, sin archivar y que no está en la Sale. El orden lo decide después `visibleRows`, por nombre.
  - `NuevaVentaProductos` recibe `lineRead` y `nameOf`, y saca sus `priceInputs` de `saleLineInputsOf(lineRead?.priced ?? [])`. Los precios de las líneas de la Sale siguen saliendo de `pricing.sale.lines`.
  - `ProductResultsTable` recibe `lineRead: LineRead | null` y `nameOf` por props, y nunca llama a `readLinesOf`. Mientras `lineRead` es null muestra su línea de carga de siempre, que no es un estado nuevo: `lineRead` es null solo mientras los Products no cargaron.
  - `NuevaVentaSheet.tsx` y `NewSaleSheetHost.tsx` pasan el `lineRead` y el `nameOf` de `useNewSalePricing`.
  - Se da por hecho que toda línea del draft viene de un Product que la lista mostró, así que `nameOf` siempre lo conoce.
- **Línea rechazada**:
  - Un Product cuya línea está en `lineRead.refused` tiene `pricing: null` sea cual sea el Customer type, aunque el tipo esté pendiente.
  - En el teléfono, una vez que las lecturas están listas (`status` `ready`), su fila muestra la marca "No price" con su Attention icon, sin + y nunca con la marca Loading. Conserva el último nombre conocido del Product, que da `nameOf` y reemplaza al nombre de respaldo `common:noLongerAvailable`.
  - Debajo, enseguida y sin tocar nada, va una línea `FieldRefusal` con el Attention icon. Su texto es el `refusal` de la entrada en `lineRead.refused`, impreso tal cual. Ese texto lo arma solo `lineQuantityOf`.
  - La línea va dentro del `li` de la fila, en su propio bloque. La fila es una columna (`nv-productos__fila--linea`), y el nombre, el precio y el stepper van en su propia línea flex (`nv-productos__linea`), con 44 px de alto tocable. La línea de rechazo nunca comparte renglón con el nombre, ocupa todo el ancho y se parte en varios renglones si hace falta.
  - Un Product que la respuesta de products ya no trae, por ejemplo después de un cambio de fecha, se lee "This product is no longer available. Remove the line.".
  - La fila muestra dos Attention icons, uno en "No price" y otro en la línea de rechazo. Que queden los dos lo decide el dueño.
- **Mientras llega la respuesta de una fecha**: con las lecturas refrescando (`status` distinto de `ready`), una línea rechazada muestra la marca Loading, sin + y sin el texto del rechazo, porque el read puede cambiar con la respuesta. El texto aparece cuando las lecturas vuelven a estar listas.
- **Línea con precio sin respuesta**: una línea que está en `priced` y que el cálculo de precio dejó sin respuesta sigue tirando un error en `pricedRows`. Nunca se muestra como "No price".
- **Controles**: una fila rechazada pierde solo su +, en lugar del cual queda un espacio vacío (`nv-productos__paso-vacio`). El − y el toque que abre el detalle de la línea quedan como están, y no se agrega ninguno.
- **Otras filas**: las filas que no están en la Sale conservan `rowPrices` sobre la Bulk basis de las líneas con precio, y solo de ellas. Una línea rechazada no suma nada para el Bulk minimum, así que dos líneas que llegan al Bulk minimum solo junto con ella se cotizan a precio de lista, igual que después de sacarla.
- **Cargando**:
  - En el teléfono, una línea de la Sale que todavía no tiene resultado muestra la marca Loading compacta en la celda del precio y conserva su +, salvo que esté rechazada. Nunca se muestra un precio "por ahora".
  - Mientras `lineRead` es null, las filas que no están en la Sale muestran su precio como si ninguna línea contara para el Bulk minimum, y pueden pasar al Bulk price cuando el read responde.
- **Búsqueda y orden**: una fila rechazada sigue las reglas normales de búsqueda y orden de la lista y no queda fija arriba. Con una búsqueda activa, también son candidatas las líneas cuyo Product ya no viene en la respuesta de products: se buscan por su último nombre conocido y se muestran como fila de línea, nunca entre los más vendidos. No hay conteo ni resumen de rechazos: cada fila y cada línea explican lo suyo.

### Guardar

- El cuerpo de una Sale se arma solo con `pricing.complete.lines`, y `complete` es null mientras alguna línea esté rechazada, así que una Sale con una línea rechazada (una Unit null incluida) no se puede guardar hasta sacar esa línea.
- La Bulk basis se sigue calculando exacta en el tope: dos líneas de `9999999999999,99` dan una `bulkBasisOf` de 1999999999999998.

### Guard de arquitectura (`web/src/architecture/newSalePricingGuard.ts`)

- Regla 6: `formatQuantityFigure` se permite en `sales/saleLines.ts` y en `sales/useNewSalePricing.ts`. Desde la parte switch, solo en `sales/saleLines.ts`.
- Regla 7: en un archivo que no es de test bajo `src/sales/` o `src/screens/ventas/`, `parseQuantityInput` y `stepQuantity` aparecen solo en `sales/saleLines.ts`. `src/test/` queda exento.
- El cast `as PricedLine` aparece solo en `sales/saleLines.ts`, tests incluidos, y `readLinesOf(` se llama fuera de los tests solo en `sales/useNewSalePricing.ts` y `sales/saleLines.ts`.

### Texto

- La única oración propia de esta capacidad es `sales:newSale.lineProductGone`, "This product is no longer available. Remove the line.". Vive en los catálogos `en` y `en-XA` del Copy module y en la línea de base que el Copy module exige para las claves de `sales`. Nunca va a `copy/refusalKeys.json` ni a las líneas de base de `refusals`, porque no es un código de rechazo del backend.
- Sigue los Writing standards. Si supera `REFUSAL_AIM`, va a `LONG_REFUSALS` con sus dos oraciones, sin acortarla.
- Desde la parte 3 se muestra bajo la fila de un Product rechazado en la lista de Products, con el Attention icon, y la lista reusa "No price". Cuando la parte switch la muestre en la línea, va debajo del campo con el Attention icon, como cualquier rechazo de cantidad.

### Pantalla

`NuevaVentaProductos` tiene `route: null` en el registro de pantallas hasta GH-496, así que no tiene Screen image ni Design capture lado a lado. Tres estados no tienen dibujo aprobado y van al dueño antes de GH-496, según la regla del 2026-12-03: la marca Loading por fila, "No price" sin + y la línea de rechazo bajo la fila.

## Fuera de esta capacidad

- Conectar la edición y los pasos de una línea a New sale, borrar las versiones de dos argumentos de `saleDraft` y poner de acuerdo sale-in-progress.md: es de la parte switch de GH-1545. El título del detalle de línea en `NewSaleSheetHost.tsx` todavía usa el respaldo `noLongerAvailable` hasta esa parte.
- Montar la Sheet de New sale en una ruta: es de GH-496. No se agrega nada a la Navigation.
- `NuevaVenta.tsx`, `pricing.ts` y `web/src/mobile-standard/offenders` no cambian.
- No hay otros casos de Unit desconocida, ni textos o controles nuevos, ni un resumen de rechazos.
- Qué muestra la barra "Ver la venta" mientras hay una línea rechazada.

## Métricas

- **Éxito del job** (se mide cuando sale la parte switch y GH-496 monta la Sheet): una Sale se sigue registrando desde el teléfono en menos de un minuto (BRIEF), y ninguna Sale line guardada tiene una cantidad que la Unit de su Product no admite.
- **Parte 2**: cero lugares, fuera de `sales/saleLines.ts`, que lean, rechacen o muevan una cantidad de línea bajo `src/sales/` o `src/screens/ventas/` (lo cuenta el guard, regla 7). Todos los tests de `saleLines.test.ts` y del guard en verde, y `copyLimits.test.ts` en verde con la oración nueva.
- **Parte 3**:
  - Cero precios en la lista de Products para un Product de la Sale que no salgan de `lineRead.priced`, y cero llamadas a `readLinesOf(` fuera de `useNewSalePricing.ts` y `saleLines.ts`.
  - Con las lecturas listas, toda línea rechazada muestra "No price" y su rechazo sin tocar nada, y nunca la marca Loading (test de pantalla "a date change that drops a Product refuses its line", que cubre también el paso por el refresco).
  - Con una línea rechazada, las otras filas dan el mismo precio que sin ella (`productRows.test.ts`).
