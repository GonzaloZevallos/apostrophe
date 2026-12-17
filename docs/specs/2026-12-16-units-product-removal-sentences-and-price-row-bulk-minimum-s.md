---
status: draft
---
## Goal
Quien vende y archiva un Product, o lee sus filas de precio, ve cada cantidad en la Unit propia de ese Product ("2 kg", "5 u", "1.250 g"). Cuando la Unit o la cifra no se pueden leer, no ve ninguna cifra, nunca una en gramos supuesta. Rige en la página de un Product, en la página de un Archived product y en Price history. Es una parte solo de front de GH-390 (Units) y cierra dos lugares que todavía decían gramos, bajo el criterio Assume nothing.

## Acceptance criteria
- La oración de la confirmación de archivar dice "You have 2 kg left. If you archive it, …" para un Product en kilogramos con Stock mayor que cero, y "It has a shortfall of 1,5 kg. If you archive it, …" con Stock menor que cero. Toma la Unit de la fila de Stock del Product.
- Sin fila de Stock, con una cantidad que no es número o con Stock en cero, la confirmación de archivar muestra solo "If you archive it, …", como hoy.
- Si la cifra o la Unit no se pueden leer, la confirmación dice "It still has stock. If you archive it, …" con Stock mayor que cero y "It has a shortfall. If you archive it, …" con Stock menor que cero, sin ningún número ni "g".
- Con la Unit del Product entre las siete y un mínimo legible, la línea de Bulk de una fila de precio dice "From {cantidad} · {Bulk price}". La cifra se escribe como las cifras de stock de la pantalla ("1.250 g", con punto de miles) y la abreviatura es la del Catalog.
- Con la Unit desconocida o un mínimo ilegible, la línea de Bulk dice "Bulk price: " seguido del precio, sin el mínimo y sin "g".
- Una fila de precio sin Bulk price o sin Bulk minimum no muestra línea de Bulk. La línea sigue oculta mientras Bulk price está desactivado.
- Un Product en `gram` se lee como hoy en los dos lugares, salvo el espacio no separable (U+00A0) antes de "g".
- Las filas de precio toman la Unit del Product (`variety.unit`) en la página activa y en la archivada. Price history la toma de su propia lectura de `/api/products/{id}` y nunca pide `/stock`.
- Ninguna cantidad de `VarietyRemoval.tsx`, `PriceRows.tsx` ni `productQuantityLines.ts` pasa por `formatGrams`, por una abreviatura literal ni por un `gram` por defecto. `quantityImports.test.ts` queda en verde con `VarietyRemoval` y `PriceRows` fuera de `ALLOWED_UNTIL`.
- Las claves `stillHasStock`, `hasShortfall` y `bulkPriceLabel` existen en el Copy module, con su gemelo en-XA, y están registradas en el registro de argumentos de muestra. `teQuedan0Si` y `tieneUnFaltanteDe` reciben `quantity`.
- Los unit tests de `productQuantityLines.ts` cubren cada rama, incluido un mínimo null con una Unit conocida, que no da línea. Los tests de Testing Library cubren la página con Products en kilogramos, en unidades, en gramos y con Unit desconocida, más un caso de fila de precio en la página archivada y otro en Price history.
- El proyecto `mobile` del e2e queda en verde sin ningún infractor listado. El CI (checks, web, vitest, docs y e2e) queda en verde.
- `docs/product/quantity.md` ("Qué es hoy") y la entrada **Unit** de `CONTEXT.md` dicen que el texto de quitar y el Bulk minimum de las filas de precio ya se escriben en la Unit del Product.

## Out of scope
- Las cifras de stock de otros lugares, el aviso de Stock bajo y Home (#1376, #1377).
- Otros lugares que todavía escriben gramos, como Analysis y el formulario de Stock entry.
- El sufijo de precio por unidad.
- Elegir o cambiar la Unit de un Product.
- Cualquier cambio en el texto del Catalog.
- El Bulk minimum en la tarjeta Today's prices o en la fila de la vista Catalog.

## Decisions
- La cifra se escribe con el formato de pantalla ("1.250 g", con punto de miles) y no con el texto del Catalog ("1250 g"). Del Catalog solo se toma la abreviatura.
  - Reason: el PM lo decidió en la entrevista. Las cantidades de una pantalla tienen que leerse igual que las cifras de stock de esa misma página.
- Cuando la Unit o la cifra no se pueden leer, los textos de respaldo son "It still has stock.", "It has a shortfall." y "Bulk price: $X", sin ningún número.
  - Reason: es la decisión de diseño B del dueño en GH-1582. Una cifra supuesta en gramos sería falsa para un Product que no está en gramos.
- La confirmación de quitar toma la Unit de la fila de Stock, y las filas de precio la toman del Product.
  - Reason: cada lugar usa la misma fuente que ya lee su cifra. Price history no gana una lectura de Stock.

## Risks
Los tests o localizadores de e2e que buscaban "12 g left" o "From … g" con un espacio común se rompen con el U+00A0. Se migran en esta misma tarea, sin volver a poner ningún texto viejo (D-69509906).
Esta parte tiene que entrar antes de #1347 o junto con ella.

## Screens
Las pantallas salen de la etapa de diseño.

## Slices
### product-removal-and-price-row-units
#### Acceptance criteria
- La confirmación de archivar y la línea de Bulk de las filas de precio escriben la cantidad en la Unit del Product con `quantityText`. Cuando la Unit o la cifra no se pueden leer, usan los respaldos "It still has stock.", "It has a shortfall." y "Bulk price: $X".
- Sin Bulk price o sin Bulk minimum no hay línea de Bulk. Con Bulk price desactivado tampoco. Sin Stock o con Stock en cero, la confirmación queda solo con "If you archive it, …".
- Un Product en `gram` se lee como hoy, salvo el U+00A0.
- Esto rige en la página de un Product, en la página de un Archived product y en Price history, y Price history no lee `/stock`.
- Los unit tests y los tests de Testing Library que pide el pedido pasan. El proyecto `mobile` del e2e y el CI quedan en verde. Los docs `quantity.md` y `CONTEXT.md` están actualizados.
#### Risks
- e2e-locator-migration
- lands-before-1347