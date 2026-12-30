## Jobs

- **Cuando** abro mis ventas en el teléfono, **quiero** pasar en un par de toques entre hoy, esta semana, este mes, unas fechas que elijo o solo las ventas que siguen sin pagar, **para** encontrar las ventas que busco y ver cuántas son sin desplazar ni sumar. (GH-500 parte 4. Es el lado de Sales del trabajo del Brief "When I look at a day, a week or a month…" y amplía la historia de sales-summary.md con la vista Unpaid).

# Sales view

La vista de la pestaña Sales: qué ventas mira la vendedora. Hay cinco, en este orden:

1. Today, por defecto;
2. Week, de lunes a domingo;
3. Month, el mes calendario actual;
4. Dates, un rango que elige ella;
5. Unpaid, con el rango de hoy.

Se elige con el selector "View" (`SalesViewSelector`), un envoltorio del Selector compartido. Dates se completa con los campos From y To (`SalesDatesFields`), que van debajo del campo View y se muestran solo mientras Dates es la vista activa. Los rangos de cada vista los da la función pura `rangeFor` de `salesViews.ts`, que también declara `SALES_VIEW_KINDS`. Los tres módulos viven en `web/src/screens/ventas/`.

**Estado de la entrega.** La parte 4 de GH-500 entregó los dos componentes y `salesViews.ts`, con sus propios tests. Ninguna pantalla los importa todavía. `Ventas.tsx` conserva sus pestañas de período Today · Week · Month · Dates hasta la parte que monta el selector, así que nada de esto se puede alcanzar en la app. Cada uno de los tres módulos tiene su propio archivo en `web/scripts/docs/front-exclude/`, y la parte que los monte borra esos archivos (D-62e6dc23).

Antes del selector, la vendedora cambiaba de período con las pestañas. Desde #1020 veía en cada tarjeta el chip de pago (Paid / Unpaid / Part-paid), pero no podía reducir la lista a las ventas sin pagar. Para ver quién le debe iba al bloque "Owed to you" de Home o a Customers, que siguen siendo los lugares del Total owed, el Balance y Owing since. Unpaid es una forma de mirar ventas, no la herramienta de deudas.

## Criterios de éxito

1. **La etiqueta sola dice qué vista está activa.** Muestra el nombre de la vista y, cuando se da una cuenta, también la cuenta, 0 incluido. Antes de que haya cuenta no tiene ningún dígito ni símbolo de moneda.
2. **Cualquiera de las cinco vistas está a dos toques de la etiqueta** (abrir el campo y elegir). From y To tienen texto de 16 px o más y 44 px de alto o más, y no desbordan a 320 px ni con el texto al 130 %.
3. **Todo rango sale de `me.today`, nunca del reloj del navegador.** Incluye las semanas de lunes a domingo y el mes calendario. Un inicio posterior al fin muestra el mensaje del Tech Writer y ese rango nunca se aplica.

Se juzga primero en el teléfono. La computadora tiene el mismo comportamiento, sin pulido dedicado (Phone first).

## Comportamiento

### El selector

- Es un envoltorio del `Selector` compartido (`web/src/components/Selector.tsx`, selector.md). Usa la rama `builtIn` y `required`: la lista viene con la app, nunca carga y no tiene fila para borrar.
- Las cinco vistas son un Growable set, por pedido del dueño, y no se declaran en `web/src/components/fixedSets.ts`. Las pestañas Today · Week · Month del Panel de Home son otro conjunto y siguen siendo un Fixed set.
- **La Sheet es una lista simple de una sola elección**, igual que la de cualquier Selector, con el título "View", la etiqueta del campo (decisión 2 del dueño, Drawing 1: accept). Tocar cualquier opción, Dates incluida, la elige y cierra la lista. La Sheet no tiene campos de fecha ni botón para confirmar (decisión 1 del dueño, Design 1: A).
- Recibe `today` (`me.today`) y devuelve por `onChange` la vista elegida (`today`, `week`, `month`, `dates`, `unpaid`) con su `date_from` y su `date_to`.
- `onChange` se llama solo al elegir una vista, al aplicar un rango válido en los campos de Dates, o cuando `today` pasa a ser otro día con una vista que no es Dates. Nunca al montar ni al volver a dibujar con el mismo `today`.
- Today, Week, Month y Unpaid se vuelven a calcular siempre desde el `me.today` actual. Nunca se construye un rango con el reloj del navegador (invariante 4).
- **Unpaid** devuelve el `date_from` y el `date_to` de hoy.
  - El selector nunca decide si una venta está sin pagar: eso lo decide solo `payment_state` (invariante 1).
  - La parte que lo monta filtra la lectura por estado de pago: entran las ventas no pagadas del todo, incluidas las pagadas en parte, igual que en Sales still owing.
  - Una venta con `payment_state` null no entra en Unpaid.
