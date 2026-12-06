## Jobs

**Cuando** abro Sales en el teléfono para revisar un día, una semana, un mes o unas fechas que elegí, **quiero** ver de un vistazo en qué período estoy, cuántas ventas tiene y cuánto suman, **para** juzgar cómo me fue sin sumar las tarjetas yo misma. (GH-856 parte 2, GH-500 parte 3. Sirve al trabajo del Brief "When I look at a day, a week or a month…" y afina la historia de sales.md "Cuando quiero revisar lo que vendí hoy, esta semana o este mes…". No agrega ninguna cifra nueva).

**Cuando** reviso entre pedidos lo que vendí hoy, esta semana o este mes, **quiero** cambiar de período en el teléfono sin una pantalla en blanco mientras carga, **para** encontrar la venta a corregir en pocos toques. (Historia de sales.md; acá la sirven los estados de carga, vacío y falla del encabezado).

# Sales summary

El encabezado de sección de la pestaña Sales: el nombre del período elegido, la cantidad de ventas de la lista como frase ("· 12 sales") y el total de esas ventas a la derecha. Reemplaza la línea del total del período, que mostraba el rango de fechas y un total. La regla de qué se cuenta sigue en sales.md ("El total y la cantidad del período"): esta capacidad define cómo se muestra.

![Ventas](../assets/screens/Ventas.webp)

Antes de esta parte, la vendedora leía el rango de fechas para saber en qué período estaba, contaba las tarjetas a ojo si quería una cantidad, y iba al Today/Week/Month de Home cuando quería algo más que el total.

## Criterios de éxito

1. **Encabezado = lista.** La cantidad y el total del encabezado coinciden siempre con las tarjetas de abajo: una por Sale (nunca por línea), envío incluido, pagadas o no.
2. **El período correcto, nunca uno viejo.** El encabezado nombra siempre la pestaña tocada (Today, Week, Month o Dates, nunca las fechas). Mientras carga un período o un rango nuevo, no se ve nada del anterior: ni cifras ni tarjetas.
3. **Tres estados que se distinguen en el teléfono.** Vacío muestra un "0 sales" real y un cero en el **Money format** del Business. Cargando no muestra ningún dígito ni símbolo de moneda. Falla muestra solo el nombre y después el **Offline notice** o el error genérico.
4. **Entra en la fila del título.** El encabezado entra en una fila de título del teléfono sin partirse y tiene el mismo alto en todos los estados. El nombre cede (puntos suspensivos) antes que el total.

Cómo se mide: los tests de pantalla de `Ventas.test.tsx` (encabezado = lista; carga, cargado, vacío, sin conexión y error del servidor; cambio de período con la respuesta retenida; cada pestaña da su nombre; rango de Dates inutilizable), los tests unitarios de `salesSums` y el **Mobile check** sin infractores nuevos.

## Comportamiento

- **`salesSums(sales)`** (`web/src/screens/ventas/salesSums.ts`, función pura) devuelve `{ count, total, unpaid: { count, stillOwed } }`:
  - suma en centésimos enteros (`Math.round(x*100)` por fila) y divide por 100 una sola vez al final, así que 0,10 + 0,20 + 0,30 da 0,60 exacto, y vale igual en Money scale 0;
  - `count` cuenta Sales, no líneas; `total` suma `sale.total`, pagadas o no, envío incluido;
  - `unpaid` toma las Sales con `payment_state` `unpaid` o `part_paid` y deja afuera `paid` y null; `stillOwed` suma su `still_owed`, o es null cuando alguna `part_paid` no tiene `still_owed` mayor que 0 (la misma regla que `partPaid()` de `salePayment.ts`);
  - no lee reloj, Payments ni Balances. Ninguna pantalla muestra `unpaid` todavía.
- **El encabezado** (`SalesSectionHeader`):
  - un grupo con el nombre accesible "Sales summary" (`sales:section.label`);
  - un `h2` con el nombre del período; con cifras, el `h2` lleva además " · N sales" (`salesCount`) en peso 500 y `--tinta2` (`.seccion-cuenta`);
  - a la derecha, el total en el Money format del Business, con Tabular figures y al mismo 15px/600 del título (`.seccion`, tokens `--seccion-tamano` y `--seccion-interlineado`);
  - el alto mínimo es el mismo en todos los estados; el nombre se corta con puntos suspensivos y el total nunca se encoge ni se parte;
  - no hay indicador de pasos.
- **El nombre del período** es la etiqueta de la pestaña elegida de `SALES_PERIODS`: Today, Week, Month o Dates, nunca las fechas.
- **Estados**:
  - **Cargando**: la barra de relleno, `aria-hidden` y sin texto, en el lugar de la cantidad y del total; la lista muestra el estado de carga compartido con forma de lista, con `aria-busy="true"` y el nombre accesible `sales:loading.label`, sin dígitos, sin símbolo de moneda y sin texto de vacío.
  - **Cargado**: nombre, "· N sales" y total.
  - **Vacío**: el encabezado completo ("0 sales" y un cero en el Money format) y una sola línea, el texto vacío `salesList`, igual para todo caso vacío.
  - **Falla**: solo el nombre, y después el Offline notice o el error genérico.
  - **Rango de Dates inutilizable** (una fecha en blanco, o el inicio después del fin): solo el nombre "Dates", sin cifras ni relleno, diga lo que diga la consulta; no es ni carga ni falla. La lista y los campos de Dates siguen como estaban.
- **Actualización**: el encabezado y las tarjetas salen siempre de la misma lista cargada, en el mismo dibujo, así que después de guardar, borrar o hacer Undo nunca difieren. Una relectura del mismo período conserva lo que está en pantalla hasta que llega la nueva lista; cambiar de pestaña o de rango nunca muestra nada del anterior (la consulta nunca usa `placeholderData` ni `keepPreviousData`).
- **Un total pelado**: el encabezado no muestra lo que se debe ni lo recibido, y el total nunca se presenta como **Profit** ni como **Cash**. Lo que se debe sigue en "Owed to you" de Home; el Cash, en Home y Analysis.
- **Assume nothing**: el encabezado no nombra ningún producto, unidad ni canal; todo su texto sale del **Copy module**.

## Dibujo

- Referencia: el encabezado de sección de `docs/product/design-system/pantallas/Pedidos.dc.html`, en claro y oscuro.
- Diferencias aceptadas por el dueño (Drawing 1, aceptada; decisión del dueño sobre #500 del 2026-11-19, punto 1, y regla del 2026-11-19 de texto de dibujo en inglés hasta #317): el total va en el lugar de la derecha al 15px/600 del título, en lugar de los metadatos atenuados de 13px del dibujo, y la cantidad se lee como frase ("· 12 sales").
- Los estados vacío y de carga del dibujo no se compararon; si difieren, la Design capture lo lleva al dueño como una diferencia nueva (Drawing as guide).

## Localizadores

- Las clases `.ventas__resumen`, `.ventas__rango` y `.ventas__total` se borraron y no vuelven, ni visibles ni ocultas (D-69509906). El e2e lee el encabezado por rol y nombre: el `heading` de nivel 2 "<período> · <N sales>" y el total dentro del grupo "Sales summary".
