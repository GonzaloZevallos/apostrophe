## Jobs

**Cuando** abro Home para ver cómo va hoy, esta semana o este mes, **quiero** ver cuánto vendí en la Unit en que se vende cada Product (1,5 kg · 3 u), **para** juzgar mi volumen de un vistazo sin convertir Units ni leer una cifra que las mezcla. (Parte 3 de GH-1616, Units #390/#1377: afina el job del Panel, results.md, y aplica Assume nothing y la regla del glosario de Unit: las cantidades de Units distintas nunca se suman. Antes, Home leía `quantity_sold` y siempre lo escribía en gramos con `formatGrams`, así que un Business con Products en kg, u o l veía una cifra en gramos equivocada, y las cantidades reales solo se veían en Products/Stock y en Sales.)

**Cuando** miro Home o Analysis para un día, una semana o un mes en que vendí Products que se miden en Units distintas, **quiero** que cada cantidad que vendí venga en su propia Unit y nunca sumada entre Units, **para** leer cuánto moví de verdad sin un total inventado. (Parte 1 de GH-1590: el job de la API que da `quantity_sold_by_unit` y `product_units`; se define en results.md, "La Unit en las cifras de cantidad". Las partes de Analysis de GH-1616 lo sirven en pantalla con la misma regla de abajo.)

**Cuando** reviso una semana o un mes en Analysis, en el teléfono o en la computadora, **quiero** ver cuánto vendí en cada Unit en la que vendo, **para** juzgar mi volumen con la verdad, sin convertir ni sumar a mano kilos, unidades y gramos. (Parte 1 de GH-1657, dentro de GH-1616: depende del job de resultados del brief, "When I look at a day, a week or a month". Antes, la fila Sold de las tarjetas de semana y de mes y la columna Sold de la computadora estaban siempre en gramos, así que un vendedor con Products que no se miden en gramos leía una cifra engañosa o inútil y rearmaba el volumen desde la lista de Sales o de memoria.)

**Cuando** abro Analysis en el teléfono para juzgar un mes, **quiero** que su cabecera me diga cuánto vendí en cada Unit que usan mis Products, con las mismas palabras que las tarjetas, **para** leer el volumen del mes de un vistazo y nunca ver gramos y unidades sumados. (Parte 2 de GH-1657, dentro de GH-1616: afina el job anterior para la cabecera del mes; no es un job nuevo. Antes, la cabecera mostraba un total único en gramos ("N sold"), equivocado para un Product que se mide en otra Unit y distinto de las tarjetas, que ya mostraban la cantidad por Unit; el vendedor rearmaba el volumen del mes leyendo las tarjetas o las filas de Product.)

# Cantidad vendida

Cuánto vendió un Business en un período, escrito por Unit: cada cantidad en su propia Unit y con su abreviatura, nunca sumada con la de otra Unit. Lo vendido son las Sale lines del período que no son Gifts; lo regalado sigue siendo el Gift cost en plata (results.md) y nunca entra acá.

Las cifras salen del servidor: el `quantity_sold_by_unit` de cada período y `product_units` de la lectura del Panel y de Analysis (results.md, "La Unit en las cifras de cantidad"), que la capa de API lee como el valor `Sold` de cada período (`readSold`, `readProductUnits`, que rechaza Units desconocidas o repetidas). La pantalla nunca suma, ordena, filtra ni supone una Unit.

## Comportamiento

### La regla compartida del texto (`soldText` / `SoldQuantity`)

`soldText` (`web/src/results/soldQuantity.ts`) y su componente `SoldQuantity` (`web/src/results/SoldQuantity.tsx`) son el único lugar que arma el texto de la cantidad vendida, en Home y en Analysis.

- **Con ventas**: una cantidad por cada entrada de `quantity_sold_by_unit`, escrita con `formatQuantity` en su propia Unit y con su abreviatura, separadas por " · ", en el orden en que las manda el servidor ("1,5 kg · 3 u"; en gramos, "3,5 g"). Nunca se suman dos Units ni se ordenan. `soldText` cambia el espacio duro de `formatQuantity` por un espacio común, así que el texto en gramos es idéntico byte a byte al de `formatGrams`.
- **Período sin ventas, modo `'perUnit'`** (el de Home, por defecto): un cero por cada Unit de `product_units`, tal como lo manda el servidor y en su orden ("0 kg · 0 u"; en gramos, "0 g"); sin ninguna Unit, no hay parte de cantidad (`soldText` devuelve una lista vacía).
- **Período sin ventas, modo `'collapsed'`** (el de Analysis, en las tarjetas, en la columna y en la cabecera del mes): una sola cantidad, el cero de la Unit cuando `product_units` tiene exactamente una ("0 g") y un "0" suelto cuando no tiene ninguna o tiene varias. Nunca un lugar vacío.
- La opción `zero` (`SoldZero`, cerrada: `'perUnit'` | `'collapsed'`) decide solo cómo se escribe un período sin ventas; una lista con ventas se lee igual en los dos modos. Es el único lugar que decide el cero: ninguna pantalla lee `product_units` ni cuenta Units.
- **Cómo se dibuja**: `SoldQuantity` pone cada cantidad en su propio `<span>` con la clase `nowrap`, más la clase que le pasa la pantalla cuando le pasa una (`amountClassName`). Puede recibir un `lead`, lo que la pantalla escribe antes de las cantidades, en su propio `<span class="nowrap">`. Puede recibir un `tail`, lo que la pantalla escribe después de las cantidades, como hermano directo de los `<span>` de las cantidades. El separador " · " es texto común, lo escribe solo `SoldQuantity` (ningún módulo de pantalla ni clave de copy lo guarda) y va entre dos cantidades, entre el `lead` y la primera cantidad solo cuando hay al menos una cantidad, y antes del `tail` solo cuando lo precede un `lead` o al menos una cantidad (un `tail` solo no lleva separador). Un sufijo opcional (`suffix`) va siempre dentro de la última cantidad, así que nunca queda solo en una línea.
- **Ubicación del sufijo**: `SoldQuantity` no tiene opción para ubicar el sufijo en otro lugar. En la parte 1 de GH-1657, la spec angosta de Analysis (`soldFigureNarrow.spec.ts`) pasó en los dos lugares de Sold con el sufijo dentro de la última cantidad, así que la opción condicional `suffixAt` no se agregó; en la parte 2 la cabecera del mes también pasó así. Si un lugar futuro no entra, agregarla es una decisión de esa tarea.
- **Ilegible**: una lista `Sold`, un `product_units`, una Unit o una cantidad de fila que no se pueden leer hacen fallar toda la lectura con un Error común que no lleva datos; nunca una cifra a medias. Solo en Analysis (`toAnalysisView`), una entrada de un `Sold` cuya Unit no está en `product_units` también hace fallar toda la lectura, con el mismo tipo de Error (`readSold` no la rechaza, y Home sigue leyéndola igual).

### Home: el subtítulo de ventas (Today, Week y Month)

- El subtítulo de ventas del Panel (`web/src/screens/inicio/PeriodFigures.tsx`, el único `<span class="pie">` debajo de la cifra `cifra-xl`) se dibuja con `<SoldQuantity lead=… sold={period.sold} amountClassName="cifra-n" />`, a partir del `Sold` del período y sin sufijo. Ya no usa `formatGrams` ni lee `quantity_sold`.
- El `lead` es la cantidad de ventas sola (`salesCount`) cuando el período no tiene Average sale, y "{cantidad} · average {promedio}" (`INICIO_TEXT.n0Promedio12`, llamada sin cantidades) cuando lo tiene.
- **Un Business en gramos** ve exactamente el mismo texto que antes, byte a byte: "12 · average $ 11.000 · 3,5 g" y, en un período sin ventas, "0 · 0 g".
- **Un Business con varias Units** lee "12 · average $ 11.000 · 1,5 kg · 3 u".
- **Período sin ventas**: "0 · 0 kg · 0 u", un cero por Unit de `product_units` (modo `'perUnit'`).
- **Sin ninguna Unit** (un Business sin Products): solo la cantidad de ventas, "0", sin " · " al final.
- **En el teléfono**: cada cantidad lleva `nowrap cifra-n` (las Tabular figures de la cifra, con el tamaño y el color del subtítulo `.pie`), el `lead` también es `nowrap` y el separador es texto común. Un subtítulo largo corta solo en un separador, nunca dentro de una cantidad ni separa una cifra de su Unit; nada se recorta ni se oculta, y nunca se deja afuera una Unit para que entre. El texto de un Business en gramos sigue en una línea. Ningún dibujo aprobado muestra un Business con varias Units, el cero de varias Units ni el "0" solo: esos estados esperan la aprobación a ojo del dueño. Si la Design capture muestra que el subtítulo dibujado en gramos difiere, es un hallazgo para el dueño.
- **Ilegible**: Home muestra su error genérico (`ErrorGenerico`, `common:genericError`) en lugar de todo el Panel, nunca una cifra a medias ni el Offline notice; solo un NetworkError muestra "You're offline". Ninguna pantalla atrapa ese Error para mostrar una cifra parcial. Se sale de ahí dejando Home y volviendo.

### Analysis: las tarjetas de semana y de mes y la columna Sold (parte 1 de GH-1657)

![Analysis en el teléfono](../assets/screens/Analisis.webp)

- **Dónde**: la fila Sold de cada tarjeta de semana y de mes del teléfono, y la celda de la columna Sold de las tablas de semanas y de meses de la computadora. Las dos se escriben solo con `SoldQuantity` y `zero="collapsed"`. Se llega igual que antes: con el segmento Home | Analysis en el teléfono (1 toque) o desde la barra lateral en la computadora (1 clic), y leer la cifra no pide ningún toque más.
- **Qué lee el vendedor**:

  | Situación | Tarjetas | Columna de la computadora |
  |---|---|---|
  | Units mezcladas | 1,5 kg · 3 u sold | 1,5 kg · 3 u |
  | Solo gramos | 1.250 g sold | 1.250 g |
  | Vacío, una Unit en `product_units` | 0 g sold | 0 g |
  | Vacío, varias Units o ninguna | 0 sold | 0 |

  En cada lectura, el texto de la tarjeta es el de la columna más " sold". Cada tarjeta y cada fila salen de su propio período, así que una misma lectura puede tener una tarjeta "0 sold" al lado de una mezclada, y "0" en la columna. La celda nunca queda en blanco.
- **Un Business en gramos** ve exactamente el mismo texto que antes ("1.250 g sold").
- **Cómo se dibuja**:
  - en la tarjeta (`web/src/screens/AnalisisTarjeta.tsx`), `<SoldQuantity sold={row.sold} zero="collapsed" suffix={COMMON_TEXT.soldSuffix} amountClassName="analisis__tarjeta-cifra cifra-n" />`, directo dentro de `.analisis__tarjeta-fila`, sin envoltorio; las demás filas de la tarjeta conservan su marcado;
  - en la celda (`web/src/screens/AnalisisTablas.tsx`), `<SoldQuantity sold={figure.sold} zero="collapsed" amountClassName="cifra-n" />` dentro del `td.analisis__num.cifra-n` de siempre, sin sufijo; `cifra-n` queda en el span y en el `td`, así que las Tabular figures no dependen de la herencia.
  - Cada span de cantidad lleva `nowrap` más la clase de la cifra que reemplaza; el separador es texto común. No hay ícono, chip, color, token ni control nuevo.
- **Modelo de presentación**: en `web/src/screens/analisisCards.ts`, `PeriodFigure` y `CardRow` son uniones discriminadas por `kind` (`{kind: 'sold'; sold: Sold}` o la forma de monto, con `before`, `after` y `parts`). El guardia `isAmountFigure` es la única forma en que `CostSubRow`, `AmountRow` y `CostLines` leen `parts`. `gramsParts` ya no existe, `periodFigures(period, money)` y `withNoSales` conservan su firma, y la cifra Sold lleva el `period.sold` que ya arma `toAnalysisView`. En `AnalisisTablas.tsx`, `FigureCell` distingue por `kind`.
- **En el teléfono**: "1.250,5 kg · 3 u sold" con una cantidad de nueve dígitos (fixture `analysisMixedLong`) entra a 320 px y a 246 px, sin desplazamiento lateral ni puntos suspensivos, y la lista corta solo entre cantidades, con el sufijo dentro de la última. Phone first: la computadora no recibe pulido propio.
- **Ilegible**: toda la lectura de Analysis falla con su error genérico ("Something went wrong. Try again."), nunca con el Offline notice ni con una cifra a medias. No hay control de reintento: se sale dejando Analysis y volviendo. Solo un NetworkError muestra "You're offline".
- **Ante el dueño**: ningún dibujo aprobado muestra la cifra Sold de las tarjetas ni de la columna (`Analisis.dc.html` y `AnalisisCompu.dc.html` solo muestran la pestaña "Semana"). Las lecturas mezcladas, el "0 sold" y el "0" siguen el mismo estilo con otro texto, la Design capture las informa como "not compared" y esperan la aprobación a ojo del dueño.

### Analysis: la cabecera del mes (parte 2 de GH-1657)

- **Dónde**: la línea `.pie` de la cabecera del mes elegido, igual en el teléfono y en la computadora. Se llega como a las tarjetas, y leerla no pide ningún toque más.
- **Qué lee el vendedor**: exactamente el mismo texto de Sold que la tarjeta de ese mes, en el orden en que el servidor manda las Units, seguido del Gift cost en plata con la redacción "given away" de siempre:

  | Situación | Cabecera del mes |
  |---|---|
  | Units mezcladas | 1,5 kg · 3 u sold · $ 1.200 given away |
  | Solo gramos | 1.250 g sold · $ 1.200 given away |
  | Vacío, una Unit en `product_units` | 0 g sold · $ 0 given away |
  | Vacío, varias Units o ninguna | 0 sold · $ 0 given away |

  Lo que sigue después de "given away" (el Average margin) no cambia, y la marca de pendiente del Gift cost sigue en su propia línea, justo debajo de toda la línea de la cabecera, asociada con `aria-describedby` (Decisión 1 del humano en GH-1438, analysis.md). Un Business en gramos lee los mismos bytes que antes.
- **Cómo se dibuja**: en `web/src/screens/Analisis.tsx`, `<SoldQuantity sold={m.sold} zero="collapsed" suffix={COMMON_TEXT.soldSuffix} amountClassName="analisis__monto-cifra cifra-n" tail={el span de "given away" de siempre} />`. `SoldQuantity` devuelve un fragmento, así que el span de "given away" sigue siendo hijo directo de `.pie`. El " · " antes de "given away" lo escribe `SoldQuantity` por su regla del `tail`, nunca la pantalla. `Analisis.tsx` ya no importa `formatGrams`.
- **Ceros**: los decide solo `SoldQuantity` con `zero="collapsed"`, igual que en las tarjetas; la pantalla no lee `product_units` ni cuenta Units.
- **En el teléfono**: cada cantidad lleva `nowrap analisis__monto-cifra cifra-n` y el sufijo "sold" va dentro de la última, así que la línea corta solo entre cantidades; "3 u · 123.456.789 g · 1.250,5 kg sold" y "0 sold" entran a 320 px y a 246 px sin desplazamiento lateral.
- **Ilegible**: la misma regla que las tarjetas: toda la lectura falla con el error genérico, nunca con una cifra a medias ni con el Offline notice salvo ante un NetworkError. Sin `quantity_sold` en la vista, no queda ningún total en gramos al que volver.
- **Lo que se retira**: la clave `vendidos` de `ANALYSIS_TEXT` (en `copy/analysis.ts` y en `en.baseline.json`; ningún otro archivo de idioma la tenía), sin agregar ninguna clave; y `quantity_sold` y `quantity_gifted` de los tipos de vista del mes, de la semana y de la fila de mes de `web/src/api/analysis.ts`, con sus líneas de copia. Los tipos de cable y `VarietyRowView` los conservan; la API no cambia. Ningún lector de una clave o un campo retirados queda en `web/src` ni en `web/e2e`.
- **Lo que sigue igual**: las filas y tarjetas de Product siguen en gramos con `formatGrams` (parte 5 de GH-1657). Mientras tanto, una cabecera puede decir "1,5 kg · 3 u sold" al lado de filas de Product en gramos.
- **Ante el dueño**: ningún dibujo aprobado de Analysis (`Analisis.dc.html`, `AnalisisOscuro.dc.html`, `AnalisisCompu.dc.html`, `AnalisisCompuOscuro.dc.html`) tiene una línea de Sold o de "given away" en la cabecera; la Design capture la informa como "not compared". La línea espera la aprobación a ojo del dueño, que decide si quiere otra cosa.

### La prueba de bloqueo `soldScreens`

- `web/src/architecture/soldScreens.ts` (`findSoldScreenBreaks`) guarda la regla con la API del compilador de TypeScript, recorriendo solo el árbol de sintaxis. La revisa sobre cada archivo de la única lista, `SOLD_SCREENS` de `soldScreens.real.test.ts`, y falla ante:
  - un import que nombre `formatGrams`;
  - el identificador `quantity_sold_by_unit` o `product_units`, como nombre o como propiedad;
  - una palabra, separada por espacios, igual a la abreviatura de una Unit tomada en ejecución de `UNIT_TEXT[*].abbr()`, dentro de un string literal, el texto de un template o texto JSX.
- La lista tiene `screens/inicio/PeriodFigures.tsx`, desde la parte 1 de GH-1657 `screens/AnalisisTarjeta.tsx` y, desde la parte 2, `screens/Analisis.tsx` (agregado primero como prueba que falla). `analisisCards.ts` y `AnalisisTablas.tsx` entran recién cuando ya no tengan `formatGrams` en las líneas de filas de Product (parte 5); hasta entonces, la celda la cuidan `figures.test.ts`, las pruebas de `Analisis.test.tsx` y la spec angosta, y ahí `formatGrams` queda solo en líneas que leen una `VarietyRowView`. La regla (`soldScreens.ts`) no se edita.
- No lee comentarios, paths de import ni tipos literales, y no guarda ninguna abreviatura propia.
- Un archivo de la lista que falta hace fallar la prueba con su nombre.
- Una pantalla de la lista escribe la cantidad vendida solo mediante `soldText` / `SoldQuantity`.
- `soldScreens.test.ts` prueba la regla sobre fuentes inventadas, incluidos los casos que no deben fallar.

### Lo que no cambia

- Las cifras de plata del Panel, You gave away incluido, las líneas de stock de Today y el resto de Home.
- `readSold` y la lectura de Home.
- `web/src/api/pendingReaders.ts` y `soldReaders.ts` no importan `./analysis` ni `./panel`, y ningún módulo de pantalla los importa.
- Los tipos de vista de los períodos de `web/src/api/panel.ts` ya no tienen `quantity_sold`, `quantity_sold_by_unit` (que en la vista es `sold`) ni el `quantity_gifted` de Today, y `periodView` los saca también en ejecución. Desde la parte 2 de GH-1657 lo mismo vale para los tipos de vista del mes, la semana y la fila de mes de `web/src/api/analysis.ts`. La respuesta del servidor y sus tipos de cable no cambian.
- `soldQuantity.ts` y `SoldQuantity.tsx` ya no están en `web/scripts/docs/front-exclude.json`, porque ahora una pantalla los usa (D-62e6dc23).
- No se agrega ningún infractor al Mobile check: ningún archivo de `web/src/mobile-standard/offenders` cambia, y un quiebre nuevo se arregla en el mismo cambio.
- El e2e `web/e2e/panel.spec.ts` arma el subtítulo esperado desde `quantity_sold_by_unit`. Los usos en `analysis.spec.ts` y `giftedFigureNarrow.spec.ts` del texto o del índice de span de Sold se migran en la parte que los cambia. En la parte 2 de GH-1657, la línea de la cabecera de `analysis.spec.ts` (cerca de :525) y `headerSite` de `giftedFigureNarrow.spec.ts` pasan a `page.locator('.pie').filter({ hasText: ANALYSIS_TEXT.regalados.trim() })`, con una cuenta de 1 después de cada carga; el uso cerca de :257 se revisó y no cambia. Los usos de New sale no se tocan. No se repone ningún elemento (D-69509906).

## Métricas

1. **Nada cambia en gramos**: el textContent del subtítulo de Home de un Business en gramos es exactamente "12 · average $ 11.000 · 3,5 g" y "0 · 0 g", sin ningún espacio duro (`Inicio.test.tsx` e `InicioPanel.test.tsx`). En Analysis, la tarjeta en gramos dice exactamente "1.250 g sold", y la cabecera del mes en gramos empieza con el mismo texto (`Analisis.test.tsx`).
2. **Cada Unit en la suya**: con `panelMixed`, el subtítulo de Home dice "1,5 kg · 3 u". Con la variante mezclada de Analysis, la tarjeta y la cabecera del mes dicen la misma lista por Unit más " sold" y la celda la misma lista sin sufijo. Nunca hay una suma entre Units.
3. **Ceros honestos**:
   - En Home, un cero por Unit (sin Units, solo "0").
   - En Analysis, `analysisEmptyOneUnit` y `analysisGramWithEmptyWeek` dicen "0 g sold", y `analysisEmptySeveralUnits` y `analysisEmptyNoUnits` dicen "0 sold", en la tarjeta y en la cabecera del mes.
   - `analysisMixedWithEmptyPeriods` muestra "0 sold" junto a una tarjeta mezclada y "0" en la columna, en una sola lectura.
   - Ninguna celda queda en blanco.
4. **Tarjeta, columna y cabecera dicen lo mismo**: en cada variante chequeada, el texto de la tarjeta es el de la columna más " sold", y el texto de Sold de la cabecera del mes es el de la tarjeta de ese mes (`Analisis.test.tsx`, contra un solo literal), seguido de " · " y del "given away" en plata.
5. **Nunca una cifra a medias**: cada caso ilegible, derivado de una variante chequeada con una sola mutación nombrada, muestra el error genérico y nunca "You're offline".
6. **Una línea por cifra en el teléfono**:
   - Cada cantidad lleva `nowrap` más la clase de su cifra.
   - `soldFigureNarrow.spec.ts` pasa con `analysisMixedLong` y `analysisMixedWithEmptyPeriods`, a 320 px y a 246 px, en la tarjeta, en la columna y en la cabecera del mes ("3 u · 123.456.789 g · 1.250,5 kg sold" y "0 sold"): sin desplazamiento lateral, sin puntos suspensivos y con cortes solo entre cantidades.
   - El proyecto e2e `mobile` pasa y `compare.sh` no muestra ningún infractor nuevo.
7. **La regla se sostiene**: `soldScreens.real.test.ts` pasa sobre cada archivo de su lista, `screens/Analisis.tsx` incluido, y `soldScreens.test.ts` falla en cada infracción inventada.
8. **Nada retirado queda leído** (parte 2 de GH-1657): una búsqueda en `web/src` y `web/e2e` no encuentra `vendidos` ni ningún lector de `quantity_sold` / `quantity_gifted` en un tipo de vista de Analysis; quedan solo los tipos de cable, `VarietyRowView`, los fixtures de cable y Home (`panel.ts`). Cada uso de e2e migrado o revisado se lista en el PR.