- **Las cifras no las busca el selector.** Recibe `count` y, en `sums`, las cifras de cada vista ya calculadas con `salesSums` (sales-summary.md), o nada. No lee la API, no suma ni cuenta.
- **La etiqueta** (el valor del campo) muestra el nombre de la vista y, cuando se da una cuenta, `sales:view.withCount` ("Week · 12"), 0 incluido. La cuenta es la cifra final del valor, en Tabular figures, y la lee el nombre accesible del campo.
  - Nunca muestra las fechas.
  - Sin cuenta, tiene solo el nombre, sin ningún dígito ni símbolo de moneda (invariante 5).
  - Si no entra, el nombre se corta con puntos suspensivos y la cuenta queda entera.
- **Las líneas de opción de la Sheet** muestran:
  - el nombre de la vista (`sales:view.<kind>`);
  - una segunda línea atenuada, cortada con puntos suspensivos, de `sales:viewSheet.<kind>.description`, que nunca muestra fechas. La de Unpaid dice que cubre solo hoy, para que "Unpaid · 0" no se lea como "nadie me debe";
  - al final, el total de esa vista de `salesSums` con el Money format del Business (`useMoney()`), como una sola cifra tabular, solo cuando llegaron las cifras de esa vista;
  - el check en la línea activa.
  - Una línea sin cifras no muestra total, ni ningún dígito, símbolo de moneda o $0 en su lugar. Las demás líneas no se ven afectadas.
  - Ninguna línea muestra el rango de su vista.

### Los campos de Dates

- Son un componente aparte del selector (`SalesDatesFields`): dos campos de fecha nativos, From y To, con el estilo `campo` de la app, dentro de un grupo con nombre accesible "Date range".
  - Tienen texto de 16 px o más y 44 px de alto o más, `min-width: 0` y ancho completo.
  - Por debajo de 900 px van en una sola columna, From arriba de To. Desde 900 px van lado a lado.
  - No desbordan a 320 px ni con el texto al 130 %.
- **Dónde van** (decisión 1 del dueño, Design 1: A): en la pestaña Sales, debajo del campo View, y solo mientras Dates es la vista activa. Con otra vista no se muestran: no están deshabilitados, no están. Así el rango queda a la vista sin reabrir la Sheet. El selector ya los dibuja justo después del campo, pero ninguna pantalla monta el selector todavía.
- Abren en el primer y el último día del mes actual, tomados de `me.today`.
- Elegir Dates por primera vez aplica ese rango del mes enseguida, así que Dates nunca se devuelve sin un `date_from` y un `date_to` válidos.
- **No hay botón para confirmar.** Un rango se aplica solo en cuanto las dos fechas son válidas y From no es posterior a To (`isIsoDate` y `usableRange`). Un solo día (From igual a To) es válido.
- Mientras From es posterior a To:
  - se ve el mensaje `sales:dates.startAfterEnd` con el Attention icon, unido a los campos por `aria-describedby`, y los campos quedan marcados como inválidos;
  - sigue activo el último rango válido;
  - el selector nunca devuelve un rango invertido ni a medio editar.
- Una fecha vacía o incompleta cuenta como todavía no válida. No muestra mensaje propio y no se aplica.
- Ningún campo tiene límite (`min` ni `max`): To puede quedar después de `me.today`, y From no tiene límite hacia atrás. Son un filtro, no un registro (Assume nothing).
- **El último rango válido se conserva:**
  - al reabrir el selector con Dates activo;
  - al pasar a otra vista y volver a Dates, mientras el selector siga en pantalla.
- Ese rango vive solo en memoria: no se guarda en el historial, en la dirección ni en el dispositivo. Al salir de la pantalla, Dates vuelve a empezar en el mes actual.
- Un rango de Dates nunca cambia solo al cambiar el día. Si el día cambia antes de elegir Dates por primera vez, Dates abre en el mes del nuevo día.

### Pendiente para la parte que monta el selector

- **El rango inutilizable.** sales-summary.md trata hoy un rango de Dates inutilizable como `unusable`: no manda la consulta y no muestra nada. Con este componente, el rango aplicado sigue siendo siempre el último válido. La parte que monte el selector reconcilia las dos reglas, y manda la de acá.
- **Un solo selector vivo.** Esa parte monta exactamente un `SalesViewSelector` y lo mantiene montado; si se vuelve a montar, Dates vuelve al mes actual.
- **Recorrido y exclusiones.** Esa parte agrega las entradas de WalkState de la Sheet de View abierta y de Dates con un rango invertido, mide a 320 px el valor con la cuenta, y borra de `web/scripts/docs/front-exclude/` los archivos de `salesViews.ts`, `SalesViewSelector.tsx` y `SalesDatesFields.tsx`.

## Textos

