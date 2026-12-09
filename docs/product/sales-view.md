## Jobs

- **Cuando** abro mis ventas en el teléfono, **quiero** pasar en un par de toques entre hoy, esta semana, este mes, unas fechas que elijo o solo las ventas que siguen sin pagar, **para** encontrar las ventas que busco y ver cuántas son sin desplazar ni sumar. (GH-500 parte 4. Es el lado de Sales del trabajo del Brief "When I look at a day, a week or a month…" y amplía la historia de sales-summary.md con la vista Unpaid).

# Sales view

La vista de la pestaña Sales: qué ventas mira la vendedora. Hay cinco, en este orden:

1. Today, por defecto;
2. Week, de lunes a domingo;
3. Month, el mes calendario actual;
4. Dates, un rango que elige ella;
5. Unpaid, con el rango de hoy.

Se elige con el selector "View", un envoltorio del Selector compartido. Dates se completa con los campos From y To, que van debajo del campo View y se muestran solo mientras Dates es la vista activa.

**Estado de la entrega.** La parte 4 de GH-500 construye dos componentes con sus propios tests: el selector y los campos de Dates. Ninguna pantalla los importa todavía: `Ventas.tsx` conserva sus pestañas de período Today · Week · Month · Dates hasta la parte que monta el selector, así que nada de esto se puede alcanzar en la app. Los módulos nuevos pueden ir a `web/scripts/docs/front-exclude.json`, y la parte que los monte saca esas entradas (D-62e6dc23).

Antes del selector, la vendedora cambiaba de período con las pestañas. Desde #1020 veía en cada tarjeta el chip de pago (Paid / Unpaid / Part-paid), pero no podía reducir la lista a las ventas sin pagar. Para ver quién le debe iba al bloque "Owed to you" de Home o a Customers, que siguen siendo los lugares del Total owed, el Balance y Owing since. Unpaid es una forma de mirar ventas, no la herramienta de deudas.

## Criterios de éxito

1. **La etiqueta sola dice qué vista está activa.** Muestra el nombre de la vista y, cuando se da una cuenta, también la cuenta, 0 incluido. Antes de que haya cuenta no tiene ningún dígito ni símbolo de moneda.
2. **Cualquiera de las cinco vistas está a dos toques de la etiqueta** (abrir el campo y elegir). From y To tienen texto de 16 px o más y 44 px de alto o más, y no desbordan a 320 px ni con el texto al 130 %.
3. **Todo rango sale de `me.today`, nunca del reloj del navegador.** Incluye las semanas de lunes a domingo y el mes calendario. Un inicio posterior al fin muestra el mensaje del Tech Writer y ese rango nunca se aplica.

Se juzga primero en el teléfono. La computadora tiene el mismo comportamiento, sin pulido dedicado (Phone first).

## Comportamiento

### El selector

- Es un envoltorio del `Selector` compartido (`web/src/components/Selector.tsx`, selector.md).
- Las cinco vistas son un Growable set, por pedido del dueño, y no se declaran en `web/src/components/fixedSets.ts`. Las pestañas Today · Week · Month del Panel de Home son otro conjunto y siguen siendo un Fixed set.
- **La Sheet es una lista simple de una sola elección**, igual que la de cualquier Selector. Tocar cualquier opción, Dates incluida, la elige y cierra la lista. La Sheet no tiene campos de fecha ni botón para confirmar (decisión 1 del dueño, Design 1: A).
- Recibe `me.today` y devuelve la vista elegida (`today`, `week`, `month`, `dates`, `unpaid`) con su `date_from` y su `date_to`.
- Today, Week, Month y Unpaid se vuelven a calcular siempre desde el `me.today` actual. Nunca se construye un rango con el reloj del navegador (invariante 4).
- **Unpaid** devuelve el `date_from` y el `date_to` de hoy.
  - El selector nunca decide si una venta está sin pagar: eso lo decide solo `payment_state` (invariante 1).
  - La parte que lo monta filtra la lectura por estado de pago: entran las ventas no pagadas del todo, incluidas las pagadas en parte, igual que en Sales still owing.
  - Una venta con `payment_state` null no entra en Unpaid.
- **Las cifras no las busca el selector.** Recibe la cuenta y, para cada vista, las cifras ya calculadas con `salesSums` (sales-summary.md), o nada. No lee la API.
- **La etiqueta** muestra el nombre de la vista, y la cuenta cuando se da una, 0 incluido.
  - Nunca muestra las fechas.
  - Cómo se unen nombre y cuenta lo deciden el dibujo y los textos `sales:view.*`.
  - Sin cuenta, no tiene ningún dígito ni símbolo de moneda (invariante 5).
- **Las líneas de opción de la Sheet** siguen el dibujo y los textos `sales:viewSheet.*`, y sus totales salen de `salesSums`.
  - Una línea sin total todavía no muestra total, ni ningún dígito, símbolo de moneda o $0 en su lugar.
  - No se agrega nada que el dibujo no muestre.

### Los campos de Dates

- Son un componente aparte del selector: dos campos de fecha, From y To, con el estilo de campo del dibujo.
  - Tienen texto de 16 px o más y 44 px de alto o más.
  - No desbordan a 320 px ni con el texto al 130 %.
