## Jobs

- **Cuando** agrego un Product a una Sale que registro en el teléfono, **quiero** fijar su cantidad en la Unit propia de ese Product, tocando − / + o tipeando (1,25 kg, 3 u, 250 ml), **para** que la cantidad quede bien a la primera y la Sale siga llevando menos de un minuto. (Parte 3 de GH-1517: construye el control compartido `QuantityField` y su hook `useDeferredBlur` sin montarlos. Sirve a "Assume nothing", porque la Unit y sus decimales salen siempre del Product y un Product sin Unit da un campo de solo lectura, nunca gramos).
- **Cuando** entrego un pedido y lo registro en el teléfono, **quiero** tipear o mover la cantidad de cada línea en la Unit propia de su Product (unidades, kg, litros, gramos…) y ver el Stock que queda en esa misma Unit, **para** que el total salga de una cantidad en la que el Product de verdad se puede vender y nunca leer gramos en algo que no vendo por gramo. (Parte 4 de GH-1517, GH-1527 parte 2: monta el `QuantityField` en la fila de línea de la Sheet de New sale y pasa la pista de stock a la Unit del Product. Afina el primer trabajo del BRIEF, "una venta se registra desde el teléfono en menos de un minuto", y no agrega pasos. Sirve a "Assume nothing". Ninguna vendedora lo ve hasta el flip de GH-496, porque la Sheet de New sale no tiene ruta). Criterios de éxito propios:
  1. Una cantidad que la Unit no admite (2,5 en `unit`), un 0 o un campo vacío nunca llegan al total, y Save y Collect quedan bloqueados. Mientras se tipea, la fila muestra solo la marca No price; al salir del campo, exactamente una oración de rechazo con el Attention icon, nunca dos. El detalle de línea muestra la misma oración cuando la muestra la fila.
  2. Una cantidad que la Unit admite (1,25 en `kilogram`) se cotiza en el acto, y − / + la mueven de a 1.
  3. La pista de stock se lee en la abreviatura de la Unit del Product ("1,25 kg") y conserva el signo de un Stock negativo. Sin Unit, con una Unit distinta o con una respuesta de stock ilegible no hay pista, nunca una cifra en gramos supuesta, y la Sheet sigue funcionando.
  4. Una línea sin precio en la fecha de la Sale solo se puede bajar, y vuelve a ser editable en su cantidad actual cuando la fecha vuelve a un día con precio.
  5. En el teléfono, un nombre largo nunca saca el campo de la fila ni corta la cifra tipeada: el nombre se parte en todas las líneas que necesite y nunca se corta (decisión 1: A del dueño en GH-1575), y el nombre, el precio y el campo se leen en ese orden.

# Quantity field

## Qué es

El **Quantity field** (`QuantityField`, en `web/src/components/`) es el único control compartido para tipear o mover con − / + la cantidad de un Product en su propia Unit. Las reglas de lectura, pasos, rechazos y tope de dígitos, y el propio componente, viven en quantity.md ("Helpers de un campo de cantidad (front)" y "QuantityField (front)"). Este archivo no las repite: dice dónde está montado y qué decide cada lugar que lo monta.

## Dónde está montado