Todo texto sale del Copy module (`web/src/copy/locales/*/sales.json`), en inglés y con `en-XA`, con las claves de la tabla del Tech Writer:
- `sales:view.*`: `label` ("View", que también titula la Sheet), `today`, `week`, `month`, `dates`, `unpaid` y `withCount` ("{name} · {count}");
- `sales:viewSheet.<kind>.description`: "Sales dated today", "Monday to Sunday of this week", "The current calendar month", "A range you choose" y "Sales not paid in full, today only";
- `sales:dates.*`: `from` ("From"), `to` ("To"), `groupAccessibleName` ("Date range") y `startAfterEnd` ("The start date is after the end date. Showing the previous range.").

No hay claves propias para el título de la Sheet, su "Close", la marca de la opción activa ni el nombre accesible del campo: los dan los componentes compartidos. La clave `sales:dates` ("Dates") de las pestañas sigue como estaba.

## Dibujo

La referencia es `docs/product/design-system/pantallas/PedidosVista.dc.html` y su versión oscura `PedidosVistaOscuro.dc.html`, sin el campo de búsqueda, los grupos ni el pie "Editar esta vista" / "Crear vista" (aceptado por el dueño). Sus filas del registro de pantallas no tienen ruta, así que no se capturan hasta que una pantalla monte el selector.

- La decisión 1 del dueño (Design 1: A) fija que los campos de Dates van debajo del campo View, solo con Dates activo, sin botón para confirmar, y que la Sheet es una lista simple. Si el dibujo los muestra en otro lado, gana esta definición (Drawing as guide).
- La decisión 2 del dueño (Drawing 1: accept) fija el título "View" en lugar de "Elegir vista".
- Diferencias con el dibujo que se le pasaron al dueño: el campo no tiene el ícono verde a la izquierda; el nombre y la cuenta van en un solo texto de valor, con solo la cifra en Tabular figures; las líneas no tienen el cuadro de ícono de 36 px y miden 44 px o más, creciendo con su texto, en lugar de 60 px.
- Los campos de Dates y el mensaje de rango invertido no tienen dibujo aprobado: se construyeron con los estilos propios del producto.

Esta parte no toca ninguna Screen image, porque ninguna pantalla muestra los componentes.

## Fuera de alcance

- El campo de búsqueda, los grupos y el pie del dibujo.
- Montar el selector o los campos de Dates en una pantalla, y reemplazar las pestañas de período.
- Filtrar la lectura de ventas por estado de pago.
- El pulido de la computadora.
- Cualquier cambio en el bloque "Owed to you" de Home o en Customers.

## Métricas

Cada criterio se mide con tests de vitest y Testing Library, por rol y nombre, con `me.today` lejos de la fecha del sistema (fake timers), todos en verde en el Gate.

1. **Criterio 1, la etiqueta** (`SalesViewSelector.test.tsx`):
   - sin cuenta, el nombre solo, sin ningún dígito ni símbolo de moneda;
   - con cuenta 12, el nombre y la cuenta;
   - con 0, el nombre y el 0.
2. **Criterio 2, dos toques y campos usables:**
   - las cinco opciones, en orden;
   - elegir cada una informa su vista y su rango, y cierra la Sheet;
   - una línea sin cifras no tiene dígitos ni símbolo de moneda;
   - los totales con un Money format de 0 decimales y con uno de 2;
   - el texto de 16 px, el alto de 44 px, `min-width: 0` y la columna única por debajo de 900 px, leídos del CSS (`SalesDatesFields.css.test.ts`); el Mobile check los recorre cuando una pantalla los monte.
3. **Criterio 3, rangos desde `me.today`** (`salesViews.test.ts`): rangos literales de cada vista para un lunes, un domingo, 2026-12-31, 2027-01-01 y un fin de mes.
4. **Los campos de Dates** (`SalesDatesFields.test.tsx` y `SalesViewSelector.test.tsx`):
   - abren en el rango inicial y elegir Dates por primera vez informa el mes;
   - un rango válido se informa sin confirmar;
   - From posterior a To muestra el mensaje y no informa nada;
   - una fecha vacía no muestra mensaje y no informa nada;
   - reabrir, o volver desde otra vista, conserva el rango editado.
5. **El cambio de día:** montar no informa nada; volver a dibujar con el mismo `today` no informa nada; un `today` nuevo con Week informa una vez; con Dates no informa nada; antes de elegir Dates, Dates abre en el mes del nuevo día.
6. **Las vistas no son un Fixed set:** ninguna aparece en `fixedSets.ts` y la guarda de `choiceControls.ts` sigue en verde.

El resultado del trabajo en la pestaña se mide en la parte que monta el selector, no en esta. Incluye:
- cambiar de vista en dos toques sobre la lista real;
- los campos de Dates debajo del campo View;
- Unpaid mostrando solo las ventas no pagadas del todo.