- **Dónde van** (decisión 1 del dueño, Design 1: A): en la pestaña Sales, debajo del campo View, y solo mientras Dates es la vista activa. Con otra vista no se muestran. Así el rango queda a la vista sin reabrir la Sheet. En esta parte ninguna pantalla los ubica: lo hace la parte que monta el selector.
- Abren en el primer y el último día del mes actual, tomados de `me.today`.
- Elegir Dates por primera vez aplica ese rango del mes enseguida, así que Dates nunca se devuelve sin un `date_from` y un `date_to` válidos.
- **No hay botón para confirmar.** Un rango se aplica solo en cuanto las dos fechas son válidas y From no es posterior a To. Un solo día (From igual a To) es válido.
- Mientras From es posterior a To:
  - se ve el mensaje del Tech Writer (`sales:dates.*`);
  - sigue activo el último rango válido;
  - el selector nunca devuelve un rango invertido ni a medio editar.
- Una fecha vacía o incompleta cuenta como todavía no válida. No muestra mensaje propio y no se aplica.
- Ningún campo tiene límite: To puede quedar después de `me.today`, y From no tiene límite hacia atrás. Son un filtro, no un registro (Assume nothing).
- **El último rango válido se conserva:**
  - al reabrir el selector con Dates activo;
  - al pasar a otra vista y volver a Dates, mientras el selector siga en pantalla.
- Ese rango vive solo en memoria: no se guarda en el historial, en la dirección ni en el dispositivo. Al salir de la pantalla, Dates vuelve a empezar en el mes actual.
- Un rango de Dates nunca cambia solo al cambiar el día.

### Pendiente para la parte que monta el selector

- **El rango inutilizable.** sales-summary.md trata hoy un rango de Dates inutilizable como `unusable`: no manda la consulta y no muestra nada. Con este componente, el rango aplicado sigue siendo siempre el último válido. La parte que monte el selector reconcilia las dos reglas, y manda la de acá.
- **Dónde van los campos.** Esa parte también ubica los campos de Dates debajo del campo View, solo con Dates activo.

## Textos

Todo texto sale del Copy module, en inglés y con `en-XA`, con las claves de la tabla del Tech Writer de esta tarea:
- `sales:view.*`: la etiqueta "View", el nombre de cada vista y la etiqueta con cuenta;
- `sales:viewSheet.*`: el título de la Sheet y las líneas de opción;
- `sales:dates.*`: From, To y el mensaje de inicio posterior al fin.

Quien construye no inventa la redacción. Si la tabla no está al construir, se informa el bloqueo.

## Dibujo

La referencia es `docs/product/design-system/pantallas/PedidosVista.dc.html` y su versión oscura `PedidosVistaOscuro.dc.html`, sin el campo de búsqueda ni los grupos (aceptado por el dueño).

La decisión 1 del dueño (Design 1: A) fija que los campos de Dates van debajo del campo View, solo con Dates activo, sin botón para confirmar, y que la Sheet es una lista simple. Si el dibujo los muestra en otro lado, gana esta definición (Drawing as guide).

Queda un solo punto que se hace como esté dibujado: si cada línea de opción muestra su rango. Cualquier otra diferencia con el dibujo va al dueño.

Esta parte no toca ninguna Screen image, porque ninguna pantalla muestra los componentes.

## Fuera de alcance

- El campo de búsqueda y los grupos del dibujo.
- Montar el selector o los campos de Dates en una pantalla, y reemplazar las pestañas de período.
- Filtrar la lectura de ventas por estado de pago.
- El pulido de la computadora.
- Cualquier cambio en el bloque "Owed to you" de Home o en Customers.

## Métricas

Cada criterio se mide con tests de vitest y Testing Library, por rol y nombre, todos en verde en el Gate.

1. **Criterio 1, la etiqueta:**
   - sin cuenta, el nombre solo, sin ningún dígito ni símbolo de moneda;
   - con cuenta, el nombre y la cuenta;
   - con 0, el nombre y el 0.
2. **Criterio 2, dos toques y campos usables:**
   - las cinco opciones, en orden;
   - abrir el campo y elegir cualquiera, Dates incluida, lleva dos toques y cierra la Sheet;
   - la Sheet no tiene campos de fecha ni botón para confirmar;
   - una línea sin total no tiene dígitos ni símbolo de moneda;
   - el tamaño de texto y el alto mínimos de From y To los controla el Mobile check cuando una pantalla los monte.
3. **Criterio 3, rangos desde `me.today`:**
   - `date_from` y `date_to` de Today, Week, Month, Dates y Unpaid para un `me.today` dado;
   - la semana de lunes a domingo probada con un `me.today` lunes y otro domingo, y el mes en un cambio de mes;
   - en los tests, `me.today` difiere de la fecha del sistema, así que ningún rango sale del reloj.
4. **Los campos de Dates:**
   - abren en el mes actual y elegir Dates lo aplica enseguida;
   - un rango válido, también de un solo día, se aplica sin confirmar;
   - From posterior a To muestra el mensaje y conserva el último rango válido;
   - una fecha vacía no muestra mensaje y no se aplica;
   - reabrir, o volver desde otra vista, conserva el último rango válido.
5. **Las vistas no son un Fixed set:** ninguna aparece en `fixedSets.ts` y la guarda de `choiceControls.ts` sigue en verde.

El resultado del trabajo en la pestaña se mide en la parte que monta el selector, no en esta. Incluye:
- cambiar de vista en dos toques sobre la lista real;
- los campos de Dates debajo del campo View;
- Unpaid mostrando solo las ventas no pagadas del todo.
