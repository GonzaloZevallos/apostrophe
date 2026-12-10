---
status: draft
---
## Goal
Cada cantidad de una Sale ya registrada se muestra con la Unit de su Product, escrita igual en cuatro superficies: el detalle de la Sale, las tarjetas de la lista de Sales, las filas de la cuenta del Customer y el texto del Sale bill ("1,25 kg", "2 L", "3 u"). Es para quien vende y para el Customer que recibe el Sale bill: ninguno de los dos tiene que adivinar qué se entregó cuando un Product no se mide en gramos. Aplica Assume nothing a lo ya registrado, y un Business en gramos se lee como hoy.

## Acceptance criteria
- Las lecturas de Sales (detalle, lista y cuenta del Customer) y sus schemas llevan `unit` en cada Sale line, con la Unit actual de su Product (TestClient). Las columnas siguen siendo `variety_id`.
- Una línea de un Product en `kilogram` con 125 centésimos se lee "1,25 kg" en el detalle de la Sale, en la tarjeta de la lista de Sales, en la fila de la cuenta del Customer y en el texto del Sale bill.
- Cada otra Unit se lee con su abreviatura y sus decimales a través de `formatQuantity(h, unit)`. Ninguna de las cuatro superficies arma un texto de cantidad de otra forma ni con una abreviatura literal.
- El texto de la cantidad de una línea en el Sale bill es igual al del detalle de la misma Sale (Testing Library, con una línea en `kilogram`).
- Una línea de un Archived product y una línea de Gift muestran la cantidad con su Unit. La marca de Gift y su $0 no cambian.
- Un Business en `gram` se lee como hoy: los textos de referencia del Sale bill y las e2e difieren solo en el espacio duro entre la cifra y la abreviatura.
- Fuera de la cantidad de cada línea, ninguna palabra del Sale bill cambia, incluido el sufijo "/g" del precio unitario mayorista.
- En el teléfono, en la tarjeta de Sales y en la fila de la cuenta, la cantidad y su Unit no se parten entre líneas, la fila sigue en una sola línea y cede el nombre del Product. No hay infractores nuevos del Mobile check.
- Ninguna de las cuatro superficies muestra una suma de cantidades. Si apareciera una, se lista por Unit con `QuantityByUnit`.
- Las e2e que usaban el texto viejo de la cantidad se migran en la misma tarea, sin volver a poner ningún elemento solo para un locator (D-69509906).

## Out of scope
- Cómo se ingresa una cantidad y la redacción de su rechazo por Unit.
- Elegir o bloquear la Unit de un Product.
- Mostrar la Unit en Stock, Products, Panel, Analysis o Catalog.
- El sufijo del precio unitario mayorista del Sale bill por Unit.
- Guardar la Unit en la Sale line.
- Cualquier otra palabra del Sale bill.

## Decisions
- Una línea muestra la Unit actual de su Product, leída al leer la Sale, y no se guarda en la Sale line.
  - Reason: el pedido lee `unit` desde el Product. Hoy la Unit no puede cambiar, y el caso de un Product con historial lo decide la parte que deje elegir la Unit.
- El espacio duro que pone `formatQuantity` también va en los gramos y en el texto plano del Sale bill, y no se lleva al dueño.
  - Reason: el invariante 4 manda que todo texto de cantidad salga de `formatQuantity`, y el espacio duro se lee igual que el común, así que según Drawing as guide no es un hallazgo.
- El sufijo "/g" del precio unitario mayorista del Sale bill no cambia en esta parte.
  - Reason: el pedido dice que ninguna otra palabra del Sale bill cambia. Hoy ningún Product está en otra Unit, y ese sufijo es de la parte de precios por Unit.
- En una fila angosta del teléfono cede el nombre del Product, nunca la cantidad, y la fila no se envuelve.
  - Reason: la cantidad es la cifra para la que existe este job, y lo pide Phone first. La etapa de diseño lo coteja con el dibujo, y si el dibujo cede de otra forma, va al dueño.

## Risks
Una línea en `kilogram` con Bulk price se leería "1,25 kg" con un precio unitario "/g" hasta la parte de precios por Unit. Hoy no se ve, porque todo Product está en `gram`.
Las e2e que buscan el texto viejo de la cantidad con espacio común pueden romperse si alguna queda sin migrar.
Una tarjeta o una fila de la cuenta que hoy no reserva lugar para la cantidad podría envolverse en el teléfono con una abreviatura más larga.

## Screens
Las pantallas tocadas (el detalle de la Sale, las tarjetas de la lista de Sales y las filas de la cuenta del Customer) salen de la etapa de diseño.

## Slices
### sale-line-unit-on-read
#### Acceptance criteria
- Las lecturas de Sales llevan `unit` en cada Sale line, y el detalle, las tarjetas de Sales, las filas de la cuenta y el texto del Sale bill escriben cada cantidad con `formatQuantity(h, unit)`, de modo que una línea en `kilogram` se lee "1,25 kg" en las cuatro.
- El texto de la cantidad del Sale bill es igual al del detalle. Un Business en `gram` se lee como hoy, salvo el espacio duro, y ninguna otra palabra del Sale bill cambia.
- En el teléfono, la cantidad y su Unit quedan en una sola línea y cede el nombre del Product, sin infractores nuevos del Mobile check.
- Las e2e afectadas se migran en la misma tarea (D-69509906).
#### Risks
- bulk-unit-price-suffix-stays-grams
- e2e-locators-on-quantity-text
- phone-row-wrap
