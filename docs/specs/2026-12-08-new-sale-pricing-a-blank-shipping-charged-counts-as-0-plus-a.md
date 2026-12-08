---
status: draft
---
## Goal

La New sale nueva, que todavía no tiene ruta, deja de rechazar un Shipping charged en blanco: lo cotiza como $0 y la venta llega a Collect lista para cobrar. Sirve a la vendedora que registra una venta sin envío para cobrar y no quiere tipear un 0. Se suma una sola definición de envío en blanco (`isBlankShipping`) y un helper de rechazo (`shippingRefusalOf`) que coincide siempre con la cotización. Esta parte no cambia ninguna pantalla con ruta: la NuevaVenta en vivo sigue rechazando un envío en blanco hasta el flip de GH-496.

## Acceptance criteria

- `web/src/sales/shipping.ts` exporta `isBlankShipping(text)`, verdadero exactamente cuando `text.trim()` está vacío.
- `web/src/sales/shipping.ts` exporta `shippingRefusalOf(text, format): string | null`, que da null para un texto en blanco o legible por `parseShipping`, `tooManyDecimalsMessage(format)` cuando `parseMoneyInput` informa demasiados decimales y `SALES_TEXT.shippingNotNegative` en cualquier otro caso.
- `shippingRefusalOf` decide si un texto se lee solo mediante `parseShipping` y usa solo `shippingNotNegative` y `tooManyDecimalsMessage`.
- `pricedSaleOf` cotiza un Shipping charged en blanco como 0 y devuelve una venta completa; un texto ilegible sigue dando `complete: null`, que `collectStateOf` convierte en `shippingInvalid`.
- `newSalePricing.ts` lleva un comentario que registra el riesgo del flip: si el anfitrión deja de llamar a `setShipping('0')`, un campo vaciado también significa $0.
- Un test de tabla sobre `''`, `'  '`, `'0'`, `'-5'`, `'1,234'`, `'12,345'`, `'1,2345'` y `'abc'`, a 0 y a 2 decimales, comprueba que `collectStateOf(pricedSaleOf(...))` es `shippingInvalid` exactamente cuando `shippingRefusalOf` no es null, y que un texto en blanco da lista con `shippingCharged` 0.
- El caso existente de `newSalePricing.test.ts` con `''` da lista.
- Un test con Testing Library fija que la NuevaVenta con ruta sigue rechazando un Shipping charged en blanco.
- `parseShipping` y `NuevaVenta.tsx` no cambian.
- No se agrega ni se cambia ninguna clave del Copy module y `en.baseline.json` no cambia.
- El Gate pasa (web, vitest, ci-ok).

## Out of scope

- Cualquier pantalla con ruta, NuevaVenta incluida, y el flip de GH-496.
- Cualquier cambio a `parseShipping`.
- Textos nuevos.
- La parte 2 de GH-1196: el `pricing` vivo en la Collect Sheet, la recotización, `repriceNote`, `noPriceOnDate` y el retiro de `dateShippingLocked`.

## Decisions

- La historia de trabajo dice "sin envío para cobrar" y no "sin entrega".
  - Reason: por Assume nothing, un Business puede no enviar nunca nada, así que el trabajo es no tener nada que cobrar por envío.
- Se acepta que, tras el flip, un campo de envío vaciado signifique $0 aunque el anfitrión deje de precargar 0.
  - Reason: es justo el comportamiento que pide el trabajo, y el comentario en el código lo deja registrado.
- El PRD no fija si `'1,234'`, `'12,345'` y `'1,2345'` se rechazan con cada Money format; el test exige solo que las dos comprobaciones coincidan.
  - Reason: que un texto se lea lo deciden `parseShipping` y `parseMoneyInput`, que esta parte no cambia.
- La regla se documenta en una capacidad nueva, `docs/product/shipping-charged.md`, y `sale-in-progress.md` queda como está.
  - Reason: ninguna capacidad decía cómo se cotiza un envío en blanco, y nada de lo que dice `sale-in-progress.md` queda contradicho.

## Risks

Riesgo del flip: si el anfitrión deja de poner 0 en el envío, un campo vaciado también significa $0; está aceptado y registrado en el código.
La comprobación de decimales depende del Money format de cada Business (0 o 2 decimales); el test de tabla cubre los dos.

## Screens

none

## Slices

### blank-shipping-as-zero

#### Acceptance criteria

- `isBlankShipping` y `shippingRefusalOf` existen en `web/src/sales/shipping.ts` con las reglas de arriba, y `shippingRefusalOf` decide si un texto se lee solo mediante `parseShipping`.
- `pricedSaleOf` cotiza un envío en blanco como 0 con una venta completa, y un texto ilegible sigue dando `shippingInvalid`; el comentario del riesgo del flip está en `newSalePricing.ts`.
- El test de tabla a 0 y a 2 decimales, el caso actualizado de `''` y el test de la NuevaVenta con ruta pasan en vitest.
- `parseShipping`, `NuevaVenta.tsx`, el Copy module y `en.baseline.json` no cambian.

#### Risks

- flip-blank-means-zero
- money-format-decimals
