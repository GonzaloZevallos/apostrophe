---
status: draft
---
## Goal

Construir el selector "View" de la pestaña Sales y sus campos de Dates como componentes con sus propios tests, dibujados como en `PedidosVista.dc.html` y su versión oscura. Sirven a la vendedora que, desde el teléfono, quiere pasar en dos toques entre Today, Week, Month, Dates y Unpaid, y ver cuántas ventas hay sin desplazar ni sumar. Ninguna pantalla los monta en esta parte: `Ventas.tsx` conserva sus pestañas de período.

## Acceptance criteria

- El selector envuelve el `Selector` compartido y ofrece exactamente cinco opciones en este orden: Today, Week, Month, Dates y Unpaid, con Today por defecto.
- Ninguna de las cinco vistas se declara en `web/src/components/fixedSets.ts`, y la guarda de `choiceControls.ts` sigue en verde.
- Con un `me.today` dado, Today y Unpaid devuelven como `date_from` y `date_to` el día de hoy.
- Con un `me.today` dado, Week devuelve de lunes a domingo de la semana de hoy, probado con un `me.today` lunes, otro domingo y uno en un cambio de mes.
- Con un `me.today` dado, Month devuelve del primer al último día del mes de hoy.
- Ningún rango sale del reloj del navegador: los tests fijan `me.today` distinto de la fecha del sistema, y Today, Week, Month y Unpaid se recalculan cuando cambia `me.today`.
- La etiqueta muestra el nombre de la vista y, cuando se da una cuenta, la cuenta, 0 incluido. Nunca muestra las fechas, y sin cuenta no tiene ningún dígito ni símbolo de moneda.
- Las líneas de opción de la Sheet siguen el dibujo y los textos `sales:viewSheet.*`, con totales que vienen de `salesSums` por props. Una línea sin total no muestra dígitos, símbolo de moneda ni $0.
- El selector no lee la API ni decide el estado de pago de ninguna venta.
- Los campos From y To abren en el primer y el último día del mes de `me.today`, y elegir Dates por primera vez aplica ese rango enseguida.
- Un rango se aplica solo con las dos fechas válidas y From no posterior a To, y un solo día es válido.
- Con From posterior a To se ve el mensaje de `sales:dates.*`, sigue activo el último rango válido y nunca se devuelve un rango invertido.
- Una fecha vacía o incompleta no muestra mensaje y no se aplica.
- Reabrir con Dates activo, o volver a Dates desde otra vista mientras el selector sigue montado, conserva el último rango válido. Ese rango no se guarda en el historial, en la dirección ni en el dispositivo.
- Los campos tienen texto de 16 px o más y 44 px de alto o más, y no desbordan a 320 px ni con el texto al 130 %.
- Todo texto sale del Copy module, con las claves `sales:view.*`, `sales:dates.*` y `sales:viewSheet.*`.
- Ninguna pantalla importa los componentes nuevos.

## Out of scope

- El campo de búsqueda y los grupos del dibujo.
- Montar el selector en una pantalla o reemplazar las pestañas de período de `Ventas.tsx`.
- Filtrar la lectura de ventas por estado de pago.
- El pulido dedicado de la computadora.
- Cambios en el bloque "Owed to you" de Home o en Customers.

## Decisions

- Unpaid devuelve solo el rango de hoy. La parte que monte el selector filtra por `payment_state`: entran las ventas unpaid y part_paid, y no las de estado null.
  - Reason: el estado de pago lo decide solo `payment_state` (invariante 1), y Unpaid tiene que coincidir con Sales still owing y con el chip Part-paid.
- El selector recibe la cuenta y las cifras de cada vista ya calculadas con `salesSums`, y nunca lee la API.
  - Reason: así la parte se prueba sola y el selector nunca calcula cifras ni rangos por su cuenta.
- Elegir Dates por primera vez aplica enseguida el rango del mes actual.
  - Reason: Dates nunca queda sin rango, y la vendedora se ahorra un toque en el teléfono.
- El último rango válido de Dates se conserva solo en memoria mientras el selector sigue montado.
  - Reason: volver a Dates no le hace perder lo que tipeó, y nada queda guardado, igual que Products search.
- Los campos From y To no tienen límite de fechas.
  - Reason: son un filtro y no un registro, y un límite le serviría solo a algunos Businesses (Assume nothing).
- La etiqueta muestra la cuenta 0.
  - Reason: una lista vacía no tiene que parecer una lista que sigue cargando.
- Un rango de Dates no cambia solo al cambiar el día.
  - Reason: es el rango que eligió la vendedora, y que cambie sin que lo toque la sorprendería.

## Risks

- La parte que monte el selector tiene que reconciliar el estado `unusable` de sales-summary.md con la regla nueva del último rango válido.
- Si faltan las claves del Tech Writer (`sales:view.*`, `sales:dates.*`, `sales:viewSheet.*`), esta parte queda bloqueada.
- Tres puntos del dibujo no se pudieron confirmar en la entrevista: dónde van los campos de Dates, si hay un botón para confirmar y si cada línea muestra su rango. Cualquier diferencia con el dibujo va al dueño.

## Screens

Las pantallas salen de la etapa de diseño.

## Slices

### sales-view-selector-components

#### Acceptance criteria

- El selector ofrece Today, Week, Month, Dates y Unpaid en ese orden, con Today por defecto, y ninguna está en `fixedSets.ts`.
- Cada vista devuelve su `date_from` y su `date_to` calculados solo desde `me.today`, con semanas de lunes a domingo y el mes calendario.
- La etiqueta muestra el nombre y la cuenta cuando se da una (0 incluido), y sin cuenta no tiene ningún dígito ni símbolo de moneda.
- Las líneas de opción muestran los totales de `salesSums` cuando los reciben, y sin total no muestran ningún dígito ni símbolo de moneda.
- Los campos From y To abren en el mes actual y se aplican enseguida al elegir Dates.
- Con From posterior a To, los campos muestran el mensaje y conservan el último rango válido.
- Los campos conservan el último rango válido al reabrir o al volver desde otra vista.
- Los campos tienen texto de 16 px o más y 44 px de alto o más, sin desborde a 320 px ni con el texto al 130 %.
- Ninguna pantalla importa los componentes.

#### Risks

- dates-unusable-reconciliation
- tech-writer-copy-keys
- drawing-open-points