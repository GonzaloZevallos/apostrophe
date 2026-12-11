## Jobs

**Cuando** estoy armando una venta para un Customer que tiene un Customer type y el tipo todavía no se puede leer, o la lectura falló, **quiero** que New sale espere para cotizar y me diga por qué, y poder reintentar con solo volver a elegir el mismo Customer, **para** registrar la venta al precio que ese Customer paga de verdad, nunca a uno equivocado, y sin perder lo que ya armé. (#1420, recorte de la parte 1 de GH-871: la sirven el aviso de falla debajo de la fila de Customer, el reintento al volver a elegir el Customer y las filas pendientes de la Tabla de resultados de Products de la computadora. Afina el primer trabajo de BRIEF, "registrar un pedido en pocos toques con el total calculado con los precios de ese día": para un Customer con tipo, el precio de su tipo es parte de los precios de ese día. No es un trabajo nuevo, y ninguna vendedora lo ve hasta el flip de GH-496).

**Cuando** elijo en New sale un Customer que tiene un Customer type y la lectura de los Customer types tarda o falla, **quiero** que la Sale in progress nunca cotice sus líneas como si no tuviera tipo, **para** registrar la venta sabiendo que cada línea tiene el precio que le corresponde al tipo de ese Customer. (Parte 1 de GH-871; su definición completa vive en sale-in-progress.md, "Lectura de Customer types").

## Qué es

Un **Customer type** es un grupo de Customers que define el vendedor (ver el glosario). En New sale, el precio de las líneas de un Customer con tipo depende de ese tipo, y el tipo sale de una lectura aparte, la de Customer types (`customerTypesQueryOptions`). Esta capacidad dice qué pasa en New sale mientras esa lectura todavía no respondió o falló, y cómo se reintenta. La base (`customerViewOf`, las formas `typePending` y `failed` con su causa, las líneas en espera, sin total y sin Collect, y el interruptor Customer types apagado) es de la parte 1 de GH-871 y está en sale-in-progress.md, "Lectura de Customer types". Este archivo agrega lo que entrega #1420: el aviso de falla, el reintento y las filas pendientes de la Tabla de resultados de Products de la computadora.

Antes de #1420, tras la parte 1 de GH-871, un tipo pendiente o fallido ya no daba total ni Collect, pero nada le decía a la vendedora por qué. Volver a elegir el Customer no volvía a pedir la lectura, así que la única salida era cerrar New sale y perder la Sale in progress, que vive solo en memoria. Además, la Tabla de resultados de Products de la computadora seguía cotizando sus filas sin esperar el tipo, así que a un Customer con tipo se le podía mostrar y agregar un precio que no era el suyo.

Hasta el flip de GH-496 ninguna ruta monta el Anfitrión de New sale, la Sheet de New sale ni la Tabla de resultados de Products de la computadora: los tres figuran en `web/scripts/docs/front-exclude.json` (D-62e6dc23), y esta capacidad se prueba solo con tests unitarios, de componente y a nivel de fetch.

## Reglas

### Cuándo se reintenta

- `typesReadNeedsRetry(typeId, read)`, exportada desde `web/src/sales/newSaleView.ts`, es `typeId !== null && typesReadFailure(typeId, read) !== null`. Está construida sobre la misma función privada que da la forma `failed` de `customerViewOf`, así que el reintento y el aviso nunca discrepan.
- Se reintenta cuando el Customer elegido tiene un Customer type y la lectura falló (por red, en pausa o por el servidor), o cuando respondió y ya asentó sin ese tipo.
- No se reintenta mientras la primera lectura está en curso, aunque haya datos viejos sin el tipo. Tampoco se reintenta para un Customer sin tipo ni para una venta sin cliente.
- `onChosen` del Anfitrión de New sale (`NewSaleSheetHost.tsx`) llama él mismo a `types.refetch()` cuando `typesReadNeedsRetry` lo pide, aunque el id elegido ya sea el de la Sale in progress (Change y el mismo Customer en la Customer search). Nunca es un efecto atado al id. Es la única forma de reintentar: no hay botón de reintento.
- Mientras el reintento está en curso la forma es `typePending`: el aviso se va, los precios muestran la marca compacta de carga y no hay Collect. Si el reintento vuelve a fallar, el aviso vuelve en el mismo lugar. Si responde con el tipo, aparecen el precio del tipo y Collect, sin aviso de recotización.
- Reintentar nunca cambia la Sale in progress: líneas, cantidades, Gifts, Special prices, fecha, Shipping charged, Note y cómo se paga quedan como estaban.

### Aviso de falla

- Toda forma `failed` de la Sheet de New sale (`NuevaVentaSheet.tsx`) dibuja un solo aviso justo debajo de la fila de Customer, arriba de la búsqueda y del filtro de categoría, siempre que la lectura de la lista de Products haya cargado (ver "Cuando también falla la lista").
- Para la causa `'network'` es SinConexion (el Offline notice); para cualquier otra, ErrorGenerico. Los dos se usan tal como ya existen, con su Attention icon y su estilo, sin botón y sin texto nuevo.
- SinConexion no va envuelto en `div.aviso-sin-conexion`, así que la pantalla sigue teniendo un solo banner global.
- Nunca hay más de un aviso de falla a la vez en toda la Sheet de New sale.
- Elegir un Customer sin tipo, o No customer, saca el aviso.

### Cuando también falla la lista

- Si la lectura de la lista de Products falló (o todavía no cargó) al mismo tiempo que la de Customer types, se muestra solo el aviso que la lista ya tiene, tal como está hoy, y el aviso de la fila de Customer no se dibuja. Sin Products no se puede cotizar ni agregar nada, así que arreglar la lista es lo primero, y una misma causa (por ejemplo, sin conexión) nunca se dice dos veces.
- Lo decide un solo lugar puro en `web/src/sales/newSaleView.ts`, junto a `customerViewOf` y `saleBarState`, nunca una condición suelta en el componente.
- Solo cambia dónde se dibuja el aviso: la forma sigue siendo `failed`, los precios muestran la marca, no hay total ni Collect, y `typesReadNeedsRetry` sigue rigiendo (volver a elegir el Customer reintenta aunque la lista esté fallida).
- Cuando la lista se recupera (reconexión o vuelta del foco, como ya hace), si la lectura de Customer types sigue fallida aparece el aviso debajo de la fila de Customer.

### Tabla de resultados de Products de la computadora con el tipo desconocido

- `pricedRows` (`web/src/sales/productRows.ts`) y `ProductResultsTable.tsx` reciben `customerTypeId: number | null | 'pending'`. `'pending'` cubre las formas `typePending` y `failed` (`customerTypeIdOf`).
- Con `'pending'`, el `pricing` de cada fila es `'pending'` y no se llama a `pricedLineOf`.
- Cada fila muestra la marca compacta de carga (`Loading compacto`) en el lugar del precio: ningún dígito, ningún símbolo de moneda y nunca "No price". Una lectura fallida se ve igual que una pendiente en las celdas de precio; la explicación es el aviso.
- Enter no agrega nada. Add no agrega nada, se ve atenuado con el estilo deshabilitado que ya existe y lleva `aria-disabled`. No hay mensaje, sacudida ni otra respuesta.

### Líneas que ya están en la venta

- Nunca se sacan. Sus cantidades, Gifts y Special prices se conservan.
- Cómo se ven sus precios con el tipo desconocido es de la parte 1 de GH-871 (sale-in-progress.md): en `typePending` y en `failed` por igual, las líneas a List, Bulk o precio de tipo muestran la marca, las de Gift o Special price conservan su precio, y no hay total ni Collect.

### Interruptor Customer types apagado

- Sin cambios respecto de la parte 1 de GH-871: un Customer con tipo se trata como sin tipo. No se espera la lectura, no hay marca, aviso ni reintento, y las líneas van a List price.

## Diseño

- La posición del aviso, la prioridad del aviso de la lista cuando fallan las dos lecturas, la marca de carga en las celdas de precio y el Add atenuado no se compararon con ningún dibujo aprobado. Quedan sin verificar hasta el flip, y cualquier diferencia que la dueña leería o haría distinto en el teléfono la decide el dueño, nunca un rol.

## Fuera de esta capacidad

- Texto nuevo, un botón de reintento y cualquier aspecto nuevo para la celda de precio.
- Cambiar el aviso de falla de la lista de Products.
- Montar estas pantallas (el flip de GH-496).
- Las filas de la vista del teléfono de New sale (#1402, parte 1 de GH-871).

## Métricas

- En `newSaleView.test.ts`, `typesReadNeedsRetry`, cada caso con su test que pasa en el Gate (vitest): sin tipo; datos con el tipo; datos viejos sin el tipo mientras se vuelve a pedir (sin reintento); datos asentados sin el tipo; error; en pausa.
- En `productRows.test.ts`: con `'pending'`, cada fila da `'pending'` y ninguna cifra de precio.
- En `ProductResultsTable` con `'pending'`: ningún "No price"; ningún dígito ni símbolo de moneda en las celdas de precio; Enter y Add no agregan nada; Add lleva `aria-disabled`.
- En el Anfitrión de New sale, a nivel de fetch:
  - una lectura de Customer types fallida por red, y después por el servidor, muestra SinConexion o ErrorGenerico debajo de la fila de Customer, sin Collect;
  - una lectura fallida, después Change y el mismo Customer: sale un segundo pedido de Customer types y después aparecen el precio del tipo y Collect;
  - una respuesta asentada sin el tipo muestra el aviso; volver a elegir el mismo Customer manda un segundo pedido, y una respuesta con el tipo trae el precio del tipo y Collect;
  - elegir un Customer con tipo mientras el primer pedido está en curso manda exactamente un pedido de Customer types;
  - Products y Customer types fallando juntos sin conexión: exactamente un SinConexion, el de la lista; al recuperarse la lista, aparece el aviso debajo de la fila de Customer.
- `offlineBannerSlot.test.tsx` sigue encontrando exactamente un `div.aviso-sin-conexion`.
- Filas de la tabla de la computadora con una cifra o "No price" con el tipo desconocido: 0. Líneas agregadas desde la tabla con el tipo desconocido: 0. Avisos de falla fuera de la forma `failed`: 0. Avisos de falla a la vez en la Sheet de New sale: como máximo 1. Botones de reintento: 0. Efectos atados al id que vuelven a pedir la lectura: 0. Pedidos extra de Customer types para un Customer cuya primera lectura está en curso: 0. Cambios en la Sale in progress por un reintento: 0. Cambios al aviso de falla de la lista: 0. Claves del Copy module agregadas: 0. Cambios a `front-exclude.json`: 0.
- Gate: tsc strict, oxlint y vitest pasan.
- Vara, que se juzga cuando el flip la monte: ninguna venta de un Customer con tipo se registra a un precio que no es el de su tipo; una lectura fallida siempre se explica con un solo aviso y se recupera con un solo cambio de Customer, sin perder la Sale in progress; una venta normal no suma ningún toque ni ninguna lectura, y la venta entera sigue por debajo del minuto de sales.md, criterio 1. No hay medición de uso en la app hasta el flip de GH-496.
