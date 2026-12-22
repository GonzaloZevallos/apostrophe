## Jobs

**Cuando** estoy armando una venta para un Customer que tiene un Customer type y el tipo todavía no se puede leer, o la lectura falló, **quiero** que New sale espere para cotizar y me diga por qué, y poder reintentar con solo volver a elegir el mismo Customer, **para** registrar la venta al precio que ese Customer paga de verdad, nunca a uno equivocado, y sin perder lo que ya armé. (#1420, recorte de la parte 1 de GH-871: la sirven el aviso de falla debajo de la fila de Customer, el reintento al volver a elegir el Customer y las filas pendientes de la Tabla de resultados de Products de la computadora. Afina el primer trabajo de BRIEF, "registrar un pedido en pocos toques con el total calculado con los precios de ese día": para un Customer con tipo, el precio de su tipo es parte de los precios de ese día. No es un trabajo nuevo).

**Cuando** elijo en New sale un Customer que tiene un Customer type y la lectura de los Customer types tarda o falla, **quiero** que la Sale in progress nunca cotice sus líneas como si no tuviera tipo, **para** registrar la venta sabiendo que cada línea tiene el precio que le corresponde al tipo de ese Customer. (Parte 1 de GH-871; su definición completa vive en sale-in-progress.md, "Lectura de Customer types").

## Qué es

Un **Customer type** es un grupo de Customers que define el vendedor (ver el glosario). En New sale, el precio de las líneas de un Customer con tipo depende de ese tipo, y el tipo sale de una lectura aparte, la de Customer types (`customerTypesQueryOptions`). Esta capacidad dice qué pasa en New sale mientras esa lectura todavía no respondió o falló, y cómo se reintenta. La base es de la parte 1 de GH-871 y está en sale-in-progress.md, "Lectura de Customer types": `customerViewOf`, las formas `typePending` y `failed` con su causa, las líneas en espera, sin total y sin Collect, y el interruptor Customer types apagado. Este archivo cuenta lo que entregó #1420: el aviso de falla, el reintento y las filas pendientes de la Tabla de resultados de Products de la computadora.

Donde sale-in-progress.md todavía dice que el aviso de falla y el reintento "lo construye #1420", o que el reintento corre "siempre que esa consulta está en error", rige este archivo. El aviso y el reintento ya están entregados, y el reintento sigue la regla de `typesReadNeedsRetry` de abajo. Las filas pendientes de la Tabla de resultados de Products de la computadora también las entregó #1420, aunque sale-in-progress.md se las atribuya a la parte 1 de GH-871.

Antes de #1420, tras la parte 1 de GH-871, un tipo pendiente o fallido ya no daba total ni Collect, pero nada le decía a la vendedora por qué. Volver a elegir el Customer no volvía a pedir la lectura, así que la única salida era cerrar New sale y perder la Sale in progress, que vive solo en memoria. Además, la Tabla de resultados de Products de la computadora seguía cotizando sus filas sin esperar el tipo, así que a un Customer con tipo se le podía mostrar y agregar un precio que no era el suyo.

Desde la parte 1 de GH-1750 la ruta `sale-new` monta `NewSaleSheetHost`, que dibuja `NuevaVentaSheet` por debajo de 900 px y `NewSaleRegister`, con la Tabla de resultados de Products, a ancho computadora. Esta capacidad se prueba con tests unitarios, de componente y a nivel de fetch; lo que falta ver en pantalla está en Diseño.

## Reglas

### Cuándo falla la lectura

- La función privada `typesReadFailure` de `web/src/sales/newSaleView.ts` es el único lugar que decide que la lectura falló para un tipo, y por qué:
  - sin datos, la causa de la lectura;
  - con datos asentados que no tienen el tipo, la causa de la lectura (`'network'` cuando falló por red una nueva lectura sobre datos viejos), o `'server'` si no tiene ninguna. Nunca se lee como "sin tipo";
  - si no, ninguna falla: el tipo está en los datos (datos viejos incluidos) o la respuesta todavía está en camino.
- La forma `failed` de `customerViewOf` y `typesReadNeedsRetry` leen las dos esa función, así que el reintento y el aviso nunca discrepan.

### Cuándo se reintenta

- `typesReadNeedsRetry(typeId, read)`, exportada desde `web/src/sales/newSaleView.ts`, es `typeId !== null && typesReadFailure(typeId, read) !== null`.
- Se reintenta cuando el Customer elegido tiene un Customer type y la lectura falló (por red, en pausa o por el servidor), o cuando ya asentó sin ese tipo.
- No se reintenta mientras la lectura está en curso, aunque haya datos viejos sin el tipo. Tampoco se reintenta para un Customer sin tipo ni para una venta sin cliente.
- `onChosen` del Anfitrión de New sale (`NewSaleSheetHost.tsx`) llama él mismo a `types.refetch({ cancelRefetch: false })`, justo después de guardar la elección, solo cuando se cumplen las tres condiciones:
  1. la consulta ya está habilitada, es decir, el Customer que estaba elegido tiene un tipo;
  2. el interruptor Customer types no está apagado;
  3. `typesReadNeedsRetry` lo pide para el tipo del Customer recién elegido.
- Corre aunque el id elegido ya sea el de la Sale in progress (Change y el mismo Customer en la Customer search). Nunca es un efecto atado al id, y no hay botón de reintento.
- La primera elección de un Customer con tipo la lee la propia consulta al habilitarse, sin pedido extra. Elegir de nuevo mientras una lectura está en curso no manda un segundo pedido.
- Mientras el reintento está en curso la forma es `typePending`: el aviso se va, los precios muestran la marca compacta de carga y no hay Collect. Si el reintento vuelve a fallar, el aviso vuelve en el mismo lugar. Si responde con el tipo, aparecen el precio del tipo y Collect, sin aviso de recotización.
- Reintentar nunca cambia la Sale in progress: líneas, cantidades, Gifts, Special prices, fecha, Shipping charged, Note y cómo se paga quedan como estaban.

### Aviso de falla

- `customerNoticeOf(customer, status)`, exportada desde `web/src/sales/newSaleView.ts`, es el único lugar que decide el aviso. Da la causa de una forma `failed` (`'network'` o `'server'`) solo cuando la lista de Products está en `ready` o `refreshing`, y `null` en cualquier otro caso. `refreshing` es una lista cargada que se vuelve a pedir tras un cambio de fecha, así que el aviso no parpadea.
- La Sheet de New sale (`NuevaVentaSheet.tsx`) dibuja lo que da `customerNoticeOf` justo debajo de la fila de Customer (`.nv-cliente`), arriba de la búsqueda y del filtro de categoría (`NuevaVentaProductos`). No hace ninguna comparación propia con `failed`.
- Para `'network'` dibuja SinConexion (el Offline notice); para `'server'`, ErrorGenerico. Los dos se usan tal como ya existen, con su Attention icon y su estilo, sin botón, sin texto nuevo y sin CSS nuevo.
- SinConexion no va envuelto en `div.aviso-sin-conexion`, así que la pantalla sigue teniendo un solo banner global.
- Nunca hay más de un aviso de falla a la vez en toda la Sheet de New sale.
- Elegir un Customer sin tipo, o No customer, saca el aviso. Con el interruptor Customer types apagado, la Sheet recibe la forma efectiva, así que no hay aviso.

### Cuando también falla la lista

- Mientras la lista de Products carga no hay aviso en la fila de Customer.
- Si la lectura de la lista falló (la de Products, la de Pricing settings o la de Stock), se muestra solo el aviso que la lista ya tiene, tal como está hoy, y el de la fila de Customer no se dibuja. Sin Products no se puede cotizar ni agregar nada, así que arreglar la lista es lo primero, y una misma causa (por ejemplo, sin conexión) nunca se dice dos veces.
- Solo cambia dónde se dibuja el aviso. La forma sigue siendo `failed`, los precios muestran la marca y no hay total ni Collect. `typesReadNeedsRetry` sigue rigiendo, así que volver a elegir el Customer reintenta aunque la lista esté fallida.
- La lista se recupera como ya lo hace, al reconectarse o al volver el foco. Si la lectura de Customer types sigue fallida, aparece entonces el aviso debajo de la fila de Customer.

### Tabla de resultados de Products de la computadora con el tipo desconocido

- `pricedRows` (`web/src/sales/productRows.ts`) y `ProductResultsTable.tsx` reciben `customerTypeId: number | null | 'pending'`. `'pending'` cubre las formas `namePending`, `typePending`, `failed` y `nameFailed` (`customerTypeIdOf`).
- Con `'pending'`, cada Product sin archivar sigue dando su fila, con su nombre y su Stock, y con `pricing` en `'pending'`. No se llama a `pricedDraftLines` ni a `rowPrices`.
- `ProductRow.pricing` es `PricedSaleLine['pricing'] | 'pending'`: `null` es No price, y `'pending'` significa que el tipo todavía no se conoce.
- `isAddable(row)`, exportada desde `productRows.ts`, es verdadera solo para una fila con precio. La tabla agrega cuando `isAddable(row)` o, con `addWhilePending`, cuando el precio es `'pending'`; esa misma condición gobierna Enter y el `ariaDisabled` de Add. Una fila No price nunca agrega.
- La celda de precio es una sola función con chequeo exhaustivo:
  - `null` muestra "No price";
  - `'pending'` muestra la marca compacta de carga (`Loading compacto`), sin ningún dígito ni símbolo de moneda, y nunca "No price";
  - una fila con precio muestra la cifra.
- Una lectura fallida se ve igual que una pendiente en las celdas de precio; la explicación es el aviso.
- Por defecto, sin `addWhilePending`, Enter no agrega nada y conserva el texto de búsqueda. Add no agrega nada, conserva su lugar y su etiqueta, y lleva `aria-disabled` con el estilo deshabilitado que ya existe en `Boton`, el mismo del Add de No price de #1034. No hay mensaje, sacudida ni otra respuesta.
- El New sale register pasa `addWhilePending`: ahí la fila se agrega y su línea muestra la marca de carga hasta que se conoce el tipo (ver `new-sale-register.md`, "Agregar con el Customer pendiente").

### Líneas que ya están en la venta

- Nunca se sacan. Sus cantidades, Gifts y Special prices se conservan.
- Cómo se ven sus precios con el tipo desconocido es de la parte 1 de GH-871 (sale-in-progress.md). En `typePending` y en `failed` por igual:
  - las líneas a List price, Bulk price o precio de tipo muestran la marca;
  - las de Gift o Special price conservan su precio;
  - no hay total ni Collect.

### Interruptor Customer types apagado

- Sin cambios respecto de la parte 1 de GH-871: un Customer con tipo se trata como sin tipo. No se espera la lectura, no hay marca, aviso ni reintento, las líneas van a List price y se ofrece Collect.

## Diseño

- Ninguno de estos estados se comparó con un dibujo aprobado: la posición del aviso, la prioridad del aviso de la lista cuando fallan las dos lecturas y la marca de carga en las celdas de precio, también en una fila que ahora se puede agregar. Están sin verificar, no fallados, y necesitan la aprobación del dueño (regla del 2026-12-03). Desde la parte 1 de GH-1750 quien vende ya puede verlos, y esa aprobación no está registrada: queda pendiente del dueño. El Add atenuado de una fila pendiente no se ve en New sale, que pasa `addWhilePending` (queda para la tabla sin la prop, y para una fila No price), así que no se pide aprobación para él. Cualquier diferencia que la dueña leería o haría distinto en el teléfono la decide el dueño, nunca un rol.
- En la computadora, el dibujo tiene dos columnas: la fila de Customer a la derecha, y la búsqueda y la categoría a la izquierda. El New sale register dibuja el aviso justo debajo de la línea del Customer, en el panel derecho; la comparación con el dibujo está sin decidir, y la decide el dueño.
- Observaciones de la recorrida final, sin bloqueo:
  - el aviso no dice que volver a elegir el Customer reintenta;
  - cuando el tipo de verdad ya no existe, el aviso no lleva a No customer ni a un Customer sin tipo;
  - sin `addWhilePending`, en la espera simple, el Add atenuado se explica solo con las marcas de carga; en New sale, que pasa la prop, la fila pendiente no queda atenuada.

## Fuera de esta capacidad

- Texto nuevo, un botón de reintento y cualquier aspecto nuevo para la celda de precio.
- Cambiar el aviso de falla de la lista de Products.
- Las filas de la vista del teléfono de New sale: lo que hacen con el tipo sin conocer está en `new-sale-register.md`, "Agregar con el Customer pendiente".

## Métricas

Cada caso tiene su test, que pasa en el Gate (vitest).

- En `newSaleView.test.ts`:
  - `typesReadNeedsRetry`:
    - sin tipo;
    - datos con el tipo;
    - datos viejos sin el tipo mientras se vuelve a pedir (sin reintento);
    - lectura en curso sin datos (sin reintento);
    - datos asentados sin el tipo;
    - error sin datos, por red y por el servidor;
    - en pausa;
    - datos sin el tipo con causa `'network'`;
    - coincide con la forma `failed` de `customerViewOf`.
  - `customerViewOf` con datos asentados sin el tipo y una nueva lectura fallida por red da `failed` con causa `'network'`.
  - `customerNoticeOf`: una tabla de estados de la lista por formas del Customer.
- En `productRows.test.ts`:
  - con `'pending'`, cada fila da `'pending'` y ninguna cifra de precio, sin Products archivados;
  - no se cotiza nada, así que un Bulk minimum mal formado no rompe;
  - nombre y Stock se conservan;
  - `isAddable` es falsa para No price y para una fila pendiente, y verdadera para una fila con precio.
- La parte 3 de GH-1687 cambió para New sale, que pasa `addWhilePending`, los casos de Add, de Enter y de líneas agregadas desde la tabla con el tipo desconocido; sin la prop, lo que sigue se sigue probando en `ProductResultsTable.test.tsx`.
- En `ProductResultsTable.test.tsx` con `'pending'`:
  - ningún "No price";
  - ningún dígito, símbolo de moneda ni palabra en las celdas de precio;
  - Enter no agrega nada y conserva el texto;
  - cada Add lleva `aria-disabled` y un clic no agrega nada.
- En la Sheet de New sale (`NuevaVentaSheet.row.test.tsx`):
  - el aviso va justo después de la fila de Customer y antes de la búsqueda, y hay uno solo;
  - mientras la lista carga no hay aviso;
  - con la lista fallida, la fila de Customer no agrega ninguno.
- En el Anfitrión de New sale, a nivel de fetch:
  - una lectura de Customer types fallida, por red y por el servidor, muestra SinConexion o ErrorGenerico debajo de la fila de Customer, sin Collect;
  - una lectura fallida, después Change y el mismo Customer: sale un segundo pedido de Customer types y después aparecen el precio del tipo y Collect;
  - una respuesta asentada sin el tipo muestra el aviso. Volver a elegir el mismo Customer manda un segundo pedido, y una respuesta con el tipo trae el precio del tipo y Collect. Si ese reintento falla por red, muestra SinConexion;
  - elegir un Customer con tipo mientras el primer pedido está en curso manda exactamente un pedido;
  - fallida para el Customer A con tipo, después No customer y después el Customer B con tipo: exactamente un pedido nuevo;
  - asentada sin el tipo, y el mismo Customer elegido dos veces mientras el reintento está retenido: un solo pedido nuevo, que al soltarse con el tipo trae el precio y Collect;
  - con el interruptor Customer types apagado, una lectura fallida no manda reintento, no muestra aviso y ofrece Collect;
  - Products y Customer types fallando juntos sin conexión: un solo SinConexion, el de la lista. Al recuperarse la lista, aparece el aviso debajo de la fila de Customer;
  - elegir un Customer sin tipo, o No customer, tras una lectura fallida saca el aviso.
- `offlineBannerSlot.test.tsx` sigue encontrando exactamente un `div.aviso-sin-conexion`.
- Conteos en cero:
  - filas de la tabla de la computadora con una cifra o "No price" mientras el tipo es desconocido;
  - líneas agregadas desde la tabla mientras el tipo es desconocido;
  - avisos de falla fuera de la forma `failed`;
  - botones de reintento;
  - efectos atados al id que vuelven a pedir la lectura;
  - pedidos extra de Customer types para un Customer cuya lectura está en curso;
  - cambios en la Sale in progress por un reintento;
  - cambios al aviso de falla de la lista;
  - claves del Copy module agregadas;
  - cambios a `front-exclude.json`.
- Avisos de falla a la vez en la Sheet de New sale: como máximo 1.
- Gate: tsc strict, oxlint y vitest pasan.
- Vara, sin juzgar:
  - ninguna venta de un Customer con tipo se registra a un precio que no es el de su tipo;
  - una lectura fallida siempre se explica con un solo aviso y se recupera con un solo cambio de Customer, sin perder la Sale in progress;
  - una venta normal no suma ningún toque ni ninguna lectura, y la venta entera sigue por debajo del minuto de sales.md, criterio 1.
- No hay medición de uso en la app.
