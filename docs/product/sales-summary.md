## Jobs

- **Cuando** abro Sales para revisar hoy, esta semana, este mes o unas fechas que elegí, **quiero** ver de un vistazo en qué período estoy, cuántas ventas tiene y cuánto suman, **para** confiar en que el total es exactamente el de las tarjetas de abajo y no confundirlo nunca con Profit, Cash ni con lo que me deben. (GH-856 parte 2, GH-500 parte 3, #1312. Es el lado de Sales del trabajo del Brief "When I look at a day, a week or a month…" y afina la historia de sales.md "Cuando quiero revisar lo que vendí hoy, esta semana o este mes…". No agrega ninguna cifra nueva).
- **Cuando** reviso entre pedidos lo que vendí hoy, esta semana o este mes, **quiero** cambiar de período en el teléfono sin una pantalla en blanco mientras carga, **para** encontrar la venta a corregir en pocos toques. (Historia de sales.md; acá la sirven los estados de carga, vacío y falla del encabezado).

# Sales summary

El encabezado de sección de la pestaña Sales: el nombre del período elegido, la cantidad de ventas de la lista como frase ("· 12 sales") y el total de esas ventas a la derecha. La regla de qué se cuenta sigue en sales.md ("El total y la cantidad del período"); esta capacidad define cómo se muestra.

![Sales](../assets/screens/Ventas.webp)

**Estado de la entrega.** GH-1039 entregó las piezas: la función `salesSums`, los tokens y las clases de sección, y el componente `SalesSectionHeader` con su texto. #1312 las monta en la pestaña Sales (`web/src/screens/ventas/Ventas.tsx`) en lugar de la línea vieja del total del período, que mostraba el rango de fechas y un total. Esa línea se borró, con su marcado y sus estilos, y no vuelve, ni visible ni oculta (D-69509906). Las entradas de `salesSums` y `SalesSectionHeader` salieron de `web/scripts/docs/front-exclude.json` (D-62e6dc23).

Antes del encabezado, la vendedora leía el rango de fechas para saber en qué período estaba y contaba las tarjetas a ojo si quería una cantidad. Mientras cargaba el período siguiente, la línea podía mostrar el total del anterior, y su cero no se distinguía de "todavía no cargó". Para algo más que el total, iba al Today/Week/Month de Home.

## Criterios de éxito

1. **Encabezado = lista.** La cantidad y el total del encabezado coinciden siempre con las tarjetas de abajo: una por Sale (nunca por línea), envío incluido, pagadas o no. Son siempre del período elegido ahora, nunca de uno anterior.
2. **Sin cifras mientras no se sabe.** Mientras la lista carga o después de que falla, no se ve ninguna cifra: ningún dígito, ningún símbolo de moneda y ningún $0. Una lista que falló igual nombra el período y después muestra el **Offline notice** o el error genérico.
3. **Un cero real se distingue.** Un período sin ventas muestra "0 sales", un cero en el **Money format** del Business y una sola línea de lista vacía. Una lista que carga o que falló nunca se ve así.
4. **Un vistazo en el teléfono.** El nombre, la cantidad y el total se leen de un vistazo sin desplazar. El encabezado entra en una fila de título del teléfono sin partirse y tiene el mismo alto en todos los estados; el nombre cede (puntos suspensivos) antes que el total.

Cómo se mide:
- los tests unitarios de `salesSums` (`salesSums.test.ts`) y los del componente (`SalesSectionHeader.test.tsx`, por rol y nombre);
- los tests unitarios de `salesView` y `usableRange` (`salesView.test.ts`), con una tabla de cada estado, el rango inutilizable con una consulta pendiente o fallida incluido;
- los tests de `LoadingLista` (`Loading.test.tsx`): una barra de progreso con el nombre recibido y `aria-busy="true"`, el área de contenido marcada como ocupada y ningún dígito ni `$`;
- los tests de pantalla de `Ventas.test.tsx`, por rol y nombre, nunca por una clase ni por un gancho `data-*`, que cubren:
  - encabezado = lista;
  - una tabla de estados (cargando, cargado, vacío, sin conexión, error del servidor y rango de Dates inutilizable, este último sin ningún pedido a `/sales`);
  - la secuencia retenida Today → Dates → Week sin nada del período anterior, y la vuelta a Today con su relectura retenida mostrando los datos guardados de Today;
  - la etiqueta de cada pestaña;
- el e2e de Sales, que lee el `heading` de nivel 2 "<período> · <N sales>" y el total dentro del grupo "Sales summary";
- el **Mobile check**, con 0 infractores nuevos y 0 entradas que ahora pasan. Recorre la pestaña cargando (la fila `Ventas`, con la API retenida), cargada, en Dates (`VentasFechas`) y vacía (el estado `sales/empty`, con los infractores de `Ventas`).

## Comportamiento

- **`salesSums(sales)`** (`web/src/screens/ventas/salesSums.ts`, función pura) devuelve `{ count, total, unpaid: { count, stillOwed } }`:
  - suma en centésimos enteros (`Math.round(x*100)` por fila) y divide por 100 una sola vez al final, así que 0,10 + 0,20 + 0,30 da 0,60 exacto, y vale igual en Money scale 0;
  - `count` cuenta Sales, no líneas; `total` suma `sale.total`, pagadas o no, envío incluido;
  - `unpaid` toma las Sales con `payment_state` `unpaid` o `part_paid` y deja afuera `paid` y null; `stillOwed` suma su `still_owed`, o es null cuando alguna `part_paid` no tiene un `still_owed` mayor que 0 (la misma regla que `partPaid()` de `salePayment.ts`);
  - no lee reloj, Payments ni Balances. Ninguna pantalla lee `unpaid` todavía: solo sus tests.
- **El encabezado** (`SalesSectionHeader`, props `viewName`, `figures: SalesSums | null`, `loading`) dibuja lo que recibe y no decide nada:
  - un grupo con el nombre accesible "Sales summary" (`sales:section.label`, en el Copy module, inglés y `en-XA`);
  - un `h2` con el nombre del período; con cifras, el `h2` lleva además " · N sales" (`salesCount`). El separador (espacio duro, punto medio, espacio) va como caracteres reales al principio del único texto de la cantidad, en peso 500 y `--tinta2` (`.seccion-cuenta`);
  - a la derecha, el total en el Money format del Business, con Tabular figures y al mismo 15px/600 del título (`.seccion`, tokens `--seccion-tamano` y `--seccion-interlineado`, en `web/src/styles/tokens.css` y su copia `docs/product/design-system/tokens.css`);
  - **cargando** (`figures` null y `loading`): el nombre solo, y el marcador de carga compacto, `aria-hidden` y sin texto, en el lugar de la cantidad y del total; ningún dígito ni símbolo de moneda;
  - **sin cifras y sin cargar**: solo el nombre, sin marcador;
  - **cifras vacías**: "0 sales" y un cero en el Money format;
  - es una fila flex alineada por la línea de base, con el mismo alto mínimo en todos los estados. En una fila angosta se corta primero el nombre y después la cantidad; el total nunca se encoge ni se parte;
  - no hay indicador de pasos, y nunca muestra lo que se debe, lo recibido, **Profit** ni **Cash**;
  - **Assume nothing**: no nombra ningún producto, unidad ni canal, y todo su texto sale del **Copy module**.
- **El estado de la lista** (`salesView(usable, consulta)` y `usableRange(range)`, en `web/src/screens/ventas/salesView.ts`, puros y sin React) se decide en un solo lugar, así que el encabezado y la lista nunca difieren. Devuelve, en este orden, el primero que corresponda:
  - `unusable` cuando el rango no sirve (una fecha en blanco, o el inicio después del fin), diga lo que diga la consulta;
  - `failed` cuando la consulta falló, con `offline` si el error es de red;
  - `loading` mientras la consulta está pendiente o todavía no tiene datos;
  - `empty` con una lista vacía;
  - `loaded` con las Sales.
- **El estado de carga con forma de lista** (`LoadingLista({ label })`, en `web/src/components/Loading.tsx`) es un segundo estado de área completa de la misma familia que `Loading` y `LoadingAnuncio`, no una variante de `Loading`:
  - tres filas con forma de tarjeta, del alto de una `SaleCard` de una línea en el teléfono (el token `--tarjeta-venta-min`, que también fija el alto mínimo de `SaleCard`);
  - una barra de progreso (`role="progressbar"`, `aria-busy="true"`) con el nombre que recibe, que coincide con `LOADING_MARKER`;
  - marca como ocupada el área de contenido más cercana mientras se dibuja, igual que `Loading`;
  - no muestra texto, dígitos ni símbolo de moneda. `Loading` y sus usos no cambian.
- **En la pestaña Sales** (`Ventas.tsx`):
  - **Dónde va**: inmediatamente después de la fila de las pestañas de período (`.ventas__cabecera`, fuera de ella), arriba del aviso de resultado y de los campos de Dates, y antes de la lista.
  - **El nombre del período** es la etiqueta (`label()`) de la pestaña elegida de `SALES_PERIODS`: Today, Week, Month o Dates, nunca las fechas. Las fechas de Today, Week y Month ya no están en pantalla; en Dates, el rango se sigue viendo en sus campos, que quedan como estaban.
  - **Las cifras** son `salesSums` de la lista cargada solo en los estados `loaded` y `empty`, y `null` en cualquier otro. Debajo del encabezado se dibuja solo según el estado de la lista, nunca leyendo un indicador de la consulta por separado.
  - **Cargando**: el encabezado con el nombre y el marcador de carga. La lista muestra `LoadingLista` con el nombre accesible `sales:loading.label` ("Loading sales"), sin dígitos, sin símbolo de moneda y sin texto de vacío.
  - **Cargado**: nombre, "· N sales" y total, y debajo las tarjetas (`SaleCard`).
  - **Vacío**: el encabezado completo ("0 sales" y un cero en el Money format) y una sola línea, el texto vacío `EMPTY_STATE_KEYS.salesList`, igual para todo caso vacío.
  - **Falla**: solo el nombre, y después el Offline notice (SinConexion) o el error genérico (ErrorGenerico), sin ningún control para reintentar. Para recuperarse, la vendedora cambia de pestaña y vuelve. También cuando falla una relectura del mismo período que ya tenía tarjetas: el error reemplaza las tarjetas y las cifras.
  - **Rango de Dates inutilizable** (una fecha en blanco, o el inicio después del fin):
    - el encabezado muestra solo el nombre "Dates", sin cifras ni marcador;
    - debajo de los campos de Dates no se muestra nada: ni tarjetas (tampoco las del último rango válido), ni la línea de vacío, ni el estado de carga, ni el Offline notice o el error genérico;
    - los campos de Dates siguen como están, para que la vendedora corrija el rango;
    - no es ni carga, ni falla, ni vacío: se decide antes de la consulta, que no se manda mientras el rango no sirve (`enabled` falso), y cuando el rango vuelve a servir rigen los estados de siempre.
  - **Actualización**:
    - el encabezado y las tarjetas salen siempre de la misma lista cargada, así que después de guardar, borrar o hacer Undo nunca difieren;
    - una relectura del mismo período que termina bien conserva lo que está en pantalla hasta que llega la lista nueva;
    - cambiar de pestaña o de rango nunca muestra nada del anterior: la consulta nunca usa `placeholderData` ni `keepPreviousData`, y un comentario en el código lo dice.
- **Localizadores** (D-69509906): el e2e lee el encabezado por rol y nombre, con el `heading` de nivel 2 "<período> · <N sales>" y el total dentro del grupo "Sales summary". Los pasos Ventas, VentasOscuro, VentasCompu y VentasCompuOscuro de `scripts/design/screens.json` tocan la pestaña Week con `press`. Las clases de la línea vieja dan 0 resultados en `web/`, `scripts/` y `docs/`, y `.ventas__cabecera` queda.

## Dibujo

- Referencia: el encabezado de sección de `docs/product/design-system/pantallas/Pedidos.dc.html`, en claro y oscuro. No se dibujan la etiqueta `Vista`, el chevron, el selector de vista ni el indicador de pasos: las pestañas de período siguen siendo la forma de cambiar.
- Diferencias aceptadas por el dueño (Drawing 1, aceptada en #1039; decisión del dueño sobre #500 del 2026-11-19, punto 1; regla del 2026-11-19 de texto de dibujo en inglés hasta #317): el total va en el lugar de la derecha, al 15px/600 del título, en lugar de los metadatos atenuados de 13px del dibujo, y la cantidad se lee como frase ("· 12 sales").
- En la computadora, `VentasCompu.dc.html` pone las fechas, la cantidad y un total grande junto al título "Ventas". El encabezado reemplaza esa línea del período, por decisión del dueño (#500, punto 1), y se dibuja chico debajo del título. Esta capacidad no pule la computadora (Phone first).
- Los estados vacío, de carga, de falla y de rango de Dates inutilizable no tienen dibujo aprobado. La Design capture de `/sales`, en claro y oscuro, se los lleva al dueño en el PR de #1312 y nunca bloquea el merge. Lo que el dueño leería o haría distinto al verlos es un hallazgo nuevo y una tarea aparte (Drawing as guide). El dueño también juzga así que el encabezado quede arriba de los campos de Dates y que una relectura fallida reemplace las tarjetas que ya estaban en pantalla.
