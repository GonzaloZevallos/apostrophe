## Jobs

**Cuando** registro una venta sin envío para cobrar (el cliente la retira, o se la entrego yo), **quiero** dejar Shipping charged vacío y ver igual la venta cotizada, **para** registrarla en pocos toques sin tipear un 0. (Parte 1 de GH-1196: la sirve la regla "un Shipping charged en blanco cuenta como $0" de `pricedSaleOf` en la New sale nueva. Afina el primer trabajo de BRIEF, "una venta se registra desde el teléfono en menos de un minuto"; no es un trabajo nuevo. Dice "sin envío para cobrar" y no "sin entrega" porque, por Assume nothing, un Business puede no enviar nunca nada).

## Qué es

El **Shipping charged** es lo que el Customer paga por el envío, sumado a lo que compró (glosario). En New sale se tipea como texto en un campo de dinero, y ese texto se lee con el Money format del Business. Esta capacidad dice cómo se lee ese texto para cotizar la venta: cuándo es $0, cuándo es un monto y cuándo se rechaza, y con qué palabras. Lo que pasa con el monto una vez leído (que se suma al total de la Sale, que se guarda tal como se ingresó, que se muestra en la fila Date, shipping and note) está en sales.md y en sale-in-progress.md.

Antes del flip, en la New sale de entonces (`NuevaVenta.tsx`), un Shipping charged en blanco se rechazaba: para una venta sin envío para cobrar, la vendedora tenía que tener 0 en el campo. Si la pantalla arranca el campo en 0 o vacío no cambia esta regla.

Desde la parte 1 de GH-1750, `sale-new` monta la New sale nueva, que usa `newSalePricing`, así que la regla nueva es la que le llega a la vendedora (sale-in-progress.md).

## Reglas

### Qué es un envío en blanco

- `isBlankShipping(text)`, en `web/src/sales/shipping.ts`, es verdadero cuando `text.trim()` está vacío. Es la única definición de un envío en blanco: `''` y `'  '` son en blanco; `'0'` no lo es, es un monto legible.

### Cotización en la New sale nueva

- `pricedSaleOf` (`web/src/sales/newSalePricing.ts`) cotiza un Shipping charged en blanco como 0 y devuelve una venta completa: `collectStateOf` la da como lista para cobrar, con `shippingCharged` 0. La vendedora nunca ve que el campo esté mal por dejarlo vacío.
- Un texto que `parseShipping` lee cotiza con ese monto, `'0'` incluido.
- Un texto que no se lee (negativo, que no es un número, o con más decimales que los del Money format del Business) deja la venta con `complete: null`, que `collectStateOf` convierte en `shippingInvalid`.
- El "en blanco es $0" vive solo en `pricedSaleOf`, a través de `isBlankShipping`. `parseShipping` no cambia y sigue diciendo que un texto en blanco no se lee.
- El borrador de New sale abre el Shipping charged en `'0'` (`initialDraft`), y un campo que la vendedora vacía también cotiza como $0 (comentario de `pricedSaleOf` en `newSalePricing.ts`). Es el comportamiento buscado.

### Rechazo

- `shippingRefusalOf(text, format): string | null`, en `web/src/sales/shipping.ts`, da el texto con que se rechaza un Shipping charged, o null si no se rechaza:
  - null cuando el texto está en blanco o cuando `parseShipping` lo lee;
  - si no, `tooManyDecimalsMessage(format)` cuando `parseMoneyInput` informa demasiados decimales para el Money format del Business;
  - si no, `SALES_TEXT.shippingNotNegative`.
- Si un texto se lee o no lo decide solo `parseShipping`; `parseMoneyInput` solo distingue el motivo de los demasiados decimales. El límite de decimales es el del Money format de cada Business, nunca uno fijo.
- No agrega ninguna clave al Copy module: usa solo `shippingNotNegative` y `tooManyDecimalsMessage`, que ya existen.
- El rechazo y la cotización nunca discrepan: un texto se rechaza exactamente cuando `collectStateOf(pricedSaleOf(...))` da `shippingInvalid`.

| Texto del Shipping charged | Cotización | Rechazo |
|---|---|---|
| en blanco (`''`, `'  '`) | lista, `shippingCharged` 0 | null |
| legible por `parseShipping`, como `'0'` | lista con ese envío | null |
| negativo, como `'-5'` | `shippingInvalid` | `shippingNotNegative` |
| más decimales que el Money format | `shippingInvalid` | `tooManyDecimalsMessage(format)` |
| no es un número, como `'abc'` | `shippingInvalid` | `shippingNotNegative` |

Los textos con coma decimal (`'1,234'`, `'12,345'`, `'1,2345'`) caen en la fila que les den `parseShipping` y `parseMoneyInput` con cada Money format; esta capacidad no fija su resultado, solo que las dos comprobaciones coincidan.

### El formulario anterior

- `NuevaVenta.tsx` no cambia: rechaza un Shipping charged en blanco y un test lo fija; queda sin forma de llegar a él hasta que #1683 lo borre.

## Fuera de esta capacidad (por ahora)

- Cambiar pantallas (`NuevaVenta.tsx` incluida) y el flip de GH-496: quedaron fuera de esta capacidad; el flip llegó después, con la parte 1 de GH-1750.
- Cualquier cambio a `parseShipping`.
- Textos nuevos para el rechazo del Shipping charged.
- Cambiar el envío desde la Collect Sheet con la recotización en vivo (resto de #1196, sale-in-progress.md).

## Métricas

- Test de tabla sobre `''`, `'  '`, `'0'`, `'-5'`, `'1,234'`, `'12,345'`, `'1,2345'` y `'abc'`, a 0 y a 2 decimales del Money format, que pasa en el Gate (vitest): `collectStateOf(pricedSaleOf(...))` es `shippingInvalid` exactamente cuando `shippingRefusalOf` no es null, y un texto en blanco da lista con `shippingCharged` 0.
- El caso existente de `newSalePricing.test.ts` con `''` da lista.
- Un test con Testing Library fija que `NuevaVenta.tsx`, el formulario anterior, al que ya no se puede llegar, sigue rechazando un Shipping charged en blanco.
- Textos en blanco que la cotización de la New sale nueva convierte en `shippingInvalid`: 0.
- Textos de la tabla en que el rechazo y la cotización discrepan: 0.
- Claves del Copy module agregadas o cambiadas: 0; `en.baseline.json` sin cambios.
- Cambios a `parseShipping` y a `NuevaVenta.tsx`: 0. Lugares fuera de `pricedSaleOf` que tratan un texto en blanco como $0: 0.
- Vara del trabajo, que se juzga con el flujo montado y no está dada por pasada: una venta sin envío para cobrar llega a Collect sin tipear un 0, dentro de la vara de menos de un minuto de sales.md, criterio 1. No hay medición de uso en la app.
