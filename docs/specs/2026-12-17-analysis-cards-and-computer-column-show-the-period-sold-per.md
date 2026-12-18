---
status: draft
---
## Goal
En Analysis, la fila Sold de las tarjetas de semana y de mes del teléfono y la columna Sold de la computadora muestran lo vendido en cada período, por Unit y nunca sumado entre Units, a través de `SoldQuantity` con `zero="collapsed"`. Sirve al vendedor que quiere juzgar su volumen sin convertir ni sumar kilos, unidades y gramos a mano. Parte 1 de 2 de GH-1657, dentro de GH-1616 (Units).

## Acceptance criteria
- Con Units mezcladas, la tarjeta dice "1,5 kg · 3 u sold" y la celda de la computadora "1,5 kg · 3 u", sin ninguna suma entre Units.
- Un negocio solo en gramos ve exactamente "1.250 g sold" (textContent exacto).
- `analysisEmptyOneUnit` y `analysisGramWithEmptyWeek` dicen "0 g sold". `analysisEmptySeveralUnits` y `analysisEmptyNoUnits` dicen "0 sold". La celda muestra lo mismo sin " sold" y nunca queda en blanco.
- `analysisMixedWithEmptyPeriods` muestra "0 sold" junto a una tarjeta mezclada y "0" en la columna, en una sola lectura.
- En cada variante, el texto de la tarjeta es el de la columna más " sold".
- Cada span de cantidad lleva `nowrap` más la clase de la cifra que reemplaza. El separador " · " lo escribe solo `SoldQuantity` y es texto común.
- `PeriodFigure` y `CardRow` son uniones discriminadas por `kind`. `isAmountFigure` es el único guardia que usan los lectores de `parts`. `gramsParts` ya no existe y `withNoSales` conserva su firma.
- `api/fixtures/unitVariants.ts` tiene `analysisMixedLong` ("1.250,5 kg · 3 u" con una cantidad de nueve dígitos), chequeado por `fixtureUnits.test.ts`.
- `e2e/soldFigureNarrow.spec.ts` pasa con `analysisMixedLong` y `analysisMixedWithEmptyPeriods`, a 320 px y a 246 px, en la tarjeta y en la columna: sin desplazamiento lateral, sin puntos suspensivos y con cortes solo entre cantidades.
- Si esa spec falla en un lugar de Sold, `SoldQuantity` tiene `suffixAt: 'insideLast' | 'after'`, con sus casos en `SoldQuantity.test.tsx` y su línea en `docs/product/sold-quantity.md`, y solo el lugar que falla pasa `'after'`.
- Cada mutación ilegible de Sold muestra el error genérico de Analysis y nunca "You're offline".
- Cada uso en e2e del texto o del índice de span cambiado, en `analysis.spec.ts` y en `giftedFigureNarrow.spec.ts`, queda migrado y listado en el PR, sin reponer ningún elemento.
- Ningún archivo de `web/src/mobile-standard/offenders` cambia.
- `readSold` y la lectura de Home no cambian.
- `docs/product/analysis.md` remite a `sold-quantity.md` para Sold, sin `formatGrams` ni "0 g" fijo.

## Out of scope
- La cabecera del mes, "vendidos" y `quantity_sold` / `quantity_gifted` en los tipos de vista (parte 2 de GH-1657).
- Las filas de Product de Analysis, que siguen en gramos (parte 5).
- Cualquier cambio en Home o en `readSold`.
- Pulido propio para la computadora.

## Decisions
- Los períodos vacíos de Analysis usan `zero="collapsed"` ("0 g" con una Unit, "0" con varias o con ninguna), no el cero por Unit que describía `sold-quantity.md`.
  - Reason: lo decidió la entrevista y lo fija el pedido. Una celda o tarjeta nunca queda vacía, y la lectura se mantiene corta en el teléfono.
- `suffixAt` se agrega solo si la spec angosta falla, y solo el lugar que falla pasa `'after'`.
  - Reason: Phone first. El arreglo sirve al lugar del teléfono que lo necesita, sin cambiar la disposición de un lugar que no falla.
- `analisisCards.ts` y `AnalisisTablas.tsx` no se suman a `SOLD_SCREENS` en esta parte.
  - Reason: todavía usan `formatGrams` en las filas de Product, que pasan a Units en la parte 5.

## Risks
- La lectura larga mezclada puede no entrar a 246 px con el sufijo dentro de la última cantidad. Eso obliga a agregar `suffixAt` en esta misma tarea.
- Un `cifra-n` anidado entre el span y el `td` puede hacer fallar `figures.test.ts`. Se saca del span, nunca del `td`.
- Hasta la parte 5, una tarjeta en Units mezcladas convive con filas de Product en gramos.

## Screens
Las pantallas salen de la etapa de diseño.

## Slices
### analysis-sold-per-unit
#### Acceptance criteria
- Las tarjetas de semana y de mes y la columna Sold de la computadora muestran lo vendido por Unit con `SoldQuantity` y `zero="collapsed"`, según la tabla de lecturas, y la tarjeta es igual a la columna más " sold" en cada variante.
- `soldFigureNarrow.spec.ts` pasa a 320 px y a 246 px sin desplazamiento lateral, sin puntos suspensivos y con cortes solo entre cantidades. `suffixAt` se agrega solo si hace falta.
- Cada mutación ilegible muestra el error genérico, nunca "You're offline".
- Los usos en e2e quedan migrados (D-69509906) y ningún archivo de offenders cambia.
#### Risks
- narrow-width-suffix-placement
- nested-cifra-n-figures-test
