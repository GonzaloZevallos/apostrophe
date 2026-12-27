## Jobs

**Cuando** miro Home o Analysis para ver cómo me fue en un día, una semana o un mes, **quiero** que la línea de resumen muestre solo cifras que signifiquen algo para todo lo que vendo, **para** leerla de un vistazo. (GH-1817: afina el job de resultados del brief, "When I look at a day, a week or a month". Antes, el subtítulo de Home y la línea de la cabecera del mes de Analysis sumaban por Unit las cantidades de Products distintos, por ejemplo "7 u · 20 g", una cifra que no responde ninguna pregunta. Reemplaza lo que #1581 había puesto en esas dos líneas.) Criterios de éxito propios:

1. Ninguna línea de período de Home ni la línea de la cabecera del mes de Analysis muestra una cantidad vendida, venda el Business en una Unit o en varias.
2. La cantidad de ventas, el Average sale, lo regalado en plata y el Average margin se leen como antes.
3. En "By product", cada Product sigue mostrando su propia cantidad vendida y regalada, en su propia Unit.

**Cuando** abro Home para ver cómo va hoy, esta semana o este mes, **quiero** ver cuánto vendí en la Unit en que se vende cada Product (1,5 kg · 3 u), **para** juzgar mi volumen de un vistazo sin convertir Units ni leer una cifra que las mezcla. (Parte 3 de GH-1616. Desde GH-1817 Home ya no lo sirve: la cantidad se lee por Product, en Analysis, donde significa algo.)

**Cuando** miro Home o Analysis para un día, una semana o un mes en que vendí Products que se miden en Units distintas, **quiero** que cada cantidad que vendí venga en su propia Unit y nunca sumada entre Units, **para** leer cuánto moví de verdad sin un total inventado. (Parte 1 de GH-1590: el job de la API que da `quantity_sold_by_unit` y `product_units`; se define en results.md, "La Unit en las cifras de cantidad". En pantalla lo sirven las filas de Analysis.)

**Cuando** reviso una semana o un mes en Analysis, en el teléfono o en la computadora, **quiero** ver cuánto vendí en cada Unit en la que vendo, **para** juzgar mi volumen con la verdad, sin convertir ni sumar a mano kilos, unidades y gramos. (Parte 1 de GH-1657, dentro de GH-1616. Lo sirven la fila Sold de las tarjetas de semana y de mes y la columna Sold de la computadora.)

**Cuando** abro Analysis en el teléfono para juzgar un mes, **quiero** que su cabecera me diga cuánto vendí en cada Unit que usan mis Products, con las mismas palabras que las tarjetas, **para** leer el volumen del mes de un vistazo y nunca ver gramos y unidades sumados. (Parte 2 de GH-1657, dentro de GH-1616. Desde GH-1817 la cabecera ya no lo sirve; el volumen del mes está en su tarjeta o fila y, por Product, en "By product".)

**Cuando** miro hacia atrás una semana o un mes en Analysis para ver cómo le fue a cada Product, **quiero** que lo vendido y lo regalado de cada uno se muestren en su propia Unit (1,25 kg, 5 u, 300 g), **para** leerlos como los vendo y los tengo en stock, que coincidan con todas las demás pantallas y no tener que convertir gramos de cabeza. (Parte 5 de GH-1616, Units #390/GH-1590: afina el job de Analysis por Product, analysis.md.)

**Cuando** me preparo para retirar las cantidades vendidas y regaladas sumadas de `/panel` y `/analysis`, **quiero** que todo lector fuera de los schemas y los tipos del front (el script de captura de diseño, el guard de la muestra, los e2e y los tests de Python) lea solo las listas por Unit, **para** que la parte que las retira entre con el CI en verde y la muestra de diseño nunca muestre una cifra que suma Units distintas ni cuenta como vendidos los gramos regalados. (Parte 1 de GH-1670, Units #390, GH-1581: job preparatorio del mantenedor; GH-1673 las retiró después.)

# Cantidad vendida

Cuánto vendió un Business en un período, escrito por Unit: cada cantidad en su propia Unit y con su abreviatura, nunca sumada con la de otra Unit. Lo vendido son las Sale lines del período que no son Gifts. Lo regalado de un período sigue siendo el Gift cost en plata (results.md) y nunca entra acá; la única cantidad regalada de esta definición es la de cada fila de Product de Analysis, que se escribe en la Unit de ese Product (ver "Analysis: las filas y tarjetas de Product").

**Dónde se muestra y dónde no** (GH-1817, una sola regla para todo Business, también el que vende en una sola Unit, en el teléfono y en la computadora):

| Lugar | ¿Muestra una cantidad vendida? |
|---|---|
| Home, subtítulo de ventas de Today, Week y Month | No |
| Analysis, la línea bajo "You sold in the month" | No |
| Sales, encabezado del período (sales-summary.md) | No, nunca la mostró |
| Analysis, tarjetas y columna Sold de semanas y de meses | Sí, por Unit |
| Analysis, "By product" | Sí, la de cada Product en su propia Unit |

Las cifras de período salen del servidor: el `quantity_sold_by_unit` de cada período y `product_units` de la lectura del Panel y de Analysis (results.md, "La Unit en las cifras de cantidad"), que la capa de API lee como el valor `Sold` de cada período (`readSold`, `readProductUnits`, que rechaza Units desconocidas o repetidas). La API las sigue mandando también para los períodos que ya no las muestran. Las de cada Product salen de su fila: `quantity_sold`, `quantity_gifted` y `unit`, leídas con `readRowQuantity` y `readRowUnit`. La pantalla nunca suma, ordena, filtra ni supone una Unit.

## Comportamiento

### Home: el subtítulo de ventas (Today, Week y Month)

- El subtítulo de ventas del Panel (`web/src/screens/inicio/PeriodFigures.tsx`, el único `<span class="pie">` debajo de la cifra `cifra-xl`) dice solo la cantidad de ventas y el Average sale, sin ninguna cantidad vendida y sin separador al final.

  | Período | Subtítulo |
  |---|---|
  | Con ventas | 3 sales · average $ 100 |
  | Sin ventas | 0 sales |

- La cantidad de ventas la escribe `salesCount`, y el promedio se agrega con `INICIO_TEXT.n0Promedio12` solo cuando el período tiene Average sale.
- Se lee igual en un Business con una Unit, con varias o sin ningún Product.
- **Ilegible**: la lectura no cambia. Una respuesta con un `quantity_sold_by_unit` o un `product_units` que no se pueden leer sigue haciendo fallar toda la lectura, aunque Home no muestre la cantidad: Home muestra su error genérico (`ErrorGenerico`, `common:genericError`) en lugar de todo el Panel, nunca una cifra a medias ni el Offline notice; solo un NetworkError muestra "You're offline". Se sale de ahí dejando Home y volviendo.

### Analysis: la cabecera del mes

- La línea `.pie` bajo "You sold in the month", igual en el teléfono y en la computadora, no muestra ninguna cantidad vendida ni la palabra "sold", tampoco el cero de un mes sin ventas.
- Empieza con el Gift cost en plata, sin separador adelante, y sigue con el Average margin:

  | Situación | Línea |
  |---|---|
  | Con Gifts y Average margin | $ 1.200 given away · average margin 40% |
  | Mes sin ventas ni Gifts | $ 0 given away |
  | Gift cost todo pendiente | given away, sin monto, con su marca en la línea de abajo |

- Lo regalado y el Average margin conservan sus reglas de cero, de Pending cost y de cuándo se muestran (analysis.md). La marca de pendiente del Gift cost sigue en su propia línea, justo debajo de toda la línea de la cabecera, asociada con `aria-describedby` (Decisión 1 del humano en GH-1438). Las marcas "without cost" conservan sus cantidades por Unit.
- **Ilegible**: la misma regla que las tarjetas: toda la lectura falla con el error genérico, también cuando lo ilegible es la cantidad vendida del mes, que ninguna línea muestra.

### La regla compartida del texto (`soldText` / `SoldQuantity`)

`soldText` (`web/src/results/soldQuantity.ts`) y su componente `SoldQuantity` (`web/src/results/SoldQuantity.tsx`) son el único lugar que arma el texto de la cantidad vendida de un período. Desde GH-1817 lo usan solo las tarjetas y la columna Sold de semanas y de meses de Analysis.

- **Con ventas**: una cantidad por cada entrada de `quantity_sold_by_unit`, escrita con `formatQuantity` en su propia Unit y con su abreviatura, separadas por " · ", en el orden en que las manda el servidor ("1,5 kg · 3 u"; en gramos, "3,5 g"). Nunca se suman dos Units ni se ordenan. `soldText` cambia el espacio duro de `formatQuantity` por un espacio común, así que el texto en gramos es idéntico byte a byte al de `formatGrams`.
- **Período sin ventas** (modo `'collapsed'`): una sola cantidad, el cero de la Unit cuando `product_units` tiene exactamente una ("0 g") y un "0" suelto cuando no tiene ninguna o tiene varias. Nunca un lugar vacío. Es el único lugar que decide el cero de un período: ninguna pantalla lee `product_units` ni cuenta Units.
- **Sin uso en pantalla**: el modo `'perUnit'` (un cero por Unit) servía a Home; desde GH-1817 ninguna pantalla lo usa. El `lead` y el `tail` se quitaron en GH-1817.
- **Cómo se dibuja**: cada cantidad va en su propio `<span>` con la clase `nowrap`, más la clase que le pasa la pantalla cuando le pasa una (`amountClassName`). El separador " · " es texto común y lo escribe solo `SoldQuantity`; ningún módulo de pantalla ni clave de copy lo guarda para una cantidad vendida. Un sufijo opcional (`suffix`) va siempre dentro de la última cantidad, así que nunca queda solo en una línea.
- **Ubicación del sufijo**: no hay opción para ubicarlo en otro lugar. Si un lugar futuro no entra, agregarla es una decisión de esa tarea.
- **Ilegible**: una lista `Sold`, un `product_units`, una Unit o una cantidad de fila que no se pueden leer hacen fallar toda la lectura con un Error común que no lleva datos; nunca una cifra a medias. Solo en Analysis (`toAnalysisView`), una entrada de un `Sold` cuya Unit no está en `product_units` también hace fallar toda la lectura, con el mismo tipo de Error (`readSold` no la rechaza, y Home sigue leyéndola igual).

### Analysis: las tarjetas de semana y de mes y la columna Sold (parte 1 de GH-1657)

![Analysis en el teléfono](../assets/screens/Analisis.webp)

Hasta que se regenere después del merge de GH-1817, la imagen todavía muestra la cantidad vendida en la cabecera del mes; gana el texto.

- **Dónde**: la fila Sold de cada tarjeta de semana y de mes del teléfono, y la celda de la columna Sold de las tablas de semanas y de meses de la computadora. Las dos se escriben solo con `SoldQuantity` y `zero="collapsed"`. Se llega igual que antes: con el segmento Home | Analysis en el teléfono (1 toque) o desde la barra lateral en la computadora (1 clic), y leer la cifra no pide ningún toque más. GH-1817 no las cambia.
- **Qué lee el vendedor**:

  | Situación | Tarjetas | Columna de la computadora |
  |---|---|---|
  | Units mezcladas | 1,5 kg · 3 u sold | 1,5 kg · 3 u |
  | Solo gramos | 1.250 g sold | 1.250 g |
  | Vacío, una Unit en `product_units` | 0 g sold | 0 g |
  | Vacío, varias Units o ninguna | 0 sold | 0 |

  En cada lectura, el texto de la tarjeta es el de la columna más " sold". Cada tarjeta y cada fila salen de su propio período, así que una misma lectura puede tener una tarjeta "0 sold" al lado de una mezclada, y "0" en la columna. La celda nunca queda en blanco.
- **Cómo se dibuja**:
  - en la tarjeta (`web/src/screens/AnalisisTarjeta.tsx`), `<SoldQuantity sold={row.sold} zero="collapsed" suffix={COMMON_TEXT.soldSuffix} amountClassName="analisis__tarjeta-cifra cifra-n" />`, directo dentro de `.analisis__tarjeta-fila`, sin envoltorio; las demás filas de la tarjeta conservan su marcado;
  - en la celda (`web/src/screens/AnalisisTablas.tsx`), `<SoldQuantity sold={figure.sold} zero="collapsed" amountClassName="cifra-n" />` dentro del `td.analisis__num.cifra-n` de siempre, sin sufijo; `cifra-n` queda en el span y en el `td`, así que las Tabular figures no dependen de la herencia.
  - Cada span de cantidad lleva `nowrap` más la clase de la cifra que reemplaza; el separador es texto común. No hay ícono, chip, color, token ni control nuevo.
- **Modelo de presentación**: en `web/src/screens/analisisCards.ts`, `PeriodFigure` y `CardRow` son uniones discriminadas por `kind` (`{kind: 'sold'; sold: Sold}` o la forma de monto, con `before`, `after` y `parts`). El guardia `isAmountFigure` es la única forma en que `CostSubRow`, `AmountRow` y `CostLines` leen `parts`. La cifra Sold lleva el `period.sold` que ya arma `toAnalysisView`. En `AnalisisTablas.tsx`, `FigureCell` distingue por `kind`.
- **En el teléfono**: "1.250,5 kg · 3 u sold" con una cantidad de nueve dígitos (fixture `analysisMixedLong`) entra a 320 px y a 246 px, sin desplazamiento lateral ni puntos suspensivos, y la lista corta solo entre cantidades, con el sufijo dentro de la última. Phone first: la computadora no recibe pulido propio.
- **Ilegible**: toda la lectura de Analysis falla con su error genérico ("Something went wrong. Try again."), nunca con el Offline notice ni con una cifra a medias. No hay control de reintento: se sale dejando Analysis y volviendo. Solo un NetworkError muestra "You're offline".
- **Ante el dueño**: ningún dibujo aprobado muestra la cifra Sold de las tarjetas ni de la columna (`Analisis.dc.html` y `AnalisisCompu.dc.html` solo muestran la pestaña "Semana"). La Design capture las informa como "not compared" y esperan la aprobación a ojo del dueño. Estas filas también suman por Unit las cantidades de Products distintos; sacarlas de ahí es una decisión del dueño, fuera de GH-1817.

### Analysis: las filas y tarjetas de Product (parte 5 de GH-1616)

- **Dónde**: la cantidad vendida (Sold) y la cantidad regalada (given away, `ANALYSIS_TEXT.regalados`) de cada Product del mes elegido, en su tarjeta del teléfono (`varietyCard` de `web/src/screens/analisisCards.ts`), la superficie principal, y en su fila de la tabla de Products de la computadora (`TablaVariedades` de `web/src/screens/AnalisisTablas.tsx`). Se llega como al resto de Analysis, y leerlas no pide ningún toque más. Es el lugar donde una cantidad significa algo, y GH-1817 no lo cambia.
- **Qué lee el vendedor**: cada cifra en la Unit de su propio Product, con la cifra y la abreviatura de `formatQuantity`: "1,25 kg sold" en la tarjeta, "1,25 kg" en la celda, "5 u", "300 g". Lo vendido y lo regalado de una fila van siempre en la misma Unit, la de su fila; nunca se convierte entre Units ni se suma con otra fila. Lo regalado de un Product sigue siendo una cantidad, a diferencia del Gift cost en plata de los períodos.
- **Cero**: un Product sin nada vendido o sin nada regalado en el mes muestra el cero en su propia Unit: "0 kg", "0 u", "0 g". Nunca queda en blanco, nunca es un "0" suelto y nunca cae a "0 g" para un Product de otra Unit. La fila siempre trae su `unit`, así que no se infiere nada. El cero de un período sigue la regla de `SoldQuantity` con `product_units`, de arriba.
- **Un Business en gramos**: el texto dibujado es idéntico byte a byte al de `formatGrams` ("1.250 g", con espacio común, sin espacio duro), en la tarjeta y en la tabla.
- **De dónde sale**: la vista de la fila de Product (`VarietyRowView`) es `{quantity_sold: Hundredths, quantity_gifted: Hundredths, unit: Unit}`, y el tipo de cable `VarietyRow` lleva `unit`. Cada cantidad se lee con `readRowQuantity` (`web/src/api/soldReaders.ts`: solo un número en la grilla de centésimos y mayor o igual que 0; -0 se lee como 0) y la Unit con `readRowUnit`, tal como las manda el servidor. La pantalla no calcula, no filtra ni supone ninguna Unit.
- **Cómo se dibuja**: el texto lo escribe solo `rowQuantityText(quantity, unit)` (`web/src/results/soldQuantity.ts`), que es `formatQuantity` con el espacio duro cambiado por uno común. En la tarjeta, cada cifra sigue en su `span` `analisis__tarjeta-cifra cifra-n`, que en el teléfono es `nowrap`, así que la cifra nunca se separa de su Unit; "1,25 kg sold" entra entero en una línea a 320 px y a 246 px. En la tabla de la computadora, cada cifra va directo en su `td.analisis__num.cifra-n` de siempre, sin `nowrap`: en una columna muy angosta la cifra puede cortarse entre el número y la Unit (hallazgo conocido, solo en la computadora; el diseño validado le pedía `nowrap`). `analisisCards.ts` y `AnalisisTablas.tsx` no importan `formatGrams` y no guardan ningún literal de abreviatura de Unit.
- **Ilegible**: una fila con una Unit desconocida (no es una de las siete) o con una cantidad que no es un número, es ilegible o es menor que 0 hace fallar toda la lectura de Analysis con un `Error` común que no lleva datos (`Error('row quantity is not a readable quantity')` para la cantidad, sin el valor). Analysis muestra su error genérico ("Something went wrong. Try again."), nunca una cifra a medias, un valor malo ni el Offline notice; solo un NetworkError muestra "You're offline". Ninguna pantalla atrapa ese Error. No hay control de reintento: se sale dejando Analysis y volviendo, y el rechazo se repite hasta que se corrijan los datos.
- **Lo que no cambia**: el Margin, el Margin percentage, el costo y la marca "and … without cost" de cada Product, que ya están en la Unit del Product (analysis.md). Los usos de `formatGrams` fuera de Analysis siguen hasta el barrido de #330 y #318.
- **Ante el dueño**: ningún dibujo aprobado muestra la tarjeta ni la fila de Product de Analysis (`Analisis.dc.html` y `AnalisisCompu.dc.html` terminan en las categorías); la Design capture las informa como "not compared" y el texto en otras Units espera la aprobación a ojo del dueño (regla del 2026-12-03).

### Fuera del front: la muestra de diseño y las pruebas (parte 1 de GH-1670)

Nadie fuera de los schemas y los tipos del front lee una cantidad sumada en un período del Panel, la cabecera del mes de Analysis, una fila de semana o una fila de mes; GH-1673 retiró esas claves. Las filas de Product (`month.products[*]`) conservan `quantity_sold`, `quantity_gifted` y `unit`. La muestra describe lo que responde la API, no lo que dibuja una pantalla, así que GH-1817 no la cambia.

- **El script de la muestra** (`scripts/design/capture_muestra.py`): la función pura `sold_text(by_unit, product_units)` escribe cada entrada de `quantity_sold_by_unit` en el orden en que llega, unidas con " · ", como hace `pending_units`; con la lista vacía escribe un cero por cada Unit de `product_units` ("0 g" en un Business en gramos), y con la lista y `product_units` vacíos devuelve `''`, nunca un "0" ni un "0 g" inventados. La usan la línea 'Gramos vendidos' de Home en cada período, la cabecera del mes de Analysis y la línea 'Gramos vendidos' de las filas de semana y de mes: solo lo vendido, por Unit (decisión del PM). Las filas de Product leen su propio `quantity_sold`, `quantity_gifted` y `unit`, con la abreviatura de la Unit de esa fila.
- **Una Unit que falta o es desconocida** levanta `UnreadableUnit`, cuyo mensaje es solo el nombre del campo: 'quantity_sold_by_unit unit' para una entrada de la lista, 'product_units' para un elemento de `product_units`, 'products unit' para una fila de Product. Nunca lleva índice ni valor. `unit_abbreviation` convierte el `KeyError` del diccionario en `UnreadableUnit` sin encadenarlo. Nunca se cae a gramos, y nunca se suman, convierten ni ordenan Units.
- **`docs/product/design-system/muestra.md`** es solo la salida regenerada del script, nunca una edición a mano.
- **El guard de la muestra** (`tests/design/muestra_guard.py`): en `ROW_LABELS` la etiqueta es 'Gramos vendidos', y la palabra 'Grams' del mapa de Análisis apunta a ella. Las columnas 'Gramos' de las otras tablas (stock, movimientos, líneas de venta, archivados) son otras. Una etiqueta o columna de `muestra.md` cambia solo en el mismo diff que actualiza el guard y su test para ese nombre. `test_muestra_guard.py` prueba que un dibujo con otra cifra bajo una fila de semana 'Gramos vendidos' se informa y que la misma cifra pasa.
- **Ante el dueño**: no está verificado si la cifra 'Grams' del dibujo de Analysis es solo lo vendido o vendido más regalado. Si el guard muestra una diferencia, es un apartamiento del dibujo que va al dueño; nunca se resuelve editando `muestra.md` ni el guard.
- **Los e2e**: ningún e2e nombra `quantity_sold` ni `quantity_gifted` en los períodos, y ninguna clave se repone para satisfacer un mock o un localizador (D-69509906).
- **Los tests de Python**: el oráculo de `tests/results/test_units_in_figures.py` es una lista esperada por Unit escrita a mano; las listas de claves "sin tocar" de `tests/results/test_withdrawal_answers.py` y `tests/stock/test_withdrawals_api.py` usan `quantity_sold_by_unit`. Las filas de Product se siguen comparando.
- **Cómo se chequea una ausencia**: cada chequeo nombra su contenedor (período del Panel, cabecera del mes, fila de semana, fila de mes), ninguno recorre la respuesta de forma recursiva, y cada uno afirma también que `month.products[*]` conserva `quantity_sold`, `quantity_gifted` y `unit`.
- **En `web/`**: ningún archivo lee una clave de cantidad de período, cabecera o fila de semana o de mes desde un tipo que ya no la declara, ni la mantiene viva con un cast, un campo opcional, un binding con guion bajo o un lint-disable; la vista del Panel nunca se arma esparciendo el período del cable (`...rest`) mientras el cable pueda traer una clave que la vista no debe tener.

### Las reglas de la cantidad vendida por Unit, y la prueba que afirma cada una

Donde ninguna prueba afirma un punto, dice "solo por revisión".

- **Sin cantidad en los resúmenes** (GH-1817): el subtítulo de Home y la línea de la cabecera del mes de Analysis no llevan ninguna cantidad vendida ni un separador suelto, con una Unit y con varias, con ventas y sin ellas (las pruebas de Home y de `Analisis`, y el e2e que lee la línea).
- **La lista por Unit**: una cantidad por cada entrada de `quantity_sold_by_unit`, en el orden del enum de Units que arma el servidor con `QuantityByUnit` (`app/results`), unidas con `SOLD_SEPARATOR` (" · ") por `soldText`, que conserva el orden recibido (`web/src/results/soldQuantity.test.ts`, `web/src/results/SoldQuantity.test.tsx`). Que el orden sea el del enum lo afirma `tests/results/test_units_in_figures.py` (`test_a_mixed_unit_business_lists_one_entry_per_unit_in_enum_order_never_summed`); el front no ordena.
- **Dónde va "sold"**: solo en la fila Sold de las tarjetas de Analysis del teléfono (de período y de Product). La columna Sold de la computadora no lo lleva (`soldFigureNarrow.spec.ts`, "the Sold column reads the card text without \"sold\"").
- **El período vacío** sale de `product_units`, sin inferir nada de otras cifras. `product_units` lleva las Units de todo Product con Draws, los Archived products y los solo regalados incluidos (`tests/results/test_units_in_figures.py`, `test_an_archived_gifted_only_kilogram_product_is_in_product_units_but_not_in_what_sold`, para el solo regalado; `tests/results/test_read_panel_units.py` para los archivados). En la tarjeta y en la celda, "0 g" o "0 kg" con exactamente una Unit y un "0" suelto con varias o con ninguna (`SoldQuantity.test.tsx`, `Analisis.test.tsx`).
- **La cantidad de un Product**: una sola cifra en la Unit de su fila, con `rowQuantityText`, `readRowQuantity` y `readRowUnit` (`soldQuantity.test.ts`, `soldReaders.test.ts`).
- **Las negativas**: una Unit desconocida, una lista que no es lista y una cantidad ilegible o negativa hacen fallar toda la lectura, y una Unit repetida en `product_units` también (solo `readProductUnits` la rechaza) (`readSoldByUnit`, `readProductUnits`, `readRowQuantity` y `readRowUnit` de `web/src/api/soldReaders.ts`, con sus mensajes exactos en `soldReaders.test.ts`); en el servidor, un Product sin Unit hace fallar toda la lectura con `UnitMissing` (`app/results/application/units_for.py`, `tests/results/test_units_for_port.py`). Nunca se supone gramo ni se muestra una cifra a medias.
- **El corte de línea**: solo entre cantidades; cada cantidad es `nowrap` y el sufijo va dentro de la última (`soldFigureNarrow.spec.ts` a 320 px y a 246 px; `SoldQuantity.test.tsx` para las clases).
- **"Follow the gifted quantity"**: no hay ninguna cantidad regalada por período. Se cumplió con la marca por Unit "and … without cost" del Cost of goods sold y del Margin (analysis.md, "Marcas de pendiente por Unit"; `inicio/PeriodFigures.test.tsx` para la marca de Home) y con la cantidad regalada de cada fila de Product; la aserción de la marca por Unit en Analysis es solo por revisión.
- **Ninguna pantalla escribe la lista**: `soldScreens.ts` falla ante `formatGrams`, los identificadores `quantity_sold_by_unit` y `product_units` y una abreviatura literal en una pantalla de la lista (ver la sección siguiente); no afirma nada del orden, el separador ni el vacío.

### La prueba de bloqueo `soldScreens`

- `web/src/architecture/soldScreens.ts` (`findSoldScreenBreaks`) guarda la regla con la API del compilador de TypeScript, recorriendo solo el árbol de sintaxis. La revisa sobre cada archivo de la única lista, `SOLD_SCREENS` de `soldScreens.real.test.ts`, y falla ante:
  - un import que nombre `formatGrams`;
  - el identificador `quantity_sold_by_unit` o `product_units`, como nombre o como propiedad;
  - una palabra, separada por espacios, igual a la abreviatura de una Unit tomada en ejecución de `UNIT_TEXT[*].abbr()`, dentro de un string literal, el texto de un template o texto JSX.
- La lista tiene `screens/inicio/PeriodFigures.tsx`, `screens/AnalisisTarjeta.tsx`, `screens/Analisis.tsx`, `screens/analisisCards.ts` y `screens/AnalisisTablas.tsx`. Home y la cabecera del mes siguen en ella aunque ya no muestren una cantidad: así nadie la vuelve a escribir a mano. La regla (`soldScreens.ts`) no se edita.
- No lee comentarios, paths de import ni tipos literales, y no guarda ninguna abreviatura propia.
- Un archivo de la lista que falta hace fallar la prueba con su nombre.
- Una pantalla de la lista que muestra la cantidad vendida de un período la escribe solo mediante `soldText` / `SoldQuantity`; la cantidad de una fila de Product, que es una sola cifra en una sola Unit, la escribe con `rowQuantityText` y la Unit de su fila.
- `soldScreens.test.ts` prueba la regla sobre fuentes inventadas, incluidos los casos que no deben fallar.

### Lo que no cambia

- Las cifras de plata del Panel, You gave away incluido, las líneas de stock de Today y el resto de Home.
- `readSold` y la lectura de Home; `readSoldByUnit` comparte con `readRowQuantity` un solo chequeo privado de la cantidad, cada uno con su propio mensaje.
- `web/src/api/pendingReaders.ts` y `soldReaders.ts` no importan `./analysis` ni `./panel`, y ningún módulo de pantalla los importa.
- Los tipos de vista de los períodos de `web/src/api/panel.ts` y los del mes, la semana y la fila de mes de `web/src/api/analysis.ts` no tienen `quantity_sold`, `quantity_sold_by_unit` (que en la vista es `sold`) ni `quantity_gifted`.
- `soldQuantity.ts` y `SoldQuantity.tsx` no están en `web/scripts/docs/front-exclude.json`, porque una pantalla los usa (D-62e6dc23).
- No se agrega ningún infractor al Mobile check: ningún archivo de `web/src/mobile-standard/offenders` cambia, y un quiebre nuevo se arregla en el mismo cambio.
- Todo uso de un e2e que leía la cantidad en el subtítulo de Home o en la cabecera del mes se migra en la misma tarea que la saca. No se repone ningún elemento, ni visible ni oculto (D-69509906).
- Lo que la API manda hoy: `TodayPeriodOut` y `PeriodOut` (que heredan de `PeriodBaseOut`), `AnalysisMonthOut`, `WeekOut` y `MonthRowOut` (`app/results/adapters/schemas.py`) llevan `quantity_sold_by_unit` y ya no `quantity_sold` ni `quantity_gifted`, y las filas de semana y de mes tampoco llevan `quantity` (GH-1673). `PanelOut` y la respuesta de Analysis llevan `product_units`. `ProductRowOut` conserva `quantity_sold`, `quantity_gifted` y `unit`. Lo asegura `tests/results/removed_figure_keys.py`, contenedor por contenedor. GH-1817 no saca ni cambia ningún campo.

### Fuera de alcance

- Cantidades por categoría: llegan con las categorías, en los reportes de #398.
- Sacar la cantidad Sold de las filas de semana y de mes de Analysis: lo decide el dueño.

## Métricas

1. **Resúmenes sin cantidades** (GH-1817): con cifras inventadas, para un Business con una sola Unit y para uno con varias:
   - el textContent del subtítulo de Home en Today, Week y Month es exactamente la cantidad de ventas y el Average sale, y "0 sales" en un período sin ventas;
   - la línea de la cabecera del mes de Analysis empieza con lo regalado, no contiene "sold" ni una cantidad fuera de las marcas "without cost", con ventas y sin ellas;
   - ninguna de las dos líneas empieza ni termina con un separador;
   - lo regalado, sus marcas y el Average margin se leen igual que antes.
2. **Cada Unit en la suya**: con la variante mezclada de Analysis, la tarjeta dice la lista por Unit más " sold" y la celda la misma lista sin sufijo. Con `analysisMixed`, la fila del Product en kilogramos dice "1,25 kg sold" y "0 kg given away" en su tarjeta y "1,25 kg" en la tabla. Nunca hay una suma ni una conversión entre Units. En gramos, la tarjeta dice exactamente "1.250 g sold", y las tarjetas y filas de Product tienen el mismo texto que `formatGrams`, sin espacio duro (`analisisCards.test.ts`, `Analisis.test.tsx`, `soldQuantity.test.ts`).
3. **Ceros honestos**:
   - En las tarjetas de Analysis, `analysisEmptyOneUnit` y `analysisGramWithEmptyWeek` dicen "0 g sold", y `analysisEmptySeveralUnits` y `analysisEmptyNoUnits` dicen "0 sold".
   - `analysisMixedWithEmptyPeriods` muestra "0 sold" junto a una tarjeta mezclada y "0" en la columna, en una sola lectura.
   - Una fila de Product sin nada regalado o vendido dice el cero en su propia Unit ("0 kg", "0 u", "0 g"), nunca "0" suelto ni "0 g" en otra Unit (`soldQuantity.test.ts`).
   - Ninguna celda queda en blanco.
4. **Tarjeta y columna dicen lo mismo**: en cada variante chequeada, el texto de la tarjeta es el de la columna más " sold". La tarjeta y la fila de un mismo Product dicen la misma cifra en la misma Unit.
5. **Nunca una cifra a medias**: cada caso ilegible, derivado de una variante chequeada con una sola mutación nombrada, muestra el error genérico y nunca "You're offline"; incluye la cantidad vendida del mes, que ninguna línea muestra, y una fila de Product con una Unit desconocida, con una cantidad negativa y con una cantidad ilegible (`analysis.test.ts`, `Analisis.test.tsx`). `readRowQuantity` acepta 0, -0 y 1.25 y rechaza un negativo, NaN, Infinity, "1", 1.255 y `undefined` (`soldReaders.test.ts`).
6. **Una línea por cifra en el teléfono**:
   - Cada cantidad de período lleva `nowrap` más la clase de su cifra; la cifra de la tarjeta de Product sigue en su `span` `analisis__tarjeta-cifra cifra-n`, `nowrap` en el teléfono.
   - `soldFigureNarrow.spec.ts` pasa con `analysisMixedLong` y `analysisMixedWithEmptyPeriods`, a 320 px y a 246 px, en la tarjeta y en la columna: sin desplazamiento lateral, sin puntos suspensivos y con cortes solo entre cantidades. También pasa con la tarjeta del Product en kilogramos de `analysisMixed`: "1,25 kg sold" entera en una línea.
   - El proyecto e2e `mobile` pasa y `compare.sh` no muestra ningún infractor nuevo.
7. **La regla se sostiene**: `soldScreens.real.test.ts` pasa sobre cada archivo de su lista, y `soldScreens.test.ts` falla en cada infracción inventada.
8. **Nada retirado queda leído**: una búsqueda en `web/src` y `web/e2e` no encuentra `vendidos` ni ningún lector de `quantity_sold` / `quantity_gifted` en un tipo de vista de período; quedan solo los tipos de cable, la vista de fila de Product (en centésimos con su `unit`) y los fixtures de cable. Una búsqueda de `formatGrams` en `analisisCards.ts` y `AnalisisTablas.tsx` no encuentra nada. Cada uso de e2e migrado o revisado se lista en el PR.
9. **La muestra lee por Unit** (parte 1 de GH-1670): el guard, los e2e y los tests de Python pasan (ci-ok), y `test_capture_sold_text.py` prueba varias Units en el orden del servidor, una lista en gramos, la lista vacía con una Unit, con varias y con ninguna, y el mensaje exacto de `UnreadableUnit` ante una Unit desconocida y una que falta.
10. **La API no cambia** (GH-1817): el snapshot de OpenAPI y los pins de `/panel` y `/analysis` quedan iguales.