- **Fila de línea de la lista de Products de la Sheet de New sale** (`web/src/screens/ventas/NuevaVentaProductos.tsx`, desde la parte 4 de GH-1517). Reemplaza al grupo hecho a mano de − / +, a la cantidad de solo lectura y al lugar vacío del paso; `lineStepOf` ya no existe. La Sheet de New sale sigue sin ruta hasta el flip de GH-496, y la ruta en vivo sale-new conserva `NuevaVenta.tsx`, que no cambia.
- La Stock entry y el Opening stock del Onboarding (#1515), y el retiro y el umbral (#1516), todavía no lo montan. `web/scripts/docs/front-exclude.json` conserva la entrada de `QuantityField` hasta que lo monte una pantalla con ruta (D-62e6dc23).

## Fila de línea de New sale

### Props

- `unit` es la Unit del Product de la línea, o null cuando el Product ya no se ofrece. `productName` es el nombre de la línea, `text` es `quantityText` y `checked` es `quantityChecked`.
- El piso es `positive`, `readOnly` es false y no hay `enterKeyHint`.
- Los nombres de los pasos son los textos que ya existen para bajar y subir la cantidad de un Product (`productDecrease`, `productIncrease`).
- Cada cambio llega al borrador como `writeQuantity(productId, text, checked)`.

### Pasos

- − / + mueven la cantidad de a 1, con los pasos que permite `stepQuantity`.
- Con el piso `positive`, un paso solo se permite si su resultado es mayor que 0: en 1, − queda desactivado. El − de la fila nunca saca una línea; sacar una línea es solo del detalle de línea (Remove line), y la fila no tiene botón para eso. Esto rige sobre lo que diga sale-in-progress.md ("Pasos") de "−" desde 1 sacando la línea.
- La cantidad se tipea en la propia fila. Esto rige sobre lo que diga sale-in-progress.md de que la lista todavía no toma una cantidad tipeada.

### Rechazada antes que solo-bajar

- Primero se decide si la línea está rechazada, es decir, si está en la lectura de líneas rechazadas, y por qué causa: texto rechazado (la Unit se conoce) o Product que ya no se ofrece (Unit null). Una línea rechazada nunca es solo-bajar: sigue siendo tipeable, con los pasos que permite `stepQuantity`.
- `decreaseOnly` vale `!refused && pricing.kind === 'priced' && linePricing === null`. Se deriva en cada render y nunca se guarda en el borrador.
- Una línea solo-bajar (sin precio en la fecha de la Sale) se puede bajar con − hasta 1. En 1, − queda desactivado; el lugar del + queda vacío y la cifra no se tipea. Cuando la fecha vuelve a un día con precio, la línea vuelve a ser editable en su cantidad actual, sin rechazo y cotizada.

### Rechazos y marcas

- Se rechazan una cantidad que la Unit no admite (2,5 en `unit`), un 0, un campo vacío y un texto ilegible. El rechazo nunca suma al total, y Save y Collect quedan bloqueados.
- La marca No price (Attention icon + "No price", ícono y texto en línea) aparece en una línea con texto rechazado desde la primera tecla, en una línea sin precio y en una línea cuyo Product ya no se ofrece una vez que las lecturas están listas; antes de eso, esta última muestra la marca de carga.
- La oración de rechazo de la cantidad la dibuja solo el `QuantityField`, y recién al salir del campo: una sola vez, aunque después se toque la búsqueda, se tipee y se borre.
- La FieldRefusal propia de la fila dibuja solo la oración del Product que ya no se ofrece (`lineProductGone`, con Unit null), y solo con `status` en `ready`.
- El 0 nunca significa "sacar la línea".
- El detalle de línea arranca con la cantidad marcada como tocada cuando la línea ya está chequeada (`useState(() => line.quantityChecked)`). Así muestra la misma oración de rechazo al abrirse exactamente cuando la muestra la fila, una sola vez; sin blur, ninguna. El detalle muestra el nombre completo del Product, sin recortar.

### Pista de stock

- Las filas de línea, de Most sold y de búsqueda muestran el Stock del Product en la abreviatura de su Unit ("1,25 kg"), escrito con `formatQuantity` de `format/quantity`. Un Stock negativo conserva el signo. Esto rige sobre el "{stock} in stock" sin Unit que todavía describe sale-in-progress.md ("Filas").
- La lectura de stock se mapea por Product a `{quantity, unit}`.
- No hay pista cuando falta la fila de stock, cuando el Product no tiene Unit, cuando la Unit de la fila no es la del Product o cuando la respuesta de stock no se puede leer. Nunca se convierte entre Units ni se supone gram, y la Sheet sigue funcionando.
- Son dos casos distintos: una Unit que no coincide da una fila sin pista, y una respuesta ilegible (una cantidad que el front no puede leer exacta o una Unit desconocida) hace fallar la lectura de Stock (ver la entrada Unit de `CONTEXT.md`, no se repite acá), así que ninguna fila muestra pista. En los dos casos la Sheet agrega, cotiza y guarda líneas igual.
- La pista es solo información: una cantidad por encima del Stock (5 kg contra "1,25 kg") se cotiza y se guarda normalmente, sin color de aviso ni rechazo (Stock puede quedar negativo). Un aviso de cantidad por encima del Stock sería otra capacidad.

### Disposición

- El orden del DOM es nombre, precio y campo.
- En la fila de línea, el nombre se parte en todas las líneas que necesite y nunca se corta: no hay puntos suspensivos, ni `nowrap`, ni `overflow: hidden`, ni `line-clamp` sobre el nombre ni sobre el título del detalle (decisión 1: A del dueño en GH-1575). El precio va debajo del nombre. Las filas de Most sold y de búsqueda conservan el precio al costado y su corte de siempre.
- La fila se puede partir: cuando no hay lugar (un nombre largo o un precio de 9 cifras), el bloque de nombre y precio pasa a su propia línea arriba del campo, que queda al final.
- El campo queda al final de la fila, centrado en vertical, sin estirarse.
- Un nombre de 60 caracteres en `kilogram` queda entero, nunca saca el campo de la fila ni corta el valor tipeado; la fila crece en alto.
- El área de nombre y precio es un solo botón de al menos 44 px de alto que abre el detalle de línea. No hay control nuevo ni toque de más.

## A cargo del flip de GH-496

- El WalkState del rechazo de la fila de línea.
- El chequeo en el teléfono, antes de que la Sheet salga: a 360 px un nombre de 12 caracteres con un precio de 6 cifras comparte la línea con el campo; a 320 px sigue en una línea; a 246 px la fila se parte y el campo queda al final; un precio de 9 cifras nunca pisa el campo; un nombre de 60 caracteres queda entero y no hay scroll lateral. Las cifras largas quedan enteras.
- El dibujo `NuevaVentaProductos.dc.html` muestra la fila de línea con una cifra de solo lectura y el precio en su propia columna a la derecha. El campo tipeado con sufijo de Unit lo pide el producto; el precio debajo del nombre es una diferencia con el dibujo que decide el dueño. El campo tipeado, la marca No price, la oración de rechazo y el detalle de línea no están dibujados y necesitan la aprobación del dueño antes del flip. Esta parte no declara coincidencia con el dibujo en el teléfono, y su Design capture se informa "not compared", nunca como un pase. No tiene Screen image.

## Fuera de esta capacidad

- La ruta de la Sheet de New sale y cualquier cambio a `NuevaVenta.tsx` (flip de GH-496).
- Un aviso de cantidad por encima del Stock.
- Un botón para sacar una línea desde la fila.
- Convertir cantidades entre Units, o cualquier gram por defecto.
- Las claves del Copy module: esta parte reutiliza las que ya existen.
- Los localizadores de e2e: hoy ninguno usa `nv-productos`. Si aparece uno, se migra en la misma tarea y el elemento nunca se vuelve a poner (D-69509906).
