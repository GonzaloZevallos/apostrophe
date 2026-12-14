---
status: draft
---
## Goal

La parte 1 de GH-1517 prepara el front para que quien vende cambie la cantidad de una línea de New sale en la Unit propia del Product, con un paso o tipeando, y sepa en el momento si esa cantidad no se puede vender. Entrega tres cosas: el piso `positive` en `stepQuantity`, el mismo rechazo para ese piso en `quantityRefusal` y la Unit de cada Product en el tipo `Variety` de la lectura de Products del front. No tiene pantalla: sirve al job de registrar una Sale en el teléfono en menos de un minuto solo a través de las partes siguientes de GH-1517.

## Acceptance criteria

- `QuantityFloor` en `web/src/domain/stepQuantity.ts` admite `'positive'`, y bajo ese piso un paso se permite solo si su resultado es mayor que 0.
- `stepQuantity.test.ts`: bajo `'positive'`, − está desactivado en 1 para `unit` y en 0,5 para `kilogram`.
- `stepQuantity.test.ts`: bajo `'positive'`, 1,25 pasa a 2,25 con + y a 0,25 con −.
- `stepQuantity.test.ts`: bajo `'positive'`, un texto vacío o en 0 sube a 1 con + y tiene − desactivado.
- `stepQuantity.test.ts`: bajo `'positive'`, un texto negativo, `invalid` o con decimales de más no da ningún paso.
- `stepQuantity.test.ts`: bajo `'positive'`, ningún resultado de paso es 0 o menos, y ningún paso recorta ni redondea un valor tipeado.
- `quantityRefusal.test.ts`: bajo `'positive'`, 0, -1 y un campo vacío dan el texto de `products:quantityRefusal.aboveZero`.
- `quantityRefusal.test.ts`: bajo `'positive'`, 2,5 en `unit` da el texto de decimales de la Unit de `copy/units.ts`.
- Los tests de `'zero'` y `'none'` en `stepQuantity.test.ts` y `quantityRefusal.test.ts` pasan sin cambios.
- El tipo `Variety` de `web/src/screens/Variedades.tsx` lleva `unit: Unit`. Los lectores que la necesitan la chequean con `isUnit`.
- Ningún código lee una `unit` desconocida o ausente de la lectura de Products como `gram` (búsqueda en el repositorio).
- Los stubs de test de `GET /api/products` llevan `unit`.
- No se agrega ninguna clave al Copy module.
- No cambia ningún archivo bajo `web/src/mobile-standard/offenders` ni `NuevaVenta.tsx`.
- No cambia ninguna pantalla, texto visible ni localizador de e2e.

## Out of scope

- Cualquier pantalla o componente, `QuantityField` incluido.
- El trabajo de saleDraft de las líneas de New sale, que llega con las partes 2 a 4 de GH-1517.
- Sacar `quantityRefusal` o `copy/units.ts` de `front-exclude.json`.
- Textos nuevos.
- Cambios en el servidor o en el contrato: `GET /api/products` ya devuelve `unit`.
- Los pisos `'zero'` y `'none'`.

## Decisions

- Bajo `'positive'`, un texto negativo, `invalid` o con decimales de más no da ningún paso, igual que bajo `'zero'`.
  - Reason: el pedido define solo el vacío y el 0. Un paso desde un negativo quedaría en 0 o menos o tendría que recortarse, y el criterio 1 prohíbe las dos cosas.
- Bajo `'positive'`, un texto ilegible (letras) también recibe el texto "above zero", y los decimales de más siempre ganan con el texto de la Unit.
  - Reason: "se rechaza igual que `'zero'`" incluye el caso `invalid` que `'zero'` ya cubre, y así un campo muestra un solo texto a la vez.
- Cómo modela el tipo un Product sin Unit legible lo decide el Tech Lead, siguiendo el patrón existente; la regla de producto es solo que nunca se supone `gram`.
  - Reason: el pedido fija el resultado (un valor desconocido es "sin Unit", nunca gram) y no la forma del tipo. `api/stock.ts` ya resuelve un caso parecido rechazando la respuesta como `UnreadableAnswer`.

## Risks

Un lector que no chequea `unit` con `isUnit` podría dejar pasar un valor desconocido a las partes que montan el `QuantityField`. Lo acotan la búsqueda de lecturas como `gram` y el chequeo en el lector.
Agregar `'positive'` cambiando la lógica compartida con `'zero'` podría alterar los tests de `'zero'` o de `'none'`. Esos tests deben quedar idénticos.

## Screens

none

## Slices

### positive-floor-and-product-unit

#### Acceptance criteria

- `stepQuantity` bajo `'positive'` permite un paso solo si su resultado es mayor que 0, y desactiva − en 1 (`unit`) y en 0,5 (`kilogram`).
- `stepQuantity` bajo `'positive'` lleva 1,25 a 2,25 y a 0,25, y sube un vacío o un 0 a 1 sin dejarlo bajar.
- `stepQuantity` bajo `'positive'` no da paso desde un negativo, un texto `invalid` o uno con decimales de más, y nunca recorta ni redondea.
- `quantityRefusal` bajo `'positive'` da el texto "above zero" para 0, -1, un vacío y letras, y el texto de la Unit para los decimales de más (2,5 en `unit`).
- Los tests de `'zero'` y `'none'` pasan sin cambios.
- `Variety` lleva `unit: Unit`, chequeada con `isUnit`, y nunca se lee como `gram` por defecto; los stubs de la lectura de Products llevan `unit`.
- No cambian archivos bajo `web/src/mobile-standard/offenders`, `NuevaVenta.tsx`, el Copy module ni el e2e.

#### Risks

- unit-defaulted-to-gram
- zero-and-none-floors-regressed