## Jobs

**Cuando** abro Home para ver cómo va hoy, esta semana o este mes, **quiero** ver cuánto vendí en la Unit en que se vende cada Product (1,5 kg · 3 u), **para** juzgar mi volumen de un vistazo sin convertir Units ni leer una cifra que las mezcla. (Parte 3 de GH-1616, Units #390/#1377: afina el job del Panel, results.md, y aplica Assume nothing y la regla del glosario de Unit: las cantidades de Units distintas nunca se suman. Antes, Home leía `quantity_sold` y siempre lo escribía en gramos con `formatGrams`, así que un Business con Products en kg, u o l veía una cifra en gramos equivocada, y las cantidades reales solo se veían en Products/Stock y en Sales.)

**Cuando** miro Home o Analysis para un día, una semana o un mes en que vendí Products que se miden en Units distintas, **quiero** que cada cantidad que vendí venga en su propia Unit y nunca sumada entre Units, **para** leer cuánto moví de verdad sin un total inventado. (Parte 1 de GH-1590: el job de la API que da `quantity_sold_by_unit` y `product_units`; se define en results.md, "La Unit en las cifras de cantidad". Las partes de Analysis de GH-1616 lo sirven en pantalla con la misma regla de abajo.)

# Cantidad vendida

Cuánto vendió un Business en un período, escrito por Unit: cada cantidad en su propia Unit y con su abreviatura, nunca sumada con la de otra Unit. Lo vendido son las Sale lines del período que no son Gifts; lo regalado sigue siendo el Gift cost en plata (results.md) y nunca entra acá.

Las cifras salen del servidor: el `quantity_sold_by_unit` de cada período y `product_units` de la lectura del Panel y de Analysis (results.md, "La Unit en las cifras de cantidad"), que la capa de API lee como el valor `Sold` de cada período (`readSold`, `readProductUnits`, que rechaza Units desconocidas o repetidas). La pantalla nunca suma, ordena, filtra ni supone una Unit.

## Comportamiento

### La regla compartida del texto (`soldText` / `SoldQuantity`)

`soldText` (`web/src/results/soldQuantity.ts`) y su componente `SoldQuantity` (`web/src/results/SoldQuantity.tsx`) son el único lugar que arma el texto de la cantidad vendida, en Home y en Analysis. Para el mismo período, las dos pantallas escriben lo mismo.

- **Con ventas**: una cantidad por cada entrada de `quantity_sold_by_unit`, escrita con `formatQuantity` en su propia Unit y con su abreviatura, separadas por " · ", en el orden en que las manda el servidor ("1,5 kg · 3 u"; en gramos, "3,5 g"). Nunca se suman dos Units ni se ordenan. `soldText` cambia el espacio duro de `formatQuantity` por un espacio común, así que el texto en gramos es idéntico byte a byte al de `formatGrams`.
- **Período sin ventas** (`quantity_sold_by_unit` vacío): un cero por cada Unit de `product_units`, tal como lo manda el servidor y en su orden ("0 kg · 0 u"; en gramos, "0 g"). La pantalla nunca saca una Unit ni supone otra.
- **Sin ninguna Unit** (`product_units` vacío): no hay parte de cantidad (`soldText` devuelve una lista vacía). Nunca "0 g" ni otra Unit inventada. (La parte 2 de GH-1616 daba un "0" suelto en los dos casos vacíos; la parte 3 lo corrige a esta regla.)
- **Cómo se dibuja**: `SoldQuantity` pone cada cantidad en su propio `<span>` con la clase `nowrap`, más la clase que le pasa la pantalla cuando le pasa una (`amountClassName`). Puede recibir un `lead`, lo que la pantalla escribe antes de las cantidades, en su propio `<span class="nowrap">`. Puede recibir un `tail`, lo que la pantalla escribe después de las cantidades, como hermano directo de los `<span>` de las cantidades. El separador " · " es texto común, lo escribe solo `SoldQuantity` y va entre dos cantidades, entre el `lead` y la primera cantidad solo cuando hay al menos una cantidad, y antes del `tail` solo cuando lo precede un `lead` o al menos una cantidad (un `tail` solo no lleva separador). Un sufijo opcional va dentro de la última cantidad. La opción `zero` (`'perUnit'` por defecto, la de Home; `'collapsed'`) decide solo cómo se escribe un período sin ventas: `'collapsed'` da una sola cantidad, el cero de la Unit cuando `product_units` tiene exactamente una ("0 g") y un "0" suelto cuando no tiene ninguna o tiene varias; una lista con ventas se lee igual en los dos modos.
- **Ilegible**: una lista `Sold`, un `product_units`, una Unit o una cantidad de fila que no se pueden leer hacen fallar toda la lectura con un Error común que no lleva datos; nunca una cifra a medias. Solo en Analysis (`toAnalysisView`), una entrada de un `Sold` cuya Unit no está en `product_units` también hace fallar toda la lectura, con el mismo tipo de Error (`readSold` no la rechaza, y Home sigue leyéndola igual).

### Home: el subtítulo de ventas (Today, Week y Month)

- El subtítulo de ventas del Panel (`web/src/screens/inicio/PeriodFigures.tsx`, el único `<span class="pie">` debajo de la cifra `cifra-xl`) se dibuja con `<SoldQuantity lead=… sold={period.sold} amountClassName="cifra-n" />`, a partir del `Sold` del período y sin sufijo. Ya no usa `formatGrams` ni lee `quantity_sold`.
- El `lead` es la cantidad de ventas sola (`salesCount`) cuando el período no tiene Average sale, y "{cantidad} · average {promedio}" (`INICIO_TEXT.n0Promedio12`, llamada sin cantidades) cuando lo tiene.
- **Un Business en gramos** ve exactamente el mismo texto que antes, byte a byte: "12 · average $ 11.000 · 3,5 g" y, en un período sin ventas, "0 · 0 g".
- **Un Business con varias Units** lee "12 · average $ 11.000 · 1,5 kg · 3 u".
- **Período sin ventas**: "0 · 0 kg · 0 u", un cero por Unit de `product_units`.
- **Sin ninguna Unit** (un Business sin Products): solo la cantidad de ventas, "0", sin " · " al final.
- **En el teléfono**: cada cantidad lleva `nowrap cifra-n` (las Tabular figures de la cifra, con el tamaño y el color del subtítulo `.pie`), el `lead` también es `nowrap` y el separador es texto común. Un subtítulo largo corta solo en un separador, nunca dentro de una cantidad ni separa una cifra de su Unit; nada se recorta ni se oculta, y nunca se deja afuera una Unit para que entre. El texto de un Business en gramos sigue en una línea. Ningún dibujo aprobado muestra un Business con varias Units, el cero de varias Units ni el "0" solo: esos estados esperan la aprobación a ojo del dueño. Si la Design capture muestra que el subtítulo dibujado en gramos difiere, es un hallazgo para el dueño.
- **Ilegible**: Home muestra su error genérico (`ErrorGenerico`, `common:genericError`) en lugar de todo el Panel, nunca una cifra a medias ni el Offline notice; solo un NetworkError muestra "You're offline". Ninguna pantalla atrapa ese Error para mostrar una cifra parcial. Se sale de ahí dejando Home y volviendo.

### Analysis (partes posteriores de GH-1616)

- Las filas de semana, de mes y la cabecera del mes escriben la cantidad vendida solo con `soldText` / `SoldQuantity` y siguen la regla compartida sin excepción: una semana o un mes sin ventas muestra un cero por Unit de `product_units` ("0 kg · 0 u"), y sin ninguna Unit no muestra parte de cantidad. Ninguna cifra de Analysis difiere de esta regla.
- Cada parte de Analysis decide solo dónde va el texto (celda, tarjeta o cabecera) y cómo se ve el lugar sin parte de cantidad, que nunca es una cantidad ni un cero en una Unit.
- Un período ilegible hace fallar toda la lectura de Analysis con su error genérico, nunca el Offline notice.
- Hasta esas partes, Analysis (`Analisis.tsx`, `AnalisisTablas.tsx`, `analisisCards.ts`, `api/analysis.ts`) sigue leyendo `quantity_sold` en gramos y no está en la lista de la prueba de bloqueo.

### La prueba de bloqueo `soldScreens`

- `web/src/architecture/soldScreens.ts` (`findSoldScreenBreaks`) guarda la regla con la API del compilador de TypeScript, recorriendo solo el árbol de sintaxis. Sobre cada archivo de la única lista, `SOLD_SCREENS` de `soldScreens.real.test.ts`, hoy solo `screens/inicio/PeriodFigures.tsx` y a la que las partes de Analysis suman `analisisCards.ts`, `Analisis.tsx` y `AnalisisTablas.tsx`, falla ante:
  - un import que nombre `formatGrams`;
  - el identificador `quantity_sold_by_unit` o `product_units`, como nombre o como propiedad;
  - una palabra, separada por espacios, igual a la abreviatura de una Unit tomada en ejecución de `UNIT_TEXT[*].abbr()`, dentro de un string literal, el texto de un template o texto JSX.
- No lee comentarios, paths de import ni tipos literales, y no guarda ninguna abreviatura propia.
- Un archivo de la lista que falta hace fallar la prueba con su nombre.
- Una pantalla de la lista escribe la cantidad vendida solo mediante `soldText` / `SoldQuantity`.
- `soldScreens.test.ts` prueba la regla sobre fuentes inventadas, incluidos los casos que no deben fallar.

### Lo que no cambia

- Las cifras de plata del Panel, You gave away incluido, las líneas de stock de Today y el resto de Home.
- `web/src/api/pendingReaders.ts` y `soldReaders.ts` no importan `./analysis` ni `./panel`, y ningún módulo de pantalla los importa.
- Los tipos de vista de los períodos de `web/src/api/panel.ts` ya no tienen `quantity_sold`, `quantity_sold_by_unit` (que en la vista es `sold`) ni el `quantity_gifted` de Today, y `periodView` los saca también en ejecución. La respuesta del servidor y sus tipos de cable no cambian.
- `soldQuantity.ts` y `SoldQuantity.tsx` ya no están en `web/scripts/docs/front-exclude.json`, porque ahora una pantalla los usa (D-62e6dc23).
- El e2e `web/e2e/panel.spec.ts` arma el subtítulo esperado desde `quantity_sold_by_unit`; no se repuso ningún elemento (D-69509906).

## Métricas

1. **Nada cambia en gramos**: el textContent del subtítulo de un Business en gramos es exactamente "12 · average $ 11.000 · 3,5 g" y "0 · 0 g", sin ningún espacio duro (pruebas de `Inicio.test.tsx` e `InicioPanel.test.tsx`).
2. **Cada Unit en la suya**: con `panelMixed`, el subtítulo dice "1,5 kg · 3 u", sin ninguna suma entre Units.
3. **Ceros honestos**: el período sin ventas da un cero por Unit con una y varias Units, siguiendo `product_units` tal cual; sin Units, ninguna parte de cantidad (en Home, solo "0"). Las pruebas de `soldText` y de `SoldQuantity` cubren los mismos tres casos para Home y Analysis.
4. **Nunca una cifra a medias**: cada caso ilegible, derivado de una variante chequeada con una sola mutación nombrada, muestra el error genérico y nunca "You're offline".
5. **Una línea por cifra en el teléfono**: cada cantidad lleva `nowrap` más la clase de su cifra; el proyecto e2e `mobile` pasa y el fixture en gramos no agrega ningún infractor al Mobile check.
6. **La regla se sostiene**: `soldScreens.real.test.ts` pasa sobre cada archivo de su lista, y `soldScreens.test.ts` falla en cada infracción inventada.
