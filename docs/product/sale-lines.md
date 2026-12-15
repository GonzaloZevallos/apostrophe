## Jobs

- Cuando entrego un pedido y agrego o edito una línea en New sale, quiero que la cantidad que tipeo y los pasos − / + sigan la Unit propia de ese Product (unidades, kilogramos, litros o cualquier otra), así registro la venta en pocos toques y nunca se guarda una cantidad que esa Unit no admite. (Parte 2 de GH-1545. Es el job del BRIEF "When I hand over an order…" acotado a la cantidad de una línea, y sirve a "Assume nothing", criterio 4. Esta parte es la base: ninguna pantalla llama todavía a las funciones nuevas, así que el vendedor no ve nada distinto. El job se juzga cuando la parte switch de GH-1545 las conecte.) Criterios de éxito propios:
  1. Todo rechazo de cantidad de una línea de New sale sale solo de `lineQuantityOf`, mediante `quantityRefusal` o la clave `lineProductGone`. Ningún otro archivo arma ni cambia ese texto.
  2. El vendedor no ve ningún cambio: New sale se comporta como hoy, `saleDraft.lineEditOf` y `saleDraft.lineEditChanged` de dos argumentos siguen andando hasta la parte switch, y `NuevaVenta.tsx`, `pricing.ts` y los archivos de `web/src/mobile-standard/offenders` no cambian.
  3. El guard rompe el build si otro archivo que no es de test bajo `src/sales/` o `src/screens/ventas/` nombra `parseQuantityInput` o `stepQuantity`.
  4. Tests rápidos y autocontenidos fijan el comportamiento: rechazo y aceptación según la Unit, el rechazo con Unit null, `too_large`, la comparación de cantidades por valor leído, los resultados de los pasos y la `bulkBasisOf` exacta en el tope. La oración nueva pasa `copyLimits.test.ts`, dentro de `REFUSAL_AIM` o listada en `LONG_REFUSALS`.

# Líneas de New sale

## Qué es hoy

Una **Sale line** de la Sale in progress lleva un Product, el texto de su cantidad, un Gift y un Special price (sale-in-progress.md, "Líneas"). Desde la parte 2 de GH-1545, `web/src/sales/saleLines.ts` es el único módulo que lee, rechaza y mueve el texto de cantidad de una línea de New sale, y lo hace en la Unit del Product de esa línea (quantity.md, "Helpers de un campo de cantidad (front)").

Las funciones de esta capacidad son las versiones vivas. Todavía ninguna pantalla las llama: la New sale en producción sigue con las reglas de sale-in-progress.md (a lo sumo dos decimales, sin mirar la Unit) y con `saleDraft.lineEditOf` y `saleDraft.lineEditChanged` de dos argumentos. Las conecta la parte switch de GH-1545, que además borra esas dos funciones viejas y `saleDraft.isQuantityHundredths`, y pone sale-in-progress.md de acuerdo.

Antes de esta parte, la lógica de edición y de pasos de una línea no conocía la Unit: un Product por kilogramo y uno por unidad se trataban igual, 2,5 pasaba en `unit` y los pasos ignoraban los decimales de la Unit.

## Reglas

### Cantidad de una línea: `lineQuantityOf`

- Es el único lugar que arma el texto de rechazo de la cantidad de una línea. Lee el texto con `parseQuantityInput(text, unit)` y lo rechaza con `quantityRefusal(parse, unit, 'positive')`, que le pasa `too_large` tal cual. Ningún componente ni hook arma o cambia ese texto.
- **Unit null**: una línea cuya Unit es null es una línea cuyo Product ya no se ofrece, por ejemplo porque se archivó o se eliminó. Nunca es un Product sin Unit, porque todo Product tiene una Unit obligatoria (glosario: Unit). Se rechaza con la clave `sales:newSale.lineProductGone`, "This product is no longer available. Remove the line.", leída con `instanceText`. A esa línea nunca se le da una Unit por defecto, y `inputModeFor(null)` sigue siendo `'decimal'`.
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

### Guardar

- El cuerpo de una Sale se arma solo con `pricing.complete.lines`, y `complete` es null mientras alguna línea esté rechazada, así que una Sale con una línea rechazada (una Unit null incluida) no se puede guardar hasta sacar esa línea.
- La Bulk basis se sigue calculando exacta en el tope: dos líneas de `9999999999999,99` dan una `bulkBasisOf` de 1999999999999998.

### Guard de arquitectura (`web/src/architecture/newSalePricingGuard.ts`)

- Regla 6: `formatQuantityFigure` se permite en `sales/saleLines.ts` y en `sales/useNewSalePricing.ts`. Desde la parte switch, solo en `sales/saleLines.ts`.
- Regla 7: en un archivo que no es de test bajo `src/sales/` o `src/screens/ventas/`, `parseQuantityInput` y `stepQuantity` aparecen solo en `sales/saleLines.ts`. `src/test/` queda exento.
- El cast `as PricedLine` aparece solo en `sales/saleLines.ts`, tests incluidos, y `readLinesOf(` se llama fuera de los tests solo en `sales/useNewSalePricing.ts` y `sales/saleLines.ts`.

### Texto

- La única oración nueva es `sales:newSale.lineProductGone`, "This product is no longer available. Remove the line.". Vive en los catálogos `en` y `en-XA` del Copy module y en la línea de base que el Copy module exige para las claves de `sales`. Nunca va a `copy/refusalKeys.json` ni a las líneas de base de `refusals`, porque no es un código de rechazo del backend.
- Sigue los Writing standards. Si supera `REFUSAL_AIM`, va a `LONG_REFUSALS` con sus dos oraciones, sin acortarla.
- Todavía no se ve en ninguna pantalla. Cuando la parte switch la muestre, va debajo del campo con el Attention icon, como cualquier rechazo de cantidad.

## Fuera de esta capacidad

- Conectar las funciones a New sale, y borrar las versiones de dos argumentos de `saleDraft`: es de la parte switch de GH-1545.
- `NuevaVenta.tsx`, `pricing.ts` y `web/src/mobile-standard/offenders` no cambian.
- No hay otros casos de Unit desconocida ni otros textos nuevos.

## Métricas

- **Éxito del job** (se mide cuando sale la parte switch): una Sale se sigue registrando desde el teléfono en menos de un minuto (BRIEF), y ninguna Sale line guardada tiene una cantidad que la Unit de su Product no admite.
- **Esta parte**: cero lugares, fuera de `sales/saleLines.ts`, que lean, rechacen o muevan una cantidad de línea bajo `src/sales/` o `src/screens/ventas/` (lo cuenta el guard, regla 7); cero cambios visibles en New sale; todos los tests de `saleLines.test.ts` y del guard en verde, y `copyLimits.test.ts` en verde con la oración nueva.
