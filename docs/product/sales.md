## Jobs

**Cuando** entrego un pedido (una o varios productos, quizás con envío, pagado en el momento o dejado debiendo), **quiero** registrarlo en pocos toques (productos, gramos, quién se lo llevó, cómo pagó) con cada línea cotizada con los **Current price**s de ese día y el precio guardado en la línea, **para** no cotizar nunca de memoria, que un cambio de precio posterior nunca reescriba lo que cobré, y que nada de lo que quedó debiendo se pierda ni caiga en la persona equivocada.

**Cuando** un cliente pide por Telegram o WhatsApp y se lo estoy entregando, **quiero** cargar el pedido en el teléfono en pocos toques (productos, gramos, quién se lo lleva, cómo pagó) y ver cómo se actualizan mientras escribo el precio, la regla y el total de cada línea, y el total de la venta, **para** confirmarle el total al cliente en el chat, no cotizar nunca de memoria y no tener que rehacer nunca una venta después de guardarla.

**Cuando** estoy entregando un pedido con el teléfono, en medio del chat con el cliente por Telegram o WhatsApp y muchas veces con una sola mano libre, **quiero** completar y guardar la venta con el pulgar, con cada campo entero y legible, el total y "Save sale" siempre a mano, y el teclado sin tapar nunca lo que estoy escribiendo, **para** confirmar el total en el chat y volver con el cliente en menos de un minuto, sin hacer zoom, sin tocar mal, sin perder el pedido y sin rehacer la venta. (Afina las dos historias anteriores para el teléfono; no es un trabajo nuevo).

**Cuando** agrego una línea a una venta en el teléfono, **quiero** encontrar y elegir el producto correcto de una lista en la que puedo buscar, sin perder la venta que estoy cargando, **para** registrar el pedido en pocos toques y que la línea siga cotizada con el **Current price** de ese día, nunca de memoria. (Afina las historias de registro para el campo de producto de cada línea; vale para todo negocio, tenga los productos que tenga. Lo sirve el **Selector**, selector.md).

**Cuando** un cliente me paga, con una venta o a cuenta de una deuda, **quiero** decir cómo me pagó con el mismo control que uso para cualquier elección que puede crecer, **para** registrar el medio a propósito y nunca por un valor que quedó de antes; y cuando los Payment methods pasen a ser mi propia lista, registrar un pago se tiene que sentir igual. (Parte 5 de GH-581: acá lo sirve el campo "Payment method" bajo Paid en New sale; en Record payment, payments.md).

**Cuando** un cliente me paga, en la venta o más tarde, **quiero** registrar cómo me pagó con los medios que mi negocio de verdad acepta, nombrados a mi manera, **para** que cada pago me diga después cómo me llegó la plata, sin que la app decida por mí que la plata es efectivo o transferencia. (Parte 24 de GH-318: la lista vive en payment-methods.md; acá la sirve el campo "Payment method" bajo Paid en New sale).

**Cuando** configuro cómo cotiza mi negocio, registro el precio de un producto o entrego un pedido, **quiero** que la app use solo las **Pricing rule**s que tiene mi negocio (un **Bulk price** si vendo por volumen, y un **VIP price** que fijo por producto si tengo clientes VIP), **para** cobrarle a cada cliente exactamente lo que quiero cobrarle sin tipear un **Special price** a mano, sin ver campos que no me aplican y sin que a nadie le cambie el precio por sorpresa. (Afina la primera historia; no es un trabajo nuevo. Definido en pricing-settings.md).

**Cuando** registro una venta para un cliente que pertenece a uno de mis grupos de clientes, **quiero** que cada línea se cotice al precio que fijé para ese grupo y ese producto, **para** cobrarle a cada grupo su propio precio sin tipearlo ni sacarlo de memoria. (Parte customer-type prices de GH-318: lo sirve acá la cotización por **Customer-type price**; los precios se guardan en pricing-settings.md).

**Cuando** un cliente se lleva varios Products en una sola Sale y juntos llegan al **Bulk minimum**, **quiero** que cada línea cuyo Product tiene un Bulk price lo tome por su cuenta, **para** cobrar el precio por volumen que el cliente se ganó sin sacarlo de memoria ni partir la Sale. (Parte 1 de GH-1329, por la decisión del dueño del 2026-12-08: el Bulk minimum lo alcanza la venta entera, no cada línea. Afina la primera historia, "no cotizar nunca de memoria"; acá la sirven la **Bulk basis** del dominio y la vista previa de New sale. La regla está en docs/adr/20261208-the-bulk-minimum-is-reached-by-the-whole-sale.md).

**Cuando** quiero revisar lo que vendí hoy, esta semana o este mes, **quiero** ver las ventas de ese período con su total y su cantidad, **para** saber cómo viene la cosa entre pedido y pedido y encontrar una venta puntual para corregirla.

**Cuando** reviso entre pedidos lo que vendí hoy, esta semana o este mes, **quiero** cambiar de período y abrir una venta en el teléfono sin tocar mal y sin una pantalla en blanco mientras carga, **para** encontrar la venta a corregir y asignarle su cliente o anularla (Void) en pocos toques. (Afina la historia anterior y el criterio 11 para el teléfono; corregir una venta sigue siendo exactamente esas dos cosas).

**Cuando** veo que una Sale registrada está mal o nunca pasó (el Customer equivocado, cargada dos veces, el comprador se echó atrás), **quiero** anularla desde el detalle de la venta en un solo paso claro y deliberado, **para** que mis totales, el Stock y lo que me debe cada Customer vuelvan a estar bien. (Parte 2 de GH-1055: lo sirve el botón visible "Void" del detalle de la venta con su confirmación "Yes, void". Si unos Payments ya habían saldado la venta, anularla puede dejarle un **Credit** al Customer; es el comportamiento de siempre y no cambia).

**Cuando** registré una venta, o un cliente me pregunta después qué se llevó o cuánto me debe, **quiero** mandarle en un toque el **Sale bill** de esa venta en texto plano y corto (sus líneas, el envío, el total, cómo pagó, lo que todavía debe de esa venta y su **Balance** de ahora), **para** contestarle en nuestro chat sin volver a tipear ni sacar cuentas, y que el cliente vea los mismos números que veo yo. (La historia dice "el chat" y no nombra ningún canal, por **Assume nothing**).

**Cuando** le comparto un Sale bill a un cliente, o más tarde necesito señalar esa venta exacta en nuestro chat, **quiero** que la venta lleve un número corto propio de mi negocio, **para** que los dos nombremos la misma venta sin confusión, y que el número nunca revele cuántas ventas tiene ningún otro negocio. (El **Sale number**; mostrarlo, no buscar por él).

**Cuando** un cliente me paga parte o todo lo que me debe, con cualquiera de los medios que acepta mi negocio, el mismo día o semanas después, **quiero** registrarlo desde el teléfono en pocos toques y ver que su Balance y su "owing since" bajan en el acto, **para** saber siempre quién me debe qué y desde cuándo, y que nada de lo que pagó o todavía debe se pierda ni caiga en la persona equivocada. (Acá lo sirve el chip de pago de la tarjeta de Sales; definido en `payments.md` y `payment-state.md`).

**Cuando** doy de alta un cliente (desde Customers, en medio de una venta o con la **Spreadsheet import** única) y no tengo su **Phone number**, **quiero** guardarlo igual con su nombre y agregar el número más adelante si algún día lo consigo, **para** registrar cada venta y cada deuda a nombre de la persona que de verdad debe, sin inventar un número ni dejar a esa persona fuera de la app. (Acá lo sirve "New customer" de Pick a customer; definido en `customers.md`).

**Cuando** manejo mi negocio desde el teléfono entre pedido y pedido o en medio del chat con un cliente, varias veces por día, **quiero** que la app esté ordenada según lo que hago de verdad y con qué frecuencia, **para** volver con el cliente en lugar de buscar entre menús. (La historia de navegación, navigation.md: acá la sirve el + de la barra del celular y, en la computadora, el "+ New sale" de la barra lateral, a un toque desde cada **Tab root**; navigation.md, "La barra del celular y su +").

**Cuando** estoy en medio de una venta en el teléfono y me acuerdo de una Expense (por ejemplo, packaging o envío y transporte; lo que se compra para el Stock es una **Purchase**, nunca una Expense), **quiero** registrarla desde New sale y volver a mi venta como la dejé, **para** que las cuentas queden bien sin perder el pedido ni hacer esperar al cliente. (Parte 3 de GH-725, compartido con expenses.md, que es la referencia: acá lo sirven la fila "Other things to record" de New sale en el teléfono con su tile "Expense", y que cerrar la Expense deje la venta como estaba. "Como la dejé" vale solo dentro de la misma sesión: la venta en curso vive en memoria, sin borradores, y una recarga la pierde. La parte 4 de GH-725 recorre el flujo en el **Mobile check** y lo escribe acá, para que no se rompa en silencio).

**Cuando** abro New sale en el teléfono para registrar un pedido y no hay nada que pueda vender en la fecha de esa venta, porque todavía no tengo ningún producto o porque ninguno tiene precio para ese día, **quiero** ver qué falta justo donde elijo el producto, **para** saber que tengo que agregar un producto o un precio, y no pensar que la app está rota ni cotizar de memoria. (Parte 1 de GH-727: afina la primera historia para el campo de producto de la línea abierta. La pista sigue la fecha del formulario, no hoy, porque el **Current price** se decide por fecha. Solo informa: arreglarlo sigue estando en Products).

**Cuando** estoy registrando una venta en New sale y le cambio la fecha, **quiero** que el formulario se quede donde está mientras se vuelven a cargar los productos, **para** seguir tocando sin que los campos se me muevan bajo el pulgar. (Parte 2 de GH-793: afina la primera historia y la anterior bajo **Phone first**; es solo de disposición y no cambia qué se vende, a qué precio ni qué se le dice a la vendedora).

**Cuando** estoy registrando una venta en el teléfono y la app no pudo cargar los precios o las Pricing settings, por una conexión caída o un error del servidor, **quiero** que me lo diga en lugar de mostrarme un precio o un total en el que no puedo confiar, **para** nunca pasarle una cifra equivocada al cliente y poder igual guardar la venta o esperar a que vuelvan los precios. (Parte 3 de GH-1330: la sirven `pricesKnown` y el aviso de lectura fallida de New sale, al abrir y al cambiar la fecha. Es la versión de falla de la primera historia, "no cotizar nunca de memoria"; no es un trabajo nuevo).

**Cuando** entrego un pedido y empiezo a registrarlo en el teléfono, **quiero** tener adelante los Customers a los que les vendí más recientemente, los Products que más se vendieron en los últimos 30 días y el Payment method de mi última venta pagada entera en el momento, **para** completar la venta en pocos toques en lugar de buscar o desplazarme, y registrarla en menos de un minuto. (Parte 1 de GH-496: acá lo sirve la lectura de las **New sale suggestions**, que solo devuelve ids; la pantalla que las muestra llega en partes posteriores de GH-496. Las sugerencias solo acortan elecciones: nunca fijan ni cambian un precio, un monto ni una cantidad).

**Cuando** registro una Sale que el cliente me paga entera en el momento, **quiero** tener ya elegido el Payment method que usé la última vez para una venta así, **para** terminar en menos toques sin corregir un medio equivocado. (Parte 3 de GH-1083: acá lo sirve la regla del último medio de la lectura de las **New sale suggestions**, que solo cuenta una venta pagada entera en el momento; un Deposit, el pago parcial en el momento que agrega GH-1063, nunca fija el medio. Afina la historia anterior; no es un trabajo nuevo).

**Cuando** reviso mi lista de Sales en el teléfono, **quiero** ver en cada venta si está pagada, pagada en parte o sin pagar, y cuánto se debe todavía de ella, **para** saber a quién reclamarle y cuánto sin abrir cada venta. (Parte 1 de GH-500: sirve al trabajo del Brief "saber quién me debe qué y desde cuándo". Acá lo sirven los campos `payment_state` y `still_owed` de la API de ventas, el **Payment state** de cada venta; la pantalla que los muestra, la tarjeta de Sales, existe desde la parte 2 de GH-500 (#1020). No reemplaza el Balance del cliente ni agrega ningún total nuevo).

**Cuando** toco Undo en una venta que acabo de guardar, **quiero** ver en el acto si se sacó, si ya no estaba o si no se pudo, **para** confiar en mis cuentas y en mi stock sin abrir Sales para fijarme. (GH-869: acá lo sirven los cuatro resultados del aviso de Undo, en "Sale saved"; esta parte los dibuja y una parte posterior de GH-869 los conecta a Undo).

# Ventas

Lo que un cliente se lleva de una vez, con cada línea cotizada con los precios del día y las **Pricing settings** del negocio, y ese precio guardado en la línea (ADR-0003). Las ventas las ve solo su negocio (ADR-0004). Esta capacidad lee:
- los Current prices, de los productos;
- los clientes, con su **Customer type**, de clientes;
- los Customer-type prices vigentes, de las Pricing settings (pricing-settings.md);
- qué Pricing rules usa el negocio, de las Pricing settings (pricing-settings.md);
- los Payment methods ofrecidos del negocio, de payment-methods.md (ADR-20261111-payment-methods-by-id).

Los pagos (`payments.md`) saldan lo que una venta deja debiendo y dicen si cada venta sigue debiendo y cuánto se debe todavía de ella. El stock (`stock.md`) saca los gramos de cada línea de los **Lot**s de su producto y le da a la línea su **Cost of goods sold**, que sigue a los Lots y nunca queda congelado (ADR-0009). Esta capacidad cubre también las pantallas de ventas: New sale, Sales y el detalle de una venta, en el teléfono y en la computadora, y el Sale bill que se comparte desde el detalle de una venta. Dónde se ubican es navigation.md.

La protagonista de las historias del teléfono es la vendedora. Los diseños de computadora (`NuevaVentaCompu`, `VentasCompu`) son las mismas historias en una pantalla más grande. Antes del rediseño para teléfono, la vendedora registraba ventas en el teléfono con fricción (bajar para encontrar el botón de guardar, hacer zoom para acertar controles chicos, a veces registrar después de memoria), sin ninguna alternativa fuera de la app.

Antes de la parte 4 de GH-581, cada línea de New sale elegía su producto con un `<select>` nativo, que en el teléfono abre el selector del sistema, sin búsqueda y distinto del resto de las elecciones de la app. Los productos son un **Growable set**, así que se eligen solo con el **Selector** (ADR-0074). No hay registro de errores de producto ni de líneas abandonadas, y esta definición no afirma ninguno.

Antes de la parte 5 de GH-581, cómo se pagó era una fila de tres botones (Cash · Transfer · Owing) que mezclaba el estado (pagada o debiendo) con el medio. Los Payment methods son un Growable set, así que el medio se elige con el Selector; desde la parte 24 de GH-318 son la lista propia de cada negocio (payment-methods.md, ADR-20261111-payment-methods-by-id), y el estado Paid · Owing no es un medio y sigue siendo una elección fija. Los botones viejos además figuraban como infractores de `touch-action` en el **Mobile check** (zoom por doble toque y selección de texto al tocar). No hay registro de medios mal elegidos, y esta definición no afirma ninguno.

Antes de la parte customer-type prices de GH-318, un precio propio por grupo existía solo para un grupo, el VIP. Para cualquier otro grupo, la vendedora tipeaba un Special price en cada línea, lo que pierde el vínculo entre la venta y el grupo que recibió el precio, o cotizaba de memoria.

El Sale bill sirve en dos momentos: justo después de guardar, con el cliente todavía esperando en el chat (el principal), y más tarde, cuando el cliente pregunta y la vendedora abre el detalle de esa venta. Supuesto sobre hoy: la vendedora vuelve a tipear el pedido y el total, o manda una captura, y saca el Balance a mano.

El Sale number existe porque hoy una venta se señala por su fecha y su cliente ("la venta del 12/10 a Ana"), y eso falla cuando un cliente tiene dos ventas el mismo día o cuando la venta no tiene cliente y solo una nota. El `sale.id` interno es global a toda la instalación, así que mostrarlo revelaría el volumen de otros negocios. Conciliar transferencias con ventas no es el motivo: un pago salda la deuda más vieja (Settlement), nunca una venta puntual.

Antes de la parte 4 de GH-725, lo que la parte 3 entregó (la fila "Other things to record", la franja "Sale in progress" y la vuelta a la venta con "Expense recorded") corría sin ningún control y sin definición escrita: una regresión en la franja o en la vuelta a la venta pasaba sin que nada la notara.

Antes de la parte 1 de GH-727, en el teléfono el campo de producto de New sale no decía por qué no había nada para elegir o para cotizar: la línea "Add a price to a product so you can sell" existía solo en la barra lateral de la computadora. La vendedora tenía que salir de New sale y averiguar sola, en Products, si le faltaba un producto o un precio. Esta definición no afirma adónde va a buscar: alcanza con que el teléfono no le daba ningún motivo.

Antes de la parte 2 de GH-793, la pista de nada para vender desaparecía mientras se volvían a pedir los productos después de un cambio de fecha y volvía cuando llegaban, empujando el formulario hacia abajo; en el teléfono, eso arriesga un toque errado.

Antes de la parte 1 de GH-496, para registrar una venta la vendedora busca al cliente en la lista de Customers, recorre los productos para agregar cada línea y elige el medio de la lista completa cada vez, sea cual sea el de la última venta. La app no tiene ningún atajo de "repetir la última venta" ni de "copiar una venta", y este trabajo no lo agrega. La parte 1 entrega solo la lectura de las New sale suggestions, sin pantalla; New sale todavía no las muestra.

Antes de la parte 1 de GH-500, la lista de Sales solo dice si una venta sigue debiendo ("owes you", las **Sales still owing**): no dice si está pagada en parte ni cuánto queda de ella. Para saberlo, la vendedora abre cada venta o la ficha del cliente, o lo saca del Balance con la regla de la deuda más vieja primero. Supuesto: no hay otro atajo que importe (como anotar el monto en la nota de la venta), y el arreglo sería el mismo. La parte 1 entrega solo los dos campos en la API, sin pantalla; desde #1020 la tarjeta de Sales los muestra (ver `payment-state.md`).

Antes de GH-869, una venta guardada por error se deshace abriéndola desde Sales y anulándola desde su detalle, con varios toques. El aviso "Sale saved" con su Undo llega con #982, y el dibujo de sus resultados (sacada, ya no estaba, sin conexión, falla) llega con la parte que agrega el tipo `undoResult` del aviso flotante. Nadie ve esos resultados hasta que una parte posterior de GH-869 los conecta a Undo.

Antes de la parte 3 de GH-1083, la regla del último medio de las New sale suggestions tomaba la venta más nueva con cualquier On-the-spot payment, sin mirar si el pago cubría la venta. Hoy da lo mismo, porque nada registra un pago parcial en el momento. Cuando GH-1063 agregue los Deposits, uno cobrado por transferencia haría arrancar la próxima venta en Transfer, y la vendedora lo tendría que notar y corregir cada vez: un error chico, callado y repetido que va contra la venta en menos de un minuto.

Antes de la parte 2 de GH-1055, el detalle de la venta se anulaba con un tacho solo de ícono, con el nombre accesible "Delete sale", dentro de la fila de acciones junto al Sale bill y Assign customer, y se confirmaba con "Yes, delete it". En el teléfono, un ícono solo es ambiguo. La fila inferior nueva deja además el lugar para "Edit sale" (#561). No hay registro de ventas borradas por accidente, y esta definición no afirma ninguna.

Antes de la parte 1 de GH-1329, el Bulk minimum se medía por línea: 5 de A más 5 de B, con un mínimo de 10 en cada uno, pagaban List price en las dos líneas. La vendedora sumaba el pedido de cabeza y tipeaba un Special price total en cada línea, o cobraba lista. Poner todo bajo un solo Product no es una opción: las líneas siguen por Product para el Stock y el Margin. Supuesto: así se arreglan hoy las vendedoras; otra respuesta no cambiaría esta definición, solo explica por qué vale la pena el cambio.

Antes de la parte 3 de GH-1330, New sale cotizaba como si las dos llaves estuvieran apagadas (`NO_RULES`) cuando la lectura de las Pricing settings fallaba, así que mostraba un List price y un total que podían estar mal; y cuando fallaba la lectura de los productos, cada línea con producto decía "has no price for that date" y el guardado quedaba trabado. Supuesto, no verificado: la vendedora recargaba la pantalla o cotizaba de memoria; otra respuesta no cambiaría esta definición.

Criterios de éxito, registro (API):

1. **Velocidad**: desde el teléfono, una venta se registra en menos de 60 s, desde que se abre el formulario hasta que queda guardada.
   - Vale con un cliente existente, uno nuevo (con o sin Phone number) o ninguno, y la venta sin cliente es la más rápida.
   - Es un minuto compartido con el presupuesto de buscar o dar de alta de customers.md, no un segundo minuto aparte.
2. **Un pedido es una venta**: un pedido es una sola venta por más productos que tenga, con el **Shipping charged** una vez. Su total es la suma de sus líneas más el envío. Cantidades y promedios cuentan ventas, no líneas.
3. **Precio correcto y guardado**:
   - Cada línea se cotiza con las reglas de abajo, a partir del Current price del producto en la fecha de la venta y de las Pricing settings del negocio al momento de guardar. Guarda su precio por gramo y su Pricing rule.
   - Los cambios posteriores nunca alteran lo que cobró una venta existente: cualquier **Price entry**, cualquier Customer-type price, las Pricing settings, un cambio del Customer type de un cliente, el nombre o el borrado de un tipo, un cliente asignado después, cualquier **Stock entry** o cualquier pago.
   - Se rechaza una línea cuyo producto no tiene precio ese día, salvo que tenga Special price.
4. **Sin limbo, sin deuda perdida**:
   - Una venta con datos faltantes o inválidos se rechaza entera.
   - Una venta que queda debiendo siempre tiene cliente. Solo puede no tenerlo una venta en la que no queda nada debiendo.
   - Se le puede agregar un cliente después, una sola vez, y nunca cambiarlo por otro.
5. **Los negocios nunca se mezclan** (ADR-0004): una venta referencia solo clientes, productos y Payment methods de su propio negocio. La venta de otro negocio responde 404 y las listas no muestran nada de ella. La nota nunca aparece en respuestas de error ni en logs (ADR-0005).

Criterios de éxito, Pricing rules (pricing-settings.md):

17. **Solo aplican las reglas del negocio.** Con una regla apagada, la venta se cotiza como si la regla no existiera, y New sale no muestra nada de ella. Con las dos apagadas, toda línea que no es regalo ni Special price toma el **List price**.
18. **Un cliente con tipo nunca paga más que un cliente común.** A un cliente con Customer type se le cobra el menor de los precios de las reglas que aplican a la línea. Un tipo sin precio vigente para un producto le cobra a su cliente como a cualquiera.
19. **A nadie le cambia el precio por sorpresa.** Después de la migración de los Customer-type prices, y para los VIP prices registrados después, a cada cliente del VIP type se le cobra exactamente lo mismo que antes, para el mismo producto, día y gramos: el mismo precio por gramo, el mismo total y la misma insignia mostrada.

Criterios de éxito, precio por Customer type (parte customer-type prices de GH-318):

37. **El precio del grupo, sin tipear.** Con Customer types encendido, una línea nueva de un cliente con Customer type se cotiza al Customer-type price de ese tipo y producto cuando es el menor, sin tipear nada, y muestra el nombre del tipo.
38. **Nunca sin precio.** Cuando el tipo no tiene precio vigente para ese producto en la fecha de la venta, el cliente no tiene tipo o la venta no tiene cliente, la línea se cotiza como antes: el menor entre el List price y el Bulk price que aplica.
39. **Lo registrado no se mueve.** Una venta registrada conserva su precio, su regla y la copia del nombre del tipo, pase lo que pase después con el tipo, su nombre o sus precios. Las líneas guardadas antes con la regla VIP siguen diciendo "VIP".

Criterios de éxito, Bulk minimum de la venta entera (parte 1 de GH-1329; la vara sigue siendo la venta en menos de un minuto del criterio 1, y el cambio no agrega ningún paso):

69. **Un pedido mezclado llega al Bulk price.** Una venta de 5 A + 5 B (List price $14.000, Bulk price $13.000 y Bulk minimum 10 en cada uno) muestra $13.000 en las dos líneas y un total de $130.000, en pantalla y guardada.
70. **Lo que ves es lo que queda, también al armar.** La vista previa y la venta guardada coinciden mientras se agregan, sacan o dejan a medio tipear líneas, o se marcan como regalo o con Special price.
71. **Ninguna cifra que salte.** Mientras cargan los precios o las Pricing settings (por ejemplo, después de un cambio de fecha), ninguna línea muestra un List price que después pasaría a Bulk price. Desde la parte 3 de GH-1330, New sale no muestra ningún precio ni total hasta que respondieron con éxito las dos lecturas (`pricesKnown`, criterios 74 a 76).
72. **Lo registrado no se mueve.** Las ventas registradas conservan su regla, su precio y su total: nada se vuelve a cotizar y no hay migración.
73. **Nunca sube un precio.** Ninguna línea paga más de lo que pagaba con el mínimo medido por línea.

Criterios de éxito, precios desconocidos en New sale (parte 3 de GH-1330; la vara sigue siendo la venta en menos de un minuto del criterio 1, y una lectura fallida nunca deja a la vendedora sin poder guardar):

74. **Ninguna cifra sin las dos lecturas.** Mientras los precios no se conocen (las lecturas de productos y de Pricing settings cargan, o una falló), New sale no muestra ningún precio por gramo, insignia de regla, total de línea ni total de la venta, ni ninguna cifra armada con datos faltantes o por defecto (como las dos llaves apagadas). Mientras cargan, la fila del total conserva su alto.
75. **La falla se nombra una vez, con las palabras de siempre.** Una lectura fallida por la red (o en pausa) muestra el **Offline notice** ("You're offline"); cualquier otra falla, el error genérico. Se muestra una sola vez, aunque un guardado fallido también haya dicho sin conexión. Una lectura posterior exitosa saca el aviso y muestra las cifras. Sin texto nuevo ni reintento.
76. **Una lectura fallida nunca traba el guardado.** "<product> has no price for that date" nunca aparece por una lectura que falló o está pendiente; con una lectura fallida, "Save sale" llega a `POST /sales` y el servidor decide la venta, su rechazo `sale.payment_required` en el campo del medio incluido. Los controles que no dependen de los precios siguen corriendo: Special price inválido, cantidad inválida, producto faltante y Shipping charged. Mientras las lecturas solo cargan, "Save sale" se comporta como antes.

Criterios de éxito, en pantalla:

6. **Lo que ves es lo que queda**: si los precios y las Pricing settings no cambian entre la vista previa y el guardado, el precio por gramo, la regla y el total de cada línea, y el total de la venta, coinciden con lo que guarda la API, con 0 diferencias. Después de guardar, la pantalla muestra lo que respondió la API, no la vista previa.
7. **Sin sorpresas al guardar**:
   - Owing queda deshabilitado con "To leave it owing, pick a customer", y, con los precios conocidos (criterio 76), una línea sin precio ese día muestra "<product> has no price for that date", las dos cosas antes de guardar.
   - Cualquier otro rechazo vuelve con su código, se muestra sobre su campo y todo lo tipeado se conserva.
   - Una venta rechazada nunca pierde el pedido.
8. **Un pedido es una venta en pantalla**: un formulario, un total y el Shipping charged una vez.
9. **Deshacer en un toque**: una venta guardada por error se deshace en un toque desde el aviso "Sale saved", y no queda nada de ella: ni líneas, ni **On-the-spot payment**, y no aparece en ninguna lista. Su Sale number no se vuelve a usar.
10. **Un vistazo entre pedidos**: pasar entre Today, Week (de lunes a domingo) y Month, o elegir Dates, responde lo bastante rápido como para mirarlo en medio de un chat.
11. **Encontrar y corregir**: cualquier venta del período se puede encontrar y abrir. En su detalle, a una venta sin cliente se le puede dar uno (una vez, nunca cambiarlo), y una venta equivocada se puede anular con "Void". Corregir una venta es exactamente esas dos cosas.

Criterios de éxito, en el teléfono:

12. **Nada recortado, guardar a mano**: a 320, 375 y 430 px de ancho y con el texto al 130 %, nada de New sale, Sales o el detalle de una venta desborda ni queda recortado. En New sale, el total y "Save sale" se ven sin desplazar, por encima del teclado y del indicador de inicio, y el último campo se puede llevar entero a la vista.
13. **Del tamaño del pulgar, sin zoom**: todo control de estas pantallas, botones de diálogo incluidos, mide al menos 44 px de alto; todo campo tiene al menos 16 px, la fecha incluida, para que iOS nunca haga zoom al enfocar. Los gramos abren un teclado decimal y los pesos uno numérico, con `enterkeyhint` para avanzar por una línea.
14. **Nunca en blanco**: nada de estas pantallas que espera al servidor muestra una pantalla en blanco; la venta se sigue registrando en menos de 60 s (criterio 1).
15. **El pedido nunca se pierde por accidente**: el gesto de volver del sistema pregunta "Discard the sale?" exactamente con la misma condición que "Close".
16. **Nada más cambia**: la cotización, la vista previa, el flujo, los textos y los diseños de computadora se comportan como se define acá; los tests existentes de ventas y de navegación pasan sin editarlos para acomodarlos al diseño del teléfono.

Criterios de éxito, Void en el detalle de la venta (parte 2 de GH-1055):

66. **Una palabra, no un ícono.** En el teléfono, la vendedora encuentra en el detalle de la venta un botón visible "Void" sin tener que leer un ícono. Ocupa toda la fila inferior y mide al menos 44 px de alto.
67. **Nunca de un toque.** Anular siempre pasa por la confirmación, que conserva la pregunta de siempre (fecha, monto, gramos), "This can't be undone" y "No, keep it". "Yes, void" y "No, keep it" miden cada uno al menos 44 px de alto.
68. **Nada más cambia.** El borrado, su resultado y su aviso quedan como estaban; las demás pantallas conservan "Yes, delete it"; en `web/` no queda ningún localizador ni texto "Delete sale", visible u oculto (D-69509906), y no se agrega ningún infractor.

Criterios de éxito, producto de una línea (Selector, parte 4 de GH-581):

28. **Buscar y tocar.** Con 12 productos o más, la vendedora elige el producto de una línea con una búsqueda y un toque. Nada en la línea usa un `<select>` nativo ni un grupo de radio para el producto.
29. **El precio sigue.** Después de elegir, la vista previa de la línea sigue el Current price de ese producto, como hasta ahora.
30. **La venta nunca se pierde por la lista.** Con la lista abierta, volver o "Close" cierran solo la lista y la venta queda intacta. "Discard the sale?" aparece solo ante un volver desde el propio formulario con datos sin guardar. Vale desde el + de la barra del celular, desde el "+ New sale" de la barra lateral y desde New sale abierto en la ficha de un cliente.
31. **Un producto que ya no se ofrece.** En una línea existente cuyo producto ya no se ofrece (archivado), el campo muestra su nombre con la marca "no longer available", y el rechazo de esa línea queda como hasta ahora.
32. **Nunca vacío mientras carga.** Mientras cargan los productos, el campo nunca parece vacío ni muestra el texto de conjunto vacío.

Sin objetivo de tiempo nuevo: la venta en menos de un minuto del criterio 1 sigue siendo la vara.

Criterios de éxito, cómo se pagó (Selector, parte 5 de GH-581; la lista propia del negocio desde la parte 24 de GH-318):

33. **Un paso más como máximo.** La venta se sigue registrando desde el teléfono en menos de un minuto (criterio 1); el medio suma como máximo un paso: abrir el campo y tocar la opción. Con más de 8 medios ofrecidos, la lista tiene búsqueda.
34. **Nunca sin medio, nunca por defecto.** Una venta pagada con total por encima de $0 no se guarda sin medio; Owing nunca muestra ni pide uno. El medio nunca viene puesto: arranca vacío al abrir y cada vez que se vuelve a Paid. Lo que se manda a la API es la unión por `kind`: `{kind: 'paid', payment_method_id}` (el id del medio del negocio) u `{kind: 'owing'}`; nunca un nombre de medio. (Sigue vigente: la parte de GH-496 que preselecciona el medio en pantalla con la lectura de las New sale suggestions es la que reescribe este criterio).
35. **Volver y Escape predecibles.** Con la lista de medios abierta, volver o "Close" cierran solo la lista y la venta queda intacta; en la computadora, Escape cierra solo el desplegable.
36. **Nada se pierde.** Owing sigue deshabilitado con "To leave it owing, pick a customer" sin cliente; Paid · Owing conservan su aspecto y su comportamiento; una venta de $0 sigue sin necesitar medio; el Mobile check no gana ningún infractor.

Criterios de éxito, una Expense desde New sale (partes 3 y 4 de GH-725; la vara para la vendedora es el presupuesto de 2 toques de navigation.md, criterio 1, más volver a la misma venta):

40. **Los dos estados recorridos pasan.** Sobre el negocio de muestra del recorrido, los dos estados llegan a su pantalla y pasan el Mobile check: la franja (New sale, el primer Product del Selector de la línea 1, "Expense") y la vuelta (los campos obligatorios de la Expense completos y guardados, de vuelta en New sale con "Expense recorded" a la vista y la venta intacta). Un paso que no llega a su pantalla se informa como inalcanzable y hace fallar el recorrido; nunca se saltea, nunca cuenta como pasado y nunca elige otro Product.
41. **Nada se afloja.** Ninguna lista de infractores crece y ninguna tolerancia se agranda.
42. **El registro dice la verdad.** `scripts/design/screens.json` tiene las filas de teléfono NuevaVenta (con la fila), VentaEnCurso / VentaEnCursoOscuro y VentaVuelve / VentaVuelveOscuro, a las que llegan los pasos del recorrido; ninguna sugiere una ruta que no existe y no hay ruta nueva.
43. **Nada promete más que la memoria.** Esta definición y navigation.md dicen el flujo tal como lo entregó la parte 3, y no prometen nada más allá de la sesión: sin borradores, y una recarga pierde la venta en curso.

Criterios de éxito, nada para vender en la fecha (parte 1 de GH-727; la vara sigue siendo la venta en menos de un minuto del criterio 1):

44. **Al abrir, sin tocar nada.** La primera vez que New sale se abre sin ningún producto, o sin ninguno con Current price en la fecha del formulario, el motivo aparece en el campo de producto sin ningún toque, y dice cuál de las dos cosas falta.
45. **Sigue la fecha.** Cambiar la fecha actualiza la pista para esa fecha, en los dos sentidos: aparece para un día sin precio y se va para un día con precio. Mientras carga la respuesta de la nueva fecha no se muestra nada, así que nunca queda a la vista una pista vieja.
46. **Solo informa.** La pista nunca impide guardar, y nada de lo que el formulario permite hoy queda bloqueado.
47. **En silencio cuando hay qué vender.** Una vendedora con algo con precio en la fecha no ve ninguna pista, y su venta se sigue registrando desde el teléfono en menos de un minuto.

Criterios de éxito, el lugar de la pista al cambiar la fecha (parte 2 de GH-793; solo disposición, la vara sigue siendo la venta en menos de un minuto del criterio 1):

48. **El formulario no salta.** Después de un cambio de fecha que siguió a la pista de nada para vender, el formulario no se mueve mientras se vuelven a cargar los productos.
49. **Nada nuevo se lee ni se anuncia.** La tecnología de asistencia no recibe ningún texto extra, y el Selector de producto no recibe ninguna descripción nueva mientras se vuelven a cargar los productos. Cuando la respuesta llega sin nada para vender, hay exactamente una pista, y describe al Selector.
50. **Sin hueco cuando hay qué vender.** Un día con algo para vender nunca deja un espacio en blanco. El lugar guardado nunca se ve como una segunda copia de la pista y nunca aparece mientras la página se abre por primera vez.

Criterios de éxito, New sale suggestions (parte 1 de GH-496; los criterios 51 y 52 se juzgan en la pantalla de New sale de una parte posterior, y esta parte se juzga porque la lectura devuelve exactamente los ids correctos, en el orden correcto):

51. **Un cliente que vuelve, en un toque.** Un Customer entre los 8 a los que se les vendió más recientemente se elige con un toque y sin buscar.
52. **Un producto que se vende, en un toque.** Un Product entre los 8 más vendidos en los últimos 30 días se agrega con un toque y sin buscar.
53. **El medio listo, nunca adivinado.** El medio de la última venta pagada entera en el momento se preselecciona por id cuando todavía se ofrece. Si está archivado, no se preselecciona nada y nunca se usa uno más viejo.
54. **Nada cruza de negocio.** Cada sugerencia sale solo del negocio de la vendedora.

Criterios de éxito, Payment state por venta (parte 1 de GH-500; esta parte se juzga en la API, porque la pantalla que lo muestra, la tarjeta de Sales de `payment-state.md`, llegó después con #1020):

55. **Coincide con el Settlement.** Para toda venta, el `payment_state` y el `still_owed` de la lista y del detalle coinciden con el Settlement, con 0 diferencias, en cada clase de venta: pagada en el momento, pagada después, pagada en parte, sin pagar, de $0, saldada por un Credit y sin cliente.
56. **La lista no se vuelve más lenta.** `GET /sales` hace la misma cantidad de sentencias con 30 y con 300 ventas (10, fijada en `tests/sales/test_list_cost.py`; la lectura de los ajustes de precios suma 1), con todos los Payment states en los datos. No se agrega ningún umbral de tiempo.
57. **Una venta rota no rompe nada.** Una venta cuyos hechos de pago no se pueden conciliar (también una con un `still_owed` imposible, negativo o mayor que su total) nunca hace fallar la lista, el detalle, el registro ni la asignación de cliente: esa venta lleva null en los dos campos, y todas las demás quedan como siempre. Nunca se muestra un estado equivocado. Deja un rastro para el Operator, sin datos personales.
58. **Los negocios nunca se mezclan.** La venta de otro negocio nunca aparece en la lista y nunca cambia ningún `still_owed`.
59. **Una sola regla.** La lista, el detalle y el Sale bill toman el Payment state de una sola función de dominio, nunca de cálculos separados que puedan divergir, y el Sale bill se lee exactamente igual que antes.

Criterios de éxito, el resultado de Undo (GH-869; esta parte se juzga en el dibujo del aviso, porque la conexión con Undo llega en una parte posterior de GH-869):

60. **Un mensaje que dice qué pasó.** Después de un Undo, la vendedora ve exactamente un mensaje corto que dice qué pasó (sacada, ya no estaba, sin conexión o falla), y se va solo.
61. **Una falla nunca parece un éxito.** Un Undo que falla o que no tiene conexión siempre muestra su propio elemento de falla o de sin conexión, nunca el aviso de éxito; tampoco el de "ya no estaba".
62. **Sin avisos apilados.** Un aviso posterior reemplaza al resultado de Undo en el acto: nunca hay dos a la vez ni queda uno viejo.

Criterios de éxito, el último medio solo de ventas pagadas enteras en el momento (parte 3 de GH-1083; se juzga en la lectura, a nivel del adaptador, porque la pantalla no cambia y los Deposits llegan con GH-1063):

63. **Un Deposit nunca fija el medio.** Solo cuenta una venta cuyo On-the-spot payment es igual a su total entero: la suma de sus líneas más el Shipping charged.
64. **Se cae a la última pagada entera, nunca más atrás.** Si el On-the-spot payment más nuevo es un Deposit, la sugerencia sale de la venta más nueva pagada entera en el momento; sin ninguna, `null`. Si el medio de esa venta está archivado, `null`, como siempre, y nunca se busca una venta más vieja.
65. **Sin Deposits, nada cambia.** Una venta pagada entera da la misma sugerencia que antes, en las dos Money scales y con Shipping charged.

Criterios de éxito, Sale bill:

20. **Un toque, sin tipear.** En el detalle de la venta, un toque en el teléfono abre la hoja de compartir del teléfono con el Sale bill listo o lo deja en el portapapeles; elegir el chat y enviar son pasos del propio teléfono. Si compartir o copiar falla, la vendedora igual obtiene el texto sin tipear.
21. **Las cifras coinciden con la app.** El total, el estado de pago, lo que todavía se debe y el Balance del Sale bill coinciden siempre con el detalle de la venta, porque salen de la misma pasada de **Settlement** en la misma respuesta. Evidencia: el juego de referencia escrito a mano, 0 diferencias.
22. **No se filtra nada privado.** Ni la nota, ni el nombre del cliente, ni el nombre de su Customer type, ni las palabras VIP, special o list, ni ids ni links; una línea VIP, una cotizada por un Customer type o una con Special price se lee como una línea de lista. El Sale bill no agrega formato propio, y los nombres que tipeó la vendedora (el del negocio y los de sus productos) salen exactamente como se tipearon. Evidencia: el test de filtraciones.
23. **Se cumple Assume nothing.** Cada palabra fija y la unidad salen del **Copy module**; la unidad es una sola entrada, "g" por defecto, hasta #318. Evidencia: con la unidad puesta en "u", el texto dice "3,5 u" y "/u".

Criterios de éxito, Sale number:

24. **Propio y desde 1.** La primera venta que registra un negocio es Sale #1, y cada venta nueva recibe el número siguiente de ese negocio solamente.
25. **El mismo número en los dos lugares.** El número aparece en el detalle de la venta y en el Sale bill compartido, y es el mismo en los dos.
26. **No revela nada de otro negocio.** Nada de lo que agrega esta parte (en pantalla, en el texto compartido, en un error; el Sale bill no lleva links) deja que un negocio sepa cuántas ventas tiene otro, ni que existe.
27. **El historial también tiene número.** Las ventas que existían antes de esta parte quedan numeradas, y la siguiente venta nueva sigue desde ahí.

## Comportamiento

- **Venta**:
  - Tiene un Sale number, una fecha, a lo sumo un cliente, el Shipping charged, una nota opcional, cómo se pagó y una o más líneas.
  - Una venta sin líneas se rechaza.
- **Sale number**:
  - Se asigna una sola vez, al guardar la venta, en el orden en que se guardan; empieza en 1 en cada negocio.
  - Nunca cambia: ni al asignar un cliente después a una venta sin cliente, ni por ninguna otra cosa. Una venta con fecha anterior recibe igual el número siguiente.
  - Nunca se reutiliza ni se reasigna. Borrar una venta, también con Undo desde "Sale saved", deja un hueco, y los huecos se permiten. El número siguiente sigue siempre al número más alto que el negocio asignó alguna vez, aunque la venta que lo tenía se haya borrado.
  - Un guardado que falla, por cualquier motivo, no consume número; solo lo toma una venta que de verdad queda registrada.
  - Dos ventas guardadas en el mismo momento en un negocio nunca comparten número.
  - Las ventas que existían antes de esta parte se numeraron una sola vez, por negocio, por fecha, después por momento de registro y después por id; las cargadas por una Spreadsheet import incluidas. Esa numeración solo agregó una columna.
  - Una Spreadsheet import corrida después entra en un negocio sin registros y numera sus ventas una vez, por fecha y después por orden de registro, siguiendo al número más alto que el negocio haya asignado alguna vez. La siguiente venta cargada a mano sigue desde el más alto. En pantalla, las ventas importadas se ven igual que las cargadas a mano.
  - El `sale.id` sigue siendo interno y nunca se muestra en pantalla ni en el Sale bill.
- **Fecha**:
  - Por defecto es hoy, el día del negocio en hora de Argentina.
  - No puede ser posterior a hoy. Se permiten fechas anteriores.
- **Línea**:
  - Tiene un producto del mismo negocio y gramos por encima de cero, con a lo sumo dos decimales, sea cual sea su regla.
  - Una línea puede marcarse opcionalmente como regalo o llevar un Special price.
  - El mismo producto puede aparecer en varias líneas de una venta, cada una cotizada por su lado, sin unirlas ni avisar; para el Bulk minimum, sus cantidades suman juntas en la **Bulk basis** de la venta (abajo).
- **Stock**: registrar una venta o un regalo nunca se rechaza por stock (ADR-0009). Sus gramos salen del stock de su producto, que puede quedar negativo.
- **Cotización**: se calcula cuando se registra la venta y se guarda en la línea con su Pricing rule (ADR-0003). Usa el Current price del producto en la fecha de la venta, el Customer-type price vigente en esa fecha, la Bulk basis de la venta y las Pricing settings del negocio al momento de guardar. Gana el primer paso que aplica:
  1. **Gift**: $0.
  2. **Special price**: el total tipeado para la línea, con hasta los decimales del Money format del Business y por encima de $0.
  3. **Si no, el menor precio por gramo** entre las reglas que aplican a la línea:
     - **List price**: aplica siempre.
     - **Bulk price**: Bulk price está encendido, el Current price tiene Bulk price y la Bulk basis de la venta está en el **Bulk minimum** de su propio producto o por encima. El mínimo lo alcanza la venta entera, nunca cada línea por separado (decisión del dueño del 2026-12-08, parte 1 de GH-1329).
     - **Customer-type price**: Customer types está encendido, la venta tiene cliente, el cliente tiene un Customer type al momento de guardar y ese tipo tiene un Customer-type price vigente para el producto en la fecha de la venta. Cuál rige en una fecha lo dice pricing-settings.md ("Los precios por Customer type"): la fila más reciente en esa fecha o antes, y una fila guardada con una Price entry rige solo mientras esa Price entry es el Current price.
  - **Bulk basis** (la suma de la venta, parte 1 de GH-1329):
    - Suma las cantidades de las líneas de la venta que no son regalo, no tienen Special price, cuyo producto tiene un Current price con Bulk price en la fecha de la venta y cuya cantidad está por encima de 0.
    - Las líneas del mismo producto suman juntas, y una línea cotizada por su Customer type suma.
    - Es exacta en centésimos y nunca se redondea: 4,99 + 5,01 llega a un mínimo de 10.
    - Se calcula una sola vez por venta, sobre las líneas tal como llegan y antes de cotizar (`bulk_basis` en `app/sales/domain/pricing.py`, llamada una vez por `Sale.record`). No lee las Pricing settings y nunca rechaza nada; `price_line` sigue siendo el único lugar que rechaza, y el orden de los rechazos no cambia.
    - Cada línea se compara con el Bulk minimum de su propio producto y toma el Bulk price de su propio producto. El total de la línea y su Special price siguen usando su propia cantidad.
    - Ejemplo: con A en mínimo 10 y B en mínimo 20, 6 de cada uno dan A a Bulk price y B a lista.
    - Límite conocido (#390): la suma supone una sola Unit; cuando un Business pueda mezclar Units hay que separarla por Unit en `bulk_basis` y `bulkBasis`, los únicos lugares que suman (docs/adr/20261208-the-bulk-minimum-is-reached-by-the-whole-sale.md).
  - **La Bulk basis nunca sube un precio**:
    - La cantidad de una línea que cuenta es parte de la suma, así que una línea que llegaba sola al mínimo sigue llegando.
    - La suma solo puede pasar una línea de lista a Bulk price, o una línea de Customer type cuyo precio está por encima del Bulk price a Bulk price. Un empate sigue guardándose como el Customer type.
    - Con Bulk price apagado, o sin Bulk price ese día, cada línea se cotiza exactamente como con el mínimo por línea. Regalos y Special prices nunca cambian.
  - **Ejemplo**: List price $12.000, Bulk price $10.000 desde 100 g y un Customer-type price de $9.000: una venta de una sola línea de 50 g y otra venta de una sola línea de 150 g se cotizan las dos a $9.000 por gramo. Con un Customer-type price de $11.000, la de 50 g va a $11.000 y la de 150 g queda en el Bulk price de $10.000. Si esas dos líneas van en la misma venta, la Bulk basis es 200 g y las dos van a $10.000.
  - **Ejemplo de un pedido mezclado**: con List price $14.000, Bulk price $13.000 y mínimo 10 en A y en B, 5 de A + 5 de B van las dos a $13.000 (total $130.000); 5 de A + 4 de B van las dos a lista (total $126.000), y sumar 1 de B como regalo no cambia nada; 5 de A + 5 de C, con C sin Bulk price, van a lista.
  - **Cómo se nombra la regla**:
    - Si el Customer-type price y el Bulk price empatan, la línea se guarda con la regla del Customer type.
    - Si no, nombra la línea la regla estrictamente menor.
    - Un Bulk price siempre está por debajo de lista, y un Customer-type price se valida por debajo del List price de su propia fecha, así que lista aplica solo cuando no aplica ninguna de las otras. Si un List price posterior baja hasta un Customer-type price o por debajo, la línea toma el List price y se guarda como lista, sin aviso.
  - **Qué guarda una línea cotizada por un Customer type**: la regla del Customer type, el tipo y una copia de su nombre tal como estaba al guardar. La copia nunca sigue un renombre ni el borrado del tipo, y la línea nunca se vuelve a cotizar.
  - **Las líneas guardadas antes con la regla VIP** la conservan: `vip` sigue siendo una regla guardada válida, que se lee como el Customer type VIP de un negocio existente, y se muestra "VIP". Una línea nueva de un cliente del VIP type se guarda con la regla del Customer type y la copia de su nombre.
  - **A un cliente con tipo se lo cotiza como a cualquiera** cuando su tipo no tiene Customer-type price vigente para ese producto en esa fecha. Un Customer-type price por encima del Bulk price, cuando la Bulk basis de la venta está en el Bulk minimum del producto o por encima, da el Bulk price, guardado como "bulk".
  - **Sin cliente, sin tipo o con Customer types apagado**, la línea se cotiza solo con lista y Bulk price; con Customer types apagado, los Customer-type prices se ignoran por completo y nada guardado se borra.
  - **Con las dos llaves apagadas**, toda línea que no es regalo ni Special price toma el List price.
  - **Se rechaza**:
    - una línea marcada como regalo y con Special price a la vez;
    - una línea sin Special price cuyo producto no tiene Current price ese día. Una línea sin precio ese día pero con Special price se cotiza como Special price y suma 0 a la Bulk basis.
  - **Llaves cambiadas con un formulario abierto**: una venta se cotiza con las llaves vigentes al guardarla, igual que con los Current prices. El guardado pasa sin rechazo y sin aviso.
  - **La Bulk basis se calcula solo al registrar**: nada la vuelve a aplicar después, ni asignar un cliente a una venta sin cliente, ni borrar otra venta o un pago, ni cambiar precios o llaves, ni una Spreadsheet import. No hubo migración: las ventas registradas antes de la parte 1 de GH-1329 conservan su regla, su precio y su total, y una venta de planilla de una sola línea en el mínimo o debajo de él conserva los suyos.
- **Total de la línea**:
  - Para líneas de lista, Bulk price, Customer type y VIP: gramos de la propia línea × el precio por gramo guardado, redondeado al peso entero más cercano, con la mitad exacta hacia arriba. Por ejemplo, 1,55 g × $10 001 = $15 501,55 → $15 502, y $7 502,50 → $7 503.
  - Una línea de regalo es $0. Una línea con Special price es su total tipeado, así que no necesita redondeo.
  - El total de una línea nunca cambia una vez registrada la venta.
- **Costo de mercadería de la línea**:
  - Toda línea, regalos incluidos, tiene un Cost of goods sold sacado de los Lots de donde salieron sus gramos, los más viejos primero, que calcula stock según cómo están los Lots ahora (ADR-0009).
  - Una parte o todo puede ser **Pending cost**.
  - No queda congelado como el precio, y un cambio en él nunca mueve el precio ni el total de la línea.
- **Total**: la suma de los totales redondeados de las líneas más el Shipping charged. Las líneas se redondean de a una, nunca como suma.
- **Shipping charged**: con hasta los decimales del Money format del Business, cero o más, $0 por defecto. Un valor negativo se rechaza.
- **Cómo se pagó**:
  - **Pagada entera en el momento.** Registra un On-the-spot payment por el total, en la fecha de la venta, con el medio del negocio elegido (ADR-0007). Salda solo esta venta (`payments.md`).
  - **Queda debiendo**: sin medio, y la venta necesita cliente. Los pagos posteriores la saldan empezando por la deuda más vieja (`payments.md`).
  - **Total de $0**: queda saldada sin medio y sin nada debido. Un medio enviado con ella se ignora y no se guarda.
  - Un total por encima de $0 necesita un medio o "queda debiendo".
  - No existe el pago parcial en el momento. (GH-1063 va a agregar el Deposit; la lectura de las New sale suggestions ya lo deja afuera desde la parte 3 de GH-1083).
  - Lo que viaja a la API es `{kind: "owing"}` o `{kind: "paid", payment_method_id}`, con el id de un Payment method que el negocio ofrece (docs/adr/20261111-payment-methods-by-id). En New sale lo deriva una función pura, `paymentChoiceOf` (`web/src/sales/pricing.ts`), a partir del estado Paid · Owing, el medio y el total. Owing da `{kind: "owing"}`, Paid con medio da `{kind: "paid", payment_method_id}`, y Paid sin medio o sin estado elegido no da nada. Un medio que haya quedado guardado con Owing elegido nunca se manda.
  - Un medio archivado, eliminado, inexistente o de otro negocio responde 404 `payment_method.unavailable`, controlado dentro del mismo `INSERT … SELECT` que escribe el On-the-spot payment; la venta entera no se escribe (payment-methods.md).
- **Cliente**:
  - Opcional solo cuando no queda nada debiendo.
  - Tiene que ser del mismo negocio; el cliente de otro negocio no se encuentra.
  - Un cliente con o sin Phone number se elige igual (customers.md).
- **Venta sin cliente**: cuenta en todos los totales y en la historia de ningún cliente.
- **Asignar un cliente después**:
  - Solo a una venta que no tiene, y solo un cliente del mismo negocio.
  - Una venta que ya tiene cliente se rechaza.
  - Las líneas guardadas nunca se vuelven a cotizar, aunque el cliente tenga un Customer type con precio, y el Sale number no cambia.
- **Nota**:
  - Opcional. Se recorta y admite hasta 200 caracteres; vacía después de recortar significa que no hay.
  - No es única y nunca se busca, se loguea ni se repite en errores.
- **Lista**:
  - Filtra por rango de fechas. Los dos extremos son opcionales e inclusivos; un extremo que falta no tiene límite.
  - Un rango invertido da vacío.
  - Orden: la fecha más nueva primero, después la registrada más recientemente primero.
  - Cada venta dice si sigue debiendo, calculado en vivo por pagos.
  - Desde la parte 1 de GH-500, cada venta trae además su Payment state y lo que todavía se debe de ella (`payment_state`, `still_owed`; ver "Payment state por venta"), calculados con una sola lectura del Settlement para los clientes listados.
  - No muestra el Sale number.
- **Ver una**: el Sale number, fecha, cliente o ninguno, envío, nota, cómo se pagó, total, su Payment state y lo que todavía se debe de ella (`payment_state`, `still_owed`), y de cada línea el producto, los gramos, el precio por gramo guardado, la Pricing rule (con la copia del nombre del tipo cuando la regla es la de un Customer type), el total de la línea y el Cost of goods sold (monto costeado y gramos pendientes). Trae también el Sale bill (abajo), o ninguno.
- **Payment state por venta** (parte 1 de GH-500; trabajo habilitante, sin pantalla; la tarjeta de Sales lo muestra desde #1020, ver `payment-state.md`):
  - **Dónde**: toda venta que responden `GET /sales`, `POST /sales`, `PUT /sales/{id}/customer` y `GET /sales/{id}` lleva dos campos: `payment_state` (`paid`, `unpaid`, `part_paid` o null) y `still_owed` (lo que todavía se debe de esa venta, con la misma forma de dinero que `total`, o null). Se calculan en vivo a partir del Settlement y nunca se guardan; no hay migración.
  - **Nada más cambia en la respuesta**: `GET /sales` sigue siendo una lista, `still_owing` sigue, y no hay parámetro de consulta ni filtro nuevo.
  - **La regla**: la decide solo la función de dominio `payment_state(total, on_the_spot_method, has_customer, still_owed)` en `app/sales/domain/`, que devuelve un `PaymentState`. Ningún router, esquema ni componente del front lo vuelve a derivar de totales o pagos; el esquema solo traduce el enum a su texto. Gana la primera regla que aplica:
    1. Un total de $0 es pagada.
    2. Una venta pagada en el momento es pagada; si el Settlement también la lista, los hechos son inconsistentes.
    3. Una venta sin cliente que no se pagó en el momento es inconsistente.
    4. Una venta con cliente que el Settlement no lista es inconsistente.
    5. Una venta con cliente cuyo `still_owed` es menor que $0 o mayor que su total es inconsistente. Ningún dato correcto lo produce (un Credit nunca deja un `still_owed` negativo: la venta que salda queda en $0); solo puede venir de un error, por ejemplo de escala de los montos, y nunca se muestra como un estado.
    6. Si no: `still_owed` de $0 es pagada (cubre una venta saldada por un Credit), `still_owed` igual al total es sin pagar, y cualquier monto entre los dos es pagada en parte.
  - **El monto**: `still_owed` es exactamente lo que da el Settlement para esa venta, la deuda más vieja primero, sin redondeo ni regla propia, a la Money scale del negocio. Una venta pagada lleva `still_owed` en 0, también la pagada en el momento, la de $0 y la sin cliente; null aparece solo en una venta inconsistente.
  - **Cómo se lee**: el puerto `OwingSales.owed_of(customer_ids)` devuelve, por venta, lo que todavía se debe, con la misma lectura `SqlLedgers.for_customers` y el mismo `settle()` (`app/payments/adapters/settlements.py`). `still_owing` pasa a ser un envoltorio de él: las ventas cuyo monto está por encima de 0. La lista hace una sola llamada a `owed_of` para los clientes listados y nunca llama a `settlement_of` por fila; el detalle toma sus valores de `settlement_of`, junto a su Sale bill.
  - **Venta inconsistente** (cualquiera de las reglas 2 a 5): en la lista, esa fila lleva null en los dos campos y las demás no se ven afectadas. El detalle, el registro y la asignación de cliente responden la venta con null en los dos campos y no fallan, así que el detalle coincide con su fila.
  - **Rastro para el Operator**: cada venta salteada escribe una línea de log con el id del negocio y el Sale number, en cada lectura, sin deduplicar ni alertar. Nunca lleva la nota, el nombre o el teléfono de un cliente, un monto ni un Balance, y nada se agrega a la respuesta.
  - **En el front**: `web/src/api/sales.ts` suma `payment_state: 'paid' | 'unpaid' | 'part_paid' | null` y `still_owed: number | null`. Ningún componente los lee todavía; los fixtures tipados de los tests del front suman los dos campos, solo como cambio de forma.
  - **Costo (§8)**: la cantidad de sentencias es constante; el trabajo en Python es O(R log R) sobre R, las filas del libro de los clientes listados.
- **New sale suggestions** (parte 1 de GH-496; `GET /api/sales/suggestions?on=YYYY-MM-DD`, en el router de ventas con sesión, declarada antes de `/{sale_id}`; puerto `NewSaleSuggestions`, caso de uso `suggest_for_new_sale`, adaptador `app/sales/adapters/sql_suggestions.py`):
  - **Decisión**: la regla del último medio (se elige la venta primero y recién entonces se mira si el medio está archivado), la ventana compartida con Days left y el costo están en la [ADR de las New sale suggestions](../adr/20261119-new-sale-suggestions-are-ids-only-the-last-method-is-picked-before-it-is-judged-and-most-sold-shares-the-days-left-window.md).
  - **Para qué**: la usa solo la pantalla de New sale (en una parte posterior de GH-496). Collect y la ficha del cliente no la usan. `on` es la fecha de la venta que se está registrando, que puede ser una carga tardía de otro día.
  - **Qué devuelve**: solo ids: `recent_customer_ids`, `most_sold_product_ids` y `last_payment_method_id`. Nunca nombres, precios ni montos. Cada lista tiene como máximo `SUGGESTIONS_PER_LIST = 8` ids, y no hay parámetro de límite.
  - **Clientes recientes**:
    - Cuenta toda venta del negocio, sea cual sea su fecha; `on` no participa, así que una carga tardía recibe la misma lista que una normal.
    - Cada cliente aparece una sola vez, ordenado por su propia venta más reciente: la fecha más nueva primero, después el Sale number más alto.
    - Las ventas sin cliente quedan afuera; una a la que después se le asignó un cliente cuenta para ese cliente.
  - **Más vendidos**:
    - Suma la cantidad de las líneas (en centésimos, en la medida propia del producto, nunca "gramos" como supuesto) en la ventana [on − 29 días, on], los dos extremos incluidos: la misma ventana que Days left (`DAYS_LEFT_WINDOW`).
    - Las líneas de regalo quedan afuera. Los Archived products quedan afuera; los Hidden products siguen adentro, porque se pueden vender.
    - Un producto sin nada vendido en la ventana queda afuera.
    - Orden: la mayor cantidad vendida primero; un empate se resuelve por el nombre sin distinguir mayúsculas, y después por el id del producto.
    - Un producto sin Current price en `on` igual se sugiere: lo cotiza la pantalla con `priceSale`/`priceLines`, igual que si se eligiera de la lista completa. La lectura no tiene ninguna regla de precio.
  - **Último medio** (`SqlNewSaleSuggestions.last_paid_method`):
    - Cuenta solo una venta pagada entera en el momento (parte 3 de GH-1083): una con On-the-spot payment (un pago con `sale_id`) cuyo monto es igual al total de la venta, `coalesce(sum(sale_line.line_total), 0) + sale.shipping_charged`. Las ventas que quedan debiendo y las de $0 no tienen On-the-spot payment, así que no cuentan; una venta saldada después por Record payment tampoco, porque ese pago no tiene `sale_id`. Un Deposit (el pago parcial en el momento que agrega GH-1063, y que todavía nada registra) no es igual al total, así que nunca cuenta.
    - Se toma la venta pagada entera en el momento con el Sale number más alto, sea cual sea su fecha (orden por `sale.number` descendente, un solo resultado). Si el On-the-spot payment más nuevo es un Deposit, la respuesta sale de esa venta pagada entera; si no hay ninguna, es `null`.
    - Recién después de elegirla, si su Payment method está archivado, la respuesta es `null`. Nunca se usa una venta ni un medio más viejo, y la consulta nunca filtra los medios archivados.
    - La respuesta es el id del medio, nunca su nombre ni una marca de efectivo.
    - **Cómo se compara**: los totales de las líneas salen de una subconsulta con `GROUP BY sale_id` sobre `sale_line`, filtrada por `business_id`, nunca de un SUM correlacionado. Se comparan las columnas guardadas tal cual, porque un negocio tiene una sola Money scale; si `tests/architecture/test_money_adapters_scaled.py` exige `scaled()`, los dos lados llevan el mismo factor. Cada filtro por `business_id` y el join compuesto del medio quedan como estaban.
    - Cash, Money in y el uso por medio (`method_usage.py`, `payments_ledger.py`) no cambian, a propósito: un Deposit es plata recibida en su fecha con su medio, y ellos ya la cuentan desde la fila guardada.
  - **Sin historial**: un negocio sin nada que coincida recibe un 200 normal con `recent_customer_ids: []`, `most_sold_product_ids: []` y `last_payment_method_id: null`. Una lista más corta es solo una lista más corta.
  - **Rechazos**: solo un `on` que falta o está mal formado, con 422 `RequestInvalid`. Cualquier fecha bien formada (pasada, hoy o posterior) responde 200.
  - **Costo (§8)**: Más vendidos crece con la ventana, y Clientes recientes es una sola pasada lineal con GROUP BY. El Último medio es lineal en las líneas de venta del negocio, una vez por lectura de sugerencias (parte 3 de GH-1083), y un comentario en el adaptador lo dice. Sin índice nuevo. Lo decide el ADR de la parte 1 de GH-496, nombrado por fecha y slug.
- **Sale bill** (los hechos detrás del texto compartido):
  - El nombre del negocio, el Sale number, la fecha, de cada línea el producto, la cantidad, el monto y la regla (bulk, gift o ninguna: lista, VIP, Customer type y Special price se leen todas como ninguna), con el precio unitario en las líneas con Bulk price; el Shipping charged; el total; el estado de pago (paid, owed, none) con lo que todavía se debe de esta venta; y el Balance del cliente, o ninguno cuando la venta no tiene cliente. Una línea que llegó al Bulk price por la Bulk basis de la venta se lee igual que cualquier otra línea con Bulk price.
  - El nombre del negocio y los nombres de los productos son datos de la vendedora, y viajan exactamente como están guardados: nunca se escapan, se recortan ni se reescriben.
  - El estado de pago, lo que todavía se debe y el Balance salen de la única pasada de Settlement detrás del "still owing" del detalle, en la misma respuesta; nada vuelve a calcular el Settlement en otro lado.
  - Desde la parte 1 de GH-500, `bill_payment` toma el estado de la misma función `payment_state` que la lista y el detalle: un total de $0 sigue dando none (su propia primera rama), pagada da paid, y sin pagar o pagada en parte dan owed con el monto. El Sale bill se lee exactamente igual que antes, y sus tests existentes pasan sin editarlos.
  - El Balance es la cuenta entera del cliente al momento de leer el detalle, no en la fecha de la venta.
  - Es cerrado: no tiene campo para la nota, el nombre o el id del cliente, ningún id de venta o de línea, la marca VIP, el Customer type ni su nombre, una Pricing rule que no sea bulk o gift, costo, margen, medio de pago ni link. El Sale number no es un id: es el número propio del negocio. El negocio sale solo de la sesión.
  - Cuando no se puede calcular (también cuando los hechos de pago son inconsistentes, un `still_owed` imposible incluido), el detalle responde sin Sale bill y el resto del detalle no se ve afectado; el error nombra la regla incumplida y ninguna venta, cliente ni monto.
  - No se guarda ni se loguea nada de él.
- **Borrar** (en pantalla, "Void" desde el detalle de la venta, o Undo desde "Sale saved"; es el mismo borrado):
  - Un borrado definitivo, líneas y On-the-spot payment incluidos; no queda nada para listar ni restaurar. Su Sale number queda como hueco y nunca se vuelve a usar.
  - Sus gramos vuelven al stock y caen de nuevo en los Lots por fecha (ADR-0009). La respuesta dice los gramos devueltos por producto.
  - Los pagos posteriores que la habían saldado pasan a la siguiente deuda más vieja del cliente, o quedan como **Credit** (`payments.md`).
- **Rechazos** (ADR-0005, ADR-0008):
  - Son mensajes fijos que nunca repiten lo ingresado, la nota, montos ni nombres.
  - Cada uno lleva su propio `code` con espacio de nombres, listado en `web/src/api/contract.json` y verificado por `tests/test_refusal_codes.py`. Las reglas con código:
    - faltan líneas;
    - gramos inválidos;
    - regalo con Special price;
    - Special price en $0 o menos;
    - sin precio ese día;
    - envío negativo;
    - fecha futura;
    - un total por encima de $0 sin medio y sin quedar debiendo;
    - queda debiendo sin cliente;
    - nota demasiado larga;
    - asignar a una venta que ya tiene cliente;
    - un medio que ya no se ofrece o de otro negocio (`payment_method.unavailable`, 404);
    - venta, cliente o producto de otro negocio (no existe).
- **Aislamiento (ADR-0004)**:
  - El negocio sale de la sesión.
  - Toda tabla de ventas lleva `business_id`.
  - El Sale number es propio de cada negocio: dos negocios empiezan los dos en 1, y ni el número, ni el texto compartido, ni un error dejan que uno sepa cuántas ventas tiene otro.
  - La venta de otro negocio responde 404 al leer, asignar y borrar.
  - Las listas no muestran ninguna venta de otro negocio.
  - Un Customer-type price de otro negocio nunca cotiza una línea.
  - Las New sale suggestions se arman para un solo negocio y filtran cada sentencia por su `business_id`, la subconsulta de los totales de las líneas del Último medio incluida: la venta más nueva, el cliente más reciente o el medio archivado de otro negocio nunca cambian la respuesta ni se revelan, y una respuesta vacía se ve igual tenga o no ventas el negocio.
  - El Payment state y `still_owed` se calculan solo con el libro de los clientes listados del negocio de la sesión: la venta o el pago de otro negocio nunca aparecen ni cambian ningún `still_owed`.
  - Las rutas están en `tests/test_business_isolation.py`, la de las New sale suggestions incluida en su sembrador.

### En pantalla: New sale (`NuevaVenta`, `NuevaVentaCompu`)

- **Cómo se abre el formulario**:
  - desde el + de la barra del celular o el "+ New sale" de la barra lateral de la computadora, en cada Tab root, tarjeta y detalle (navigation.md, "La barra del celular y su +"; el botón flotante ya no existe);
  - o desde "New sale to <name>" en la ficha de un cliente, con ese cliente ya elegido.
  - Sin ningún producto con precio hoy, el formulario lo dice en el campo de producto, con la pista de los criterios 44 a 50. El + del celular no lleva ninguna línea de "qué falta" (navigation.md); en la computadora la dice el "+ New sale" de la barra lateral.
- **Un formulario** (navigation.md): sin barra, sin el + y sin barra lateral; se cierra con "Close".
- **Campos**:
  - la fecha: hoy por defecto, mostrada como "Today 02/10", nunca un día posterior;
  - el cliente;
  - una o más líneas. Cada línea tiene producto (elegido con el Selector, abajo), gramos, "Gift" y "Special price" (el total de la línea);
  - el Shipping charged;
  - la nota;
  - cómo se pagó: Paid · Owing y, bajo Paid, el medio en el campo "Payment method" (los medios del negocio).
- **No hay campo de Sale number**: el número lo asigna la app al guardar, nunca lo tipea la vendedora.
- **Todavía sin sugerencias**: la pantalla de hoy no lee las New sale suggestions; las muestran partes posteriores de GH-496.
- **El total de la venta** se muestra con los gramos vendidos y los gramos regalados.
- **Vista previa en vivo**:
  - Cada línea muestra su precio por gramo, su insignia de regla (lista, Bulk price, el nombre del Customer type, regalo, especial) y su total. El total de la venta se actualiza mientras la vendedora escribe.
  - La insignia con el nombre de un Customer type usa el mismo tono de acento que usaba la insignia VIP, y su texto es el nombre que puso la vendedora.
  - Aplica exactamente las reglas de cotización, redondeo y total de arriba, con las Pricing settings del negocio, el Customer type del cliente elegido, los Customer-type prices de la fecha y la Bulk basis de toda la venta.
  - **Una sola suma, igual que el dominio** (parte 1 de GH-1329): la Bulk basis de la vista previa sale solo de `bulkBasis` (`web/src/sales/pricing.ts`), con el mismo filtro que el dominio. `priceLines` cotiza todas las líneas de una vez y devuelve, en el orden de entrada, cada línea con su cotización o sin ninguna; `priceSale` la llama y suma el envío y los totales. New sale llama a `priceLines` una vez por dibujo, solo con los precios conocidos (abajo), armando cada línea solo con lo que tipeó la vendedora, sin interpretar nada más.
  - **Líneas sin cotizar**: una línea sin producto, sin cantidad o con cantidad de 0 o menos, con un Special price inválido, un regalo con monto, o sin precio ese día y sin Special price, no tiene precio en la vista previa y suma 0 a la Bulk basis. Las demás líneas se siguen cotizando y nunca cambian por ella.
  - **Una línea que llega a Bulk price solo por la suma** se ve como cualquier línea con Bulk price, en New sale, en el detalle y en el Sale bill: la misma insignia "bulk" y el mismo Bulk price por gramo. Nada dice que otra línea la ayudó ni cuánto falta para el mínimo, y no hay control, texto ni configuración nuevos.
  - **La lista de productos dentro de New sale** (`NuevaVentaProductos`, `productRows`), que ninguna ruta monta, sigue con la base por línea (`rowPrices` pasa un paso de línea y `pricedLineOf` su propia cantidad). Ninguna ruta la monta, así que nada de lo que se cobra la usa; alinearla queda para una parte posterior.
  - Muestra solo reglas que pueden aplicar ahora: con una regla apagada, su insignia nunca aparece.
  - Los precios (los Customer-type prices incluidos) y las Pricing settings se cargan al abrir el formulario y otra vez al cambiar la fecha; un cambio de fecha vuelve a cotizar cada línea con los Current prices de ese día. Elegir otro cliente vuelve a cotizar cada línea con su tipo.
  - El nombre del tipo de la insignia sale de la lista de Customer types; hasta que esa lista responde, una línea cotizada por su tipo muestra ya su precio y su total, sin insignia, y el precio no salta cuando aparece la insignia.
  - Los precios nunca se vuelven a consultar en vivo mientras la vendedora escribe.
- **Esperando precios**: mientras el formulario espera los precios al abrirse, muestra el estado de carga compartido (accounts.md, `Estados`). Al cambiar la fecha, el formulario queda en pantalla con todo lo tipeado; el precio, la regla y el total de cada línea muestran el estado de carga, nunca una cifra de relleno, hasta que llegan los precios de ese día, y entonces se vuelve a cotizar cada línea. Un cambio de fecha con la lista de productos de una línea abierta la deja abierta.
  - **Cuándo cotiza** (parte 3 de GH-1330; reemplaza la regla de la parte 1 de GH-1329): `pricesKnown` es `varietiesQuery.isSuccess && settingsQuery.isSuccess && !varietiesQuery.isPlaceholderData && !settingsQuery.isPlaceholderData`, es decir, la lectura de los productos de la fecha y la de las Pricing settings respondieron con éxito y ninguna muestra datos provisorios. Solo con `pricesKnown` New sale llama a `priceLines`; si no, no la llama, las vistas previas de las líneas son null y no se calcula ningún total, así que ninguna línea muestra un List price que después pasaría a Bulk price (criterio 71). `NO_RULES` ya no existe: nada cotiza nunca con las dos llaves apagadas por falta de respuesta.
  - **Mientras los precios no se conocen** (cargando o con una lectura fallida):
    - `validateSale` recibe `lines: []` y sus reglas que leen el total (la del medio) no se juzgan, nunca contra 0;
    - `combinedLineError` y `fieldForError` no dan ningún mensaje ni campo de sin precio (una sola condición `!pricesKnown` reemplaza la de nueva cotización), así que "<product> has no price for that date" nunca aparece por una lectura pendiente o fallida;
    - siguen corriendo los controles que no dependen de los precios: Special price inválido, gramos inválidos, producto faltante y Shipping charged;
    - la pista de nada para vender no se muestra (ver "Nada para vender en la fecha");
    - todo lo que tipeó la vendedora (cliente, líneas, gramos, Gift, Special price, fecha, Shipping charged, nota, Paid · Owing y medio) queda exactamente como lo tipeó; cuando vuelven las cifras, se calculan con lo que hay en ese momento.
  - **Cargando**: mientras ninguna lectura falló, el aspecto de carga de siempre (el `Loading compacto` del total, la carga de las cifras de las líneas y `aria-busy`) sigue a `!pricesKnown`. La fila del total conserva su alto. "Save sale" conserva su comportamiento de carga de siempre: esta parte no le agrega ni le saca ninguna traba.
  - **Si una lectura falla** (parte 3 de GH-1330): la falla es la primera de las dos lecturas con `isError && !isFetching` (la misma forma que `useNewSaleReads.ts`); una lectura en pausa cuenta como un error de red.
    - Un error de red, o una lectura en pausa, muestra `<SinConexion />` (el **Offline notice**) en el lugar de avisos que ya existe después de la nota, una sola vez, aunque un guardado fallido también haya marcado sin conexión.
    - Cualquier otro error muestra el error genérico (`ERROR_GENERICO_MENSAJE`) en el `campo__error` con rol de alerta que ya existe, una sola vez.
    - El aviso ocupa el lugar de las cifras: no se muestra ningún precio, insignia, total de línea ni total de la venta. No hay texto nuevo ni reintento.
    - Guardar no cambia: "Save sale" llega a `POST /sales` y el servidor decide la venta, su rechazo `sale.payment_required` en el campo del medio incluido, como siempre.
    - Una lectura posterior exitosa (por ejemplo, al cambiar la fecha) saca el aviso y muestra las cifras.
    - El dibujo aprobado de New sale no tiene este estado; su Design capture se informa como "not compared" y, si un dibujo lo cubre y difiere, lo decide el dueño (Drawing as guide).
- **El producto de una línea** (`NuevaVentaLinea`, desde la parte 4 de GH-581; el control está en selector.md):
  - **El campo**: es un Selector obligatorio, en el teléfono y en la computadora. Sus opciones son los productos que New sale ya carga, en el orden en que llegan; el Selector nunca las reordena. Con más de 8 opciones, la lista tiene búsqueda.
  - **Carga**: mientras esa consulta no se cargó con éxito (pendiente, fallida o reintentando), el campo queda en `loading`: deshabilitado, con su esqueleto, y la lista no se abre. Nunca parece vacío ni muestra el texto de conjunto vacío. El manejo de errores propio de New sale dice qué falló ("Si una lectura falla", arriba).
  - **Etiqueta y nombre accesible**: la etiqueta visible sigue siendo "Product" (`COMMON_TEXT.variety`). El nombre accesible sigue siendo por línea, sin cambios (`SALES_TEXT.lineVariety(n)`, por ejemplo "Line 1 product"), y el Selector lo recibe por su `accessibleName`; también nombra la lista ("Line 1 product options").
  - **Línea vacía**: una línea nueva sin producto muestra en el área del valor el texto de "elegir un producto" de siempre (`COMMON_TEXT.pickAVariety`, del Copy module y sin cambios), como `placeholder` del Selector: nunca es una fila de la lista ni se puede elegir, y el campo sigue siendo obligatorio. La lista se abre solo cuando la vendedora toca el campo.
  - **Agregar una línea** lleva el foco al campo de producto de la línea nueva y lo trae a la vista, sin abrir la lista. Enfocar el campo lo trae a la vista, como antes; el foco en el campo de búsqueda de la lista abierta nunca desplaza el formulario de abajo.
  - **En el teléfono**: tocar el campo abre la lista en una Sheet. La lista es su propia entrada del historial, en el nivel 1 sobre el formulario (`SheetLevel`, dentro del `SheetStackProvider` de `NuevaVenta`). Se dibuja fuera del formulario, y mientras está abierta el formulario de abajo queda `inert`: lo tapado no se puede tocar. Nunca choca con Pick a customer (`NuevaVentaCliente`, niveles 1 y 2): Pick a customer se muestra solo cuando la vendedora lo abrió, así que la lista de una línea nunca lo hace aparecer y las dos nunca están abiertas a la vez.
  - **En la computadora**: el mismo campo abre el desplegable del Selector con teclado, sin pulido dedicado (Phone first). Es uno de los dos únicos cambios de `NuevaVentaCompu`; el otro es el medio de pago (abajo).
  - **Elegir**: tocar un producto cierra la lista en el acto, el campo muestra su nombre y la vista previa de la línea sigue el Current price de ese producto. La línea guarda el nombre elegido junto con el producto. El foco vuelve al campo de producto, sin saltar a los gramos. Elegir otro producto en una línea que ya tiene uno lo reemplaza. Ese toque no es un volver y nunca hace aparecer "Discard the sale?".
  - **Sin productos**: cuando el negocio no tiene productos para ofrecer, la lista abierta muestra el mensaje de `emptyStates.selectorNoVarieties` ("No products yet. Add them in the Products tab."). La línea no tiene botón para crear: un producto se crea en la pestaña Products. Cerrar la lista conserva la venta.
  - **Nada para vender en la fecha** (parte 1 de GH-727; el lugar guardado al cambiar la fecha, parte 2 de GH-793; la pista que se promete es la del teléfono):
    - **La regla**: una función pura, `nothingSellable` (`web/src/sales/nothingSellable.ts`), decide sobre la lista de productos de la fecha de la venta (`GET /api/products?on=<fecha>`). Una lista vacía da `'noProducts'`; una lista en la que ningún producto tiene Current price da `'noPrice'`; cualquier otra da `null`. Un Special price es de la línea y nunca aparece en esa respuesta, así que nunca cuenta como Current price.
    - **Cuándo se calcula**: una sola vez en `NuevaVenta`, solo sobre una respuesta exitosa y no provisoria (`isSuccess && !isPlaceholderData`) para la fecha que muestra el formulario, y desde la parte 3 de GH-1330 solo con `pricesKnown`, así que una lectura de las Pricing settings pendiente o fallida también la oculta. Mientras los productos cargan, mientras se vuelven a pedir después de un cambio de fecha y cuando una de las dos consultas falló, no hay pista. Mientras se vuelven a pedir los productos después de un cambio de fecha que siguió a una pista, el lugar de la pista queda reservado y vacío, para que el formulario no salte, y no se lee ni se anuncia nada. Ante una falla, el campo de producto sigue en su estado de carga, así que nunca dice en falso "No products yet…"; desde la parte 3 de GH-1330 la falla la dice el aviso de lectura fallida de New sale ("Si una lectura falla"). Así nunca queda a la vista una pista vieja ni falta una que corresponde.
    - **El lugar guardado** (parte 2 de GH-793): `NuevaVenta` calcula `reservedHint`, que es `nothingSellable` sobre la respuesta provisoria (`isPlaceholderData`) y `null` en cualquier otro momento, y se lo pasa solo a la línea abierta, junto a la pista. Cuando no es `null` y la pista real no se muestra, `NuevaVentaLinea` dibuja una copia oculta: el mismo `p.pie.nueva-venta__sin-vendible`, con el mismo ícono y la frase de ese caso, con `aria-hidden="true"`, `visibility: hidden` en línea y sin `id`, así que ningún `aria-describedby` apunta a ella y el Selector no recibe ninguna descripción nueva. La pista y su copia salen de un solo componente de la línea, `NothingSellableHint`, así que comparten caja, ícono y frase por construcción: la copia ocupa el mismo alto que la pista y nunca está en pantalla. Nunca se dibuja mientras la página se abre (el estado de carga compartido), nunca después de una respuesta con algo para vender, y nunca mientras la lista de productos de la línea está abierta en el caso sin productos (igual que la pista, ver "Sin repetir la frase"). Tampoco queda cuando la consulta del día nuevo falla: una respuesta fallida ya no es una recarga, así que el lugar cae y el formulario puede subir. Los colectores de texto del chequeo `mobile` la saltean porque filtran con `checkVisibility({checkVisibilityCSS:true})`.
    - **Qué dice**: sin productos para ofrecer en la fecha, "No products yet…" (`emptyStates:selectorNoVarieties`, el mismo texto de la lista vacía). También cuando todos los productos del negocio están archivados, porque un **Archived product** no se ofrece en New sale (`GET /api/products?on=` lo deja afuera). Con productos pero ninguno con Current price en la fecha, "Add a price to a product so you can sell", la misma frase que la barra lateral de la computadora: sale de `NO_PRICE_HINT` en `copy/sales.ts`, importada y nunca copiada. Con al menos un producto con Current price en la fecha, no hay pista, y los productos sin precio no se explican de a uno.
    - **Sin repetir la frase**: en el caso sin productos, mientras la lista de productos de la línea está abierta (la Sheet en el teléfono o el desplegable en la computadora), la pista se corre, así "No products yet…" nunca está dos veces en pantalla. Al cerrar la lista vuelve. El lugar guardado sigue la misma regla: con la lista abierta tampoco se dibuja, y al cerrarla vuelve si los productos todavía se están volviendo a pedir. En ningún momento hay más de un texto con la frase, oculto o no.
    - **Dónde**: una sola línea con el **Attention icon** (decorativo) y la frase, arriba del Selector de producto de la línea abierta, y solo ahí: una venta con varias líneas muestra una sola pista, nunca una por línea, y abrir otra línea la lleva a esa. Está atada al Selector con `aria-describedby`, así que la tecnología de asistencia la lee con el campo; una línea cerrada no tiene ni la pista ni la referencia. Aparece sin ningún toque, también la primera vez que se abre el formulario. No tiene rol de alerta ni de estado y no se ve como un rechazo.
    - **Sigue la fecha**: cambiar la fecha la actualiza para el día elegido, en los dos sentidos; mientras llega la respuesta del día nuevo no se muestra ninguna. Si el formulario mostraba una pista, su lugar queda guardado y vacío hasta que llega la respuesta. Un cambio de un día sin precio a uno con precio igual sube el formulario cuando llega la respuesta: es el contenido que cambia (la pista se va, como corresponde), no un salto.
    - **Solo informa**: no lleva link ni atajo; arreglarlo sigue estando en Products, donde viven un producto y sus Price entries. Nunca impide guardar: "Save sale" sigue habilitado con la pista a la vista y nada de lo que el formulario acepta cambia. La línea cuyo producto no tiene precio en la fecha sigue mostrando "<product> has no price for that date", como antes; las dos pueden verse a la vez.
    - **Al ras, con lugar guardado solo al cambiar la fecha**: la pista va pegada al campo, se parte en varias líneas cuando hace falta y nunca se corta ni se acorta. No reserva alto cuando no está, salvo mientras se vuelven a pedir los productos después de un cambio de fecha que siguió a una pista: ahí la copia oculta guarda su alto (decisión de la parte 2 de GH-793 sobre el lugar de alto reservado).
    - **En la computadora**: no se promete ni se agrega ningún test ni dibujo; como la línea es compartida, la pista y su lugar guardado también se dibujan ahí, sin pulido dedicado (Phone first). La barra lateral conserva su única línea de precio faltante, sin ningún cambio.
  - **Un producto que ya no se ofrece**: en una línea existente cuyo producto ya no se ofrece (archivado), el campo recibe `selected` con el nombre que trae la línea y lo muestra con la marca "no longer available"; la fila cerrada de la línea también muestra ese nombre. La lista nunca lo ofrece como elección nueva. El rechazo de esa línea conserva su texto y sigue impidiendo guardar. Elegir un producto ofrecido saca la marca.
  - **Nada se pierde**: la línea conserva el nombre accesible por línea, el traer a la vista al enfocar, el foco al agregar una línea y el rechazo ante un producto que ya no está.
- **Cómo se pagó** (`SelectorPago`, desde la parte 5 de GH-581; el control del medio está en selector.md y la lista en payment-methods.md):
  - **El estado**: "Paid · Owing" es un `SegmentedChoice` cuyas opciones salen de un Fixed set declarado en `fixedSets.ts` con el motivo "fixed set: payment state, which is not a method". Conserva el aspecto y el comportamiento de los botones de pago de antes; su único agregado es `touch-action: manipulation` y `user-select: none`, que no cambia cómo se ve. El estado deshabilitado y la descripción de cada opción viven en una capa aparte por valor (`optionState`), nunca en el Fixed set.
  - **Al abrir**: lo que la pantalla elegía al abrir para la opción vieja Cash lo elige ahora para Paid; el medio arranca siempre vacío.
  - **El medio**: bajo Paid aparece un Selector obligatorio con la etiqueta "Payment method", la misma entrada del Copy module que usa Record payment (payments.md). Sus opciones son los medios ofrecidos del negocio (`GET /api/payment-methods`, sin caché vieja), en el orden que guarda el servidor; los valores son los ids y cada medio se muestra por su nombre, sin ícono. Salen de la única lista de opciones de medio, armada por `usePaymentMethodOptions()` (`web/src/sales/paymentMethods.ts`), que comparten New sale y Record payment. Esa lista nunca se declara en `fixedSets.ts`. El campo no tiene valor por defecto, ni opción "Select…", ni `placeholder`, ni fila para borrar: vacío, muestra solo su etiqueta. Con más de 8 medios ofrecidos, la lista tiene búsqueda.
  - **Carga**: mientras la lista de medios no se cargó con éxito, el campo queda en `loading`: deshabilitado, con su esqueleto, nunca vacío ni con el texto de conjunto vacío.
  - **La lista no carga** (decisión 21 del humano): sin conexión se muestra el aviso "Sin conexión" de Estados; con un error del servidor la lista dice "Could not load the payment methods. Tap to try again." y tocar el campo de nuevo vuelve a leerla. En los dos casos se conserva todo lo tipeado; si sigue fallando, la vendedora puede dejarla en Owing y registrar el pago después, o cerrar.
  - **Bajo Owing** el medio no se muestra ni se pide.
  - **Sin restos**: pasar de Paid a Owing y volver a Paid deja el medio vacío otra vez.
  - **En el teléfono**: la lista de medios es su propia entrada del historial, en el nivel 1 sobre el formulario, dentro del `SheetStackProvider` de `NuevaVenta`. Se dibuja en el mismo `listHost` que las listas de las líneas, fuera del formulario, que mientras tanto queda `inert`. Volver o "Close" con la lista abierta cierran solo la lista; nunca preguntan "Discard the sale?". Elegir un medio no cambia la condición de "Discard the sale?".
  - **En la computadora**: el desplegable del Selector con teclado; Escape cierra solo el desplegable.
  - **Sin medio al guardar**: con Paid y un total por encima de $0, "Save sale" sigue habilitado. Este control corre después de los rechazos de las líneas, del de "sin líneas" y del de envío. Tocar "Save sale" sin medio no guarda nada y no entra en el estado de guardado en curso. Muestra "Choose how they paid." junto al campo, con el **Attention icon** al lado (`FieldRefusal`), y lleva el foco de la vendedora al campo. La frase sale del Copy module y desaparece apenas se elige un medio. Una venta de $0 se guarda sin medio, como antes. Mientras los precios no se conocen (parte 3 de GH-1330), este control no se juzga, porque no hay total: el guardado llega a la API y el rechazo `sale.payment_required` se muestra en el campo del medio, como siempre.
  - **Sin estado elegido**: si no está elegido ni Paid ni Owing, el guardado se rechaza como antes.
  - **Un medio que dejó de ofrecerse con el formulario abierto** (una socia lo archivó o lo eliminó): lo que se manda a la API es `{kind: "owing"}` o `{kind: "paid", payment_method_id}`, y un medio archivado, eliminado o de otro negocio responde 404 `payment_method.unavailable`. El formulario conserva todo lo tipeado, el campo muestra el medio elegido con la marca "no longer available" (en New sale solo la marca, sin frase propia) y la lista se vuelve a leer. Elegir un medio ofrecido saca la marca.
- **Gift y Special price se excluyen**:
  - Elegir uno limpia y deshabilita el otro, y apagarlo libera el otro.
  - Special price no acepta $0.
  - El rechazo de regalo con Special price del dominio queda como respaldo inalcanzable.
- **Sin precio ese día**: con los precios conocidos (`pricesKnown`), una línea cuyo producto no tiene Current price en la fecha de la venta muestra "<product> has no price for that date". El nombre sale de la propia línea en pantalla. Una lectura pendiente o fallida nunca lo muestra.
- **Cliente y pago van de la mano**, cambie el que cambie último:
  - Owing está disponible exactamente cuando hay un cliente elegido. Si no, queda deshabilitado (el `disabled` nativo) y muestra "To leave it owing, pick a customer".
  - Sacar el cliente o elegir "No customer" con Owing seleccionado deja cómo se pagó sin seleccionar. Nunca vuelve solo a Paid ni a un medio.
  - Una venta de $0 no necesita medio.
- **Guardar**:
  - Si sale bien, la app abre el detalle de la venta tal como lo respondió la API, con el aviso "Sale saved".
  - Mientras el guardado está en curso, las líneas y "Add another product" quedan `inert`: no se puede abrir ninguna línea ni la lista de su producto, así que la respuesta del guardado nunca desmonta una lista abierta. El estado de carga de "Save sale" no cambia.
  - Un rechazo se muestra sobre su campo y conserva todo lo tipeado. Cuando un rechazo lleva el foco a un campo de una línea, se aplica una sola vez, después de que se levanta ese bloqueo; un pedido de foco ya servido o viejo nunca vuelve a llevarse el foco.
  - Un precio que borró una socia antes de guardar: el guardado se rechaza y la línea muestra el mensaje de sin precio.
  - Un precio, un Customer-type price, el tipo del cliente o las Pricing settings cambiados antes de guardar: el guardado pasa y el detalle muestra lo que se guardó.
  - Un cliente o un producto que no se encuentran al guardar muestran la línea genérica y conservan el formulario.
  - Una lectura de precios fallida nunca traba el guardado ("Si una lectura falla", arriba): el servidor decide la venta.
- **Salir**:
  - "Close", o el gesto de volver del sistema, después de haber cargado una línea, un cliente, envío o una nota, pregunta "Discard the sale?", con "No, keep entering" y "Yes, discard it".
  - "No, keep entering" deja a la usuaria en el formulario con todo intacto; el siguiente gesto de volver vuelve a preguntar.
  - Un formulario sin tocar se cierra en el acto.
  - Con una hoja abierta sobre el formulario (Pick a customer, o New customer adentro, la lista de productos de una línea o la lista de medios), volver hace exactamente lo que hace el "Close" propio de esa hoja: cierra solo la hoja de arriba y el formulario conserva todo lo tipeado. Nunca pregunta "Discard the sale?".
  - Con la hoja "Add expense" abierta sobre la venta (solo en el teléfono), volver, "Close" y el Back de la franja cierran solo esa hoja y la venta conserva todo lo cargado. La referencia es `expenses.md`; la regla de la hoja sobre un formulario está en la [ADR 20261114](../adr/20261114-a-form-opened-over-a-form-keeps-the-screens-one-leave-guard-and-points-its-dirty-flag-and-floor-at-the-form-on-top.md).
  - No hay borradores ni guardado automático. La venta en curso vive solo en la memoria de la app abierta: una recarga, o cerrar la pestaña, la pierde.
- **Pick a customer** (`NuevaVentaCliente`):
  - Una hoja sobre la venta, que aparece solo cuando la vendedora la abre.
  - Ofrece buscar por teléfono o por parte del nombre, "No customer" y "New customer", que crea el cliente y lo usa. "New customer" es el mismo formulario que en Customers: solo el nombre es obligatorio; el teléfono es opcional; VIP solo mientras VIP customers está encendido (customers.md); sin canal.
  - Muestra la marca VIP de un cliente solo mientras VIP customers está encendido.
  - Sus resultados muestran el estado de carga compartido antes de su primera respuesta.
  - Cerrar la hoja solo vuelve al formulario.
- **"Sale saved"** (`Estados`):
  - Lleva **Undo** y ningún monto ni nombre. Se anuncia como un toast y dura unos pocos segundos fijos.
  - Undo borra la venta sin confirmación y vuelve a Sales. Su Sale number queda como hueco, sin ningún aviso agregado. Undo es una acción aparte de Void y no se renombra.
  - **El resultado de Undo** es el tipo `undoResult` del aviso flotante (`FlashMessage` `{kind: 'undoResult', result}`), dibujado dentro del área de avisos flotantes de siempre (`.aviso-flotante`), y siempre con un elemento que ya existe, nunca con texto nuevo:
    - **Sacada** (`deleted`): el aviso de éxito (`AvisoExito`) "Sale deleted · the grams go back to stock" (`common:saleDeletedGramsBack`).
    - **Ya no estaba** (`gone`): el aviso "That is gone. The list is up to date." (`GONE_NOTICE`, con `Notice` de tipo notice).
    - **Sin conexión** (`offline`): el aviso sin conexión de Estados (`SinConexion`).
    - **Falla** (`failed`): el error genérico de Estados (`ErrorGenerico`).
    - Los cuatro duran 2,5 s (`DEFAULT_TOAST_MS`), como cualquier otro toast, y se van solos. Un aviso posterior reemplaza al resultado en el acto: nunca hay dos a la vez. Una falla o un sin conexión nunca muestran el texto de éxito.
    - Esta parte solo agrega el dibujo de los cuatro resultados; los conecta a Undo una parte posterior de GH-869. Hasta entonces la vendedora no los ve.
  - Una vez que el aviso se fue, la forma de deshacer es "Void", en el detalle de la venta.
  - Nunca contiene el botón Share/Copy; ese vive en el detalle de la venta.

#### New sale en el teléfono

![NuevaVenta](../assets/screens/NuevaVenta.webp)

Solo el diseño del teléfono; `NuevaVentaCompu` mantiene el suyo, salvo el desplegable del Selector en el producto de cada línea y en el medio de pago.

- **Pantalla completa, tres zonas**: un encabezado fijo, un cuerpo que se desplaza y un pie fijo.
- **Encabezado**: fijo, nunca se va al desplazar; "Close" y la fecha. El campo de fecha tiene al menos 16 px y al menos 44 px de alto.
- **Cuerpo**: se desplaza entre encabezado y pie, en este orden: el cliente, las líneas, el Shipping charged, la nota, el lugar de avisos (donde va el aviso de una lectura de precios fallida, parte 3 de GH-1330) y, al final, cómo se pagó (Paid · Owing y, bajo Paid, el campo "Payment method"). Se desplaza de modo que cómo se pagó, el campo del medio con su frase de rechazo, y la línea "To leave it owing, pick a customer" debajo, quedan enteros a la vista por encima del pie; esa línea tiene el margen lateral normal de la pantalla.
- **Pie**: fijo al alcance del pulgar, por encima del teclado y del indicador de inicio. Contiene el total de la venta, los gramos vendidos y regalados en una línea compacta, y "Save sale". Con el teclado abierto se achica al total y el botón y sigue visible. Su aspecto exacto lo decide diseño. Mientras los precios no se conocen, el total no muestra ninguna cifra y su fila conserva su alto.
- **Una línea**: un único diseño fijo en todo ancho de teléfono de 320 a 430 px y con el texto al 130 %, nunca elegido midiendo la pantalla. Primera fila: el producto (el campo del Selector, con la etiqueta "Product", el valor y un chevron) y los gramos. Debajo: "Gift", una fila con interruptor de al menos 44 px de alto, y "Special price". Debajo de eso: el precio por gramo, la insignia de regla y el total de la línea. La insignia con el nombre de un Customer type nunca desborda: un nombre largo se corta con puntos suspensivos dentro de la insignia (un modificador de la insignia compartida, solo con tokens), nunca empuja el total fuera de la línea, y el nombre completo sigue siendo el texto de la insignia y su nombre accesible.
- **La pista de nada para vender** (parte 1 de GH-727): en la línea abierta, arriba del campo de producto, una sola línea con el Attention icon cuando no hay nada para vender en la fecha (ver "Nada para vender en la fecha" arriba). Texto chico atenuado, alineado al inicio, al ras del campo, con el espacio entre ícono y frase de un token; se parte en varias líneas y nunca se corta. Mientras se vuelven a pedir los productos después de un cambio de fecha que siguió a una pista, su lugar queda guardado y vacío, así el producto, los gramos y todo lo de abajo no se mueven bajo el pulgar (parte 2 de GH-793).
- **Ningún campo desborda ni queda recortado** a 320 px ni con el texto al 130 %.
- **Objetivos táctiles**: las opciones Paid · Owing, "Add another product" y los botones de diálogo miden al menos 44 px de alto; todo campo tiene al menos 16 px. La lista de productos de una línea y la de medios siguen las medidas del Selector (filas y búsqueda de 44 px, texto de 16 px).
- **Teclados**: gramos `inputmode="decimal"`; pesos (envío, Special price) `inputmode="numeric"`; los campos de una línea llevan `enterkeyhint` para que la tecla de acción del teclado avance entre ellos.
- **Other things to record** (partes 3 y 4 de GH-725; la referencia del formulario de gasto es `expenses.md`):
  - **La fila y su único tile**: una fila bajo el pie, "Other things to record", con un solo botón, "Expense" (ícono de recibo). Solo en el teléfono. Siempre se ofrece, también en una New sale sin líneas, así que el formulario de gasto queda a 2 toques de cada Tab root (el + de la barra → "Expense", navigation.md, criterio 1). Mientras el guardado de la venta está en curso, la fila queda `inert` y no hace nada.
  - **El formulario, sobre la venta**: "Expense" abre el formulario de gasto en el lugar, como una Sheet sobre la venta, que sigue montada debajo con todo lo cargado. La Sheet es una entrada del historial sobre New sale (nivel 1; sus propias listas de Selector se abren en el nivel 2). "Close", el Back de la franja y el gesto de volver del sistema son la misma acción: cierran solo la Sheet y vuelven a New sale en un movimiento, sin preguntar "Discard the sale?" por la venta.
  - **La venta en curso vive en memoria**: no hay borradores ni guardado automático. "Como la dejé" vale solo dentro de la misma sesión: una recarga pierde la venta y lo tipeado en el gasto.
  - **La franja "Sale in progress"**: con al menos una línea con producto elegido, la Sheet muestra arriba la franja "Sale in progress · N products · total · Back", donde N cuenta las líneas con producto y el total es el total de la venta tal como lo muestra el pie. Sin ninguna línea con producto, la franja no se muestra. Mientras la venta se vuelve a cotizar (por ejemplo, porque llegan los precios), y mientras los precios no se conocen por una lectura fallida (parte 3 de GH-1330), la franja muestra un estado sin monto en lugar del total, nunca una cifra de relleno, y vuelve a mostrar el total cuando la cotización termina.
  - **"Expense recorded"**: guardar el gasto cierra la Sheet y vuelve a New sale con la venta intacta. Si la venta tiene al menos una línea con producto, el toast de éxito dice "Expense recorded"; si no, el formulario muestra su propio "Expense saved". El toast se arma para mostrarse después de salir de la Sheet, así que aparece ya de vuelta en New sale, y se va como cualquier otro toast de éxito de la app (su duración y su descarte no cambian, navigation.md). No lleva monto ni nombre.
  - **Cruzar 900 px con la Sheet abierta**: si el diseño pasa a computadora (girar o agrandar la ventana), la Sheet se cierra; lo tipeado en el gasto se pierde y la venta se conserva.
  - **La computadora**: no tiene la fila ni la franja, y `NuevaVentaCompu` no cambia.
- **Dibujo**: los dibujos de New sale de `docs/product/design-system/pantallas/` muestran los dos campos del Selector cerrados:
  - El campo de producto de la línea aparece en `NuevaVenta.dc.html` y `NuevaVentaOscuro.dc.html`.
  - Paid · Owing y, bajo Paid, el campo "Payment method" aparecen en los dibujos de computadora `NuevaVentaCompu`, `NuevaVentaClienteCompu` y sus versiones oscuras. Es el único cambio de esos dibujos.
  - Las listas abiertas no se dibujan: las juzga el chequeo `mobile`.
  - La pista de nada para vender no se dibuja ni tiene fila propia en el registro de pantallas; sus dos estados recorridos en el chequeo `mobile` llegan con #793. Su lugar guardado tampoco se dibuja: nunca está en pantalla y conserva la disposición aprobada de New sale.
  - El dibujo del paso de cobro del teléfono (`NuevaVentaCobrar`, `NuevaVentaCobrarOscuro`) no se actualizó. Todavía muestra chips "Cómo paga" con Efectivo por defecto, "Queda debiendo" como medio y una línea "10 % pagando en efectivo" sin regla escrita. Rige el campo Selector obligatorio de arriba (decisión 21 del humano).
  - El encabezado "Prices of <type>" del dibujo sugiere un solo juego de precios para toda la venta; la cotización es por línea, y gana esta definición.
  - La Bulk basis de la venta entera (parte 1 de GH-1329) no se comparó con ningún dibujo aprobado: no cambia ninguna disposición, control ni texto, así que nada debería apartarse de él. Las capturas de NuevaVenta, NuevaVentaOscuro y VentaEnCurso se leen como la misma pantalla de antes; el registro no tiene fila para una venta de varias líneas en Bulk price.
  - El estado de lectura de precios fallida (parte 3 de GH-1330) no tiene dibujo aprobado: queda sin verificar, no como coincidencia. Si un dibujo lo cubre y la pantalla difiere, lo decide el dueño.
  - El resultado de Undo no se comparó con ningún dibujo: si un dibujo del aviso con el resultado de Undo existe y difiere, lo decide el dueño (Drawing as guide).
  - Ante una diferencia, ganan esta definición y los ADRs (Drawing as guide).

### En pantalla: Sales (`Sales`)

- **Una Tab root** (navigation.md): la barra con su + en el celular, o la barra lateral y su "+ New sale" en la computadora.
- **Períodos**: Today · Week · Month · Dates, en hora de Argentina.
  - Week es la semana de lunes a domingo que contiene hoy.
  - Month es el mes calendario actual.
  - Dates abre en el primer y el último día del mes actual. El inicio no puede quedar después del fin.
- **El total y la cantidad del período**:
  - cómo se muestran (el encabezado de sección de la pestaña) se define en [sales-summary.md](sales-summary.md);
  - el total es la suma de los totales de las ventas mostradas, pagadas o no, envío incluido;
  - la cantidad es de ventas, no de líneas;
  - el total nunca se presenta como **Profit** ni como **Cash**.
- **Cada venta** es una tarjeta (`SaleCard`), una por venta y en todo ancho. `payment-state.md` ("La tarjeta de Sales") es su definición.
  - Muestra, en este orden: el cliente o "No customer", la primera línea más "+N more", el total, el chip del Payment state y la fecha dd/mm.
  - No hay marca VIP, ni gramos, ni "owes you", ni Sale number.
- **Carga**: antes de su primera respuesta, la lista muestra el estado de carga compartido, nunca una pantalla en blanco.
- **En el teléfono**:
  - cada pestaña de período mide al menos 44 px de alto;
  - con el texto normal, las cuatro pestañas comparten una fila en partes iguales; cuando no entran (por ejemplo a 320 px o con el texto al 130 %) pasan a celdas de igual ancho, de a dos, cada una de al menos 44 px de alto; nunca desplazamiento horizontal, nunca una etiqueta acortada;
  - la pestaña elegida se marca con algo más que el color;
  - los dos campos de fecha de Dates tienen al menos 16 px y al menos 44 px de alto y nunca desbordan a 320 px ni con el texto al 130 %.

### En pantalla: Sale #N (`VentaDetalle`, el detalle de la venta)

![VentaDetalle](../assets/screens/VentaDetalle.webp)

- **Un detalle** (navigation.md): la barra con su + en el celular, o la barra lateral en la computadora, y "‹ Sales". El detalle no dibuja ningún control de volver propio: su camino de vuelta es la flecha del marco.
- **Título**: "Sale #N", del Copy module, en el encabezado del detalle, con "‹ Sales" como camino de vuelta. Sin ceros a la izquierda, sin prefijo y sin separador de miles: la primera venta se lee "Sale #1". Es texto plano que se puede seleccionar y copiar: no es un botón ni una insignia, y el color no lleva su significado. Igual en claro y en oscuro. En la computadora va en el mismo lugar, sin pulido dedicado (Phone first). La palabra "Venta" del dibujo cede ante el Product language (Drawing as guide).
- **Carga**: mientras carga la venta, muestra el estado de carga compartido (accounts.md, `Estados`), nunca una página en blanco. El título queda vacío: nunca un número de relleno ni "Sale #0".
- **Muestra**:
  - la fecha de la venta, debajo del título, como dd/mm, sin año;
  - el total;
  - de cada línea el producto, los gramos, el precio por gramo, la insignia de regla y el total de la línea;
  - el envío, la nota, cómo se pagó, y el cliente o "No customer".
- **La fila inferior de una línea** (el precio por gramo, la insignia de regla y el total de la línea):
  - un nombre de Customer type largo se corta con puntos suspensivos dentro de la insignia, igual que en New sale, y el nombre completo sigue siendo su texto y su nombre accesible;
  - cuando no entra a lo ancho (por ejemplo a 246 px), la fila pasa a una segunda línea y la insignia baja sola debajo, en lugar de ensanchar la pantalla: el detalle nunca se desplaza en horizontal, y el precio por gramo y el total quedan cada uno entero en una línea, nunca partidos.
- **Las insignias de regla registradas** ("VIP", "bulk", y el nombre del Customer type tal como estaba al guardar) muestran siempre lo que se registró, diga lo que diga hoy las Pricing settings, y aunque el tipo se haya renombrado o eliminado. Son historia (ADR-0003). Una línea que llegó al Bulk price por la Bulk basis de la venta muestra la misma insignia "bulk" que cualquier otra.
- **La fila de acciones** (`.venta-detalle__acciones`): el botón del Sale bill y, cuando corresponde, Assign customer. Desde la parte 2 de GH-055 ya no tiene el tacho.
- **Compartir el Sale bill** (Share / Copy): ver "Sale bill" abajo.
- **Assign customer**:
  - Se muestra solo cuando la venta no tiene cliente, y abre Pick a customer sin "No customer".
  - El gesto de volver del sistema con su hoja abierta hace lo que hace el "Close" propio de la hoja: cierra solo la hoja y no pregunta nada.
  - Si sale bien, el aviso "Customer assigned".
  - Si alguien asignó uno antes, "This sale already has a customer." y el detalle se actualiza.
  - Después de asignar, el detalle se vuelve a leer del servidor, para que el Sale bill traiga el Balance del cliente recién asignado; nada arma el detalle a mano en el front. El Sale number no cambia, y las líneas conservan su precio y su regla.
- **Void** (parte 2 de GH-1055): la anulación confirmada y definitiva de una venta registrada, desde su detalle. Es el mismo borrado que hace Undo (ver "Borrar" en Comportamiento).
  - **El botón**: un `Boton` de la variante `secondary` (la superficie suave que ya existe, sin variante ni estilo nuevo), con el ícono `tacho` y el texto visible "Void" (`sales:detail.void`). La palabra lleva el significado; el ícono acompaña.
  - **La fila inferior**: va solo en `.venta-detalle__botones`, después de la fila de acciones y dentro del cuerpo del detalle. La fila es una grilla con `grid-auto-flow: column` y `grid-auto-columns: 1fr`, una columna por botón: hoy "Void" es su único hijo y ocupa toda la fila; "Edit sale" (#561) va a entrar como primer hijo, y entonces quedan dos columnas iguales con Void segundo.
  - **El color**: el texto, y con él el ícono, va en `--negativo`, puesto por una regla limitada a `.venta-detalle__botones`; sin hex sueltos y nunca un botón rojo relleno.
  - **Toque**: mide al menos 44 px de alto (`--alto-tocable`). `touch-action: manipulation` y `user-select: none` van solo sobre el botón de esa fila y sobre los botones de su confirmación (`.venta-detalle > .confirmacion button`); `Boton` y `ConfirmDialog` no cambian para el resto de la app.
  - **Dónde se muestra**: en toda venta cargada, sin ninguna condición: saldada, sin cliente, o con su cliente o un producto archivados. Mientras carga y cuando la venta no se encuentra, no hay botón.
  - **La confirmación** (`Before deleting`, el `ConfirmDialog` de siempre sobre el detalle): nombra la fecha, el monto y el total de gramos de sus líneas que vuelven al stock, regalos incluidos. Por ejemplo: "Delete the $ 11.000 sale from 02/10? 4 g go back to stock." Debajo, "This can't be undone". Los botones son "No, keep it / Yes, void" (`sales:detail.yesVoid`), en el orden y con el énfasis de siempre: "Yes, void" conserva su aspecto destructivo y "No, keep it" no se destaca más. En el teléfono, los dos miden al menos 44 px de alto.
  - **En el teléfono**, esa confirmación se dibuja en la capa única de toda confirmación, sobre la barra inferior y las hojas, y la app de atrás no recibe toques ni foco mientras está abierta (ADR [20261126-on-the-phone-every-confirmation-is-drawn-in-one-layer-above-the-bar-and-sheets](../adr/20261126-on-the-phone-every-confirmation-is-drawn-in-one-layer-above-the-bar-and-sheets.md)).
  - **Salir sin anular**: "No, keep it", el "Close" del diálogo y el gesto de volver del sistema son la misma acción: cierran el diálogo sin borrar nada y dejan a la vendedora en el mismo detalle.
  - **Después**: el aviso "Sale deleted" y de vuelta a Sales, como antes. El botón dice "Void" y el resultado dice "deleted": es un seguimiento conocido, fuera de esta parte.
  - **Dos toques**: Void y después "Yes, void"; anular nunca es un solo toque. No hay Undo después de anular: la venta se vuelve a registrar desde New sale, y "This can't be undone" lo avisa.
  - El texto nunca menciona deuda ni Credit; la cuenta del cliente muestra el efecto después (`payments.md`).
  - **Dibujo**: `VentaDetalle.dc.html` dibuja "Anular" en la fila inferior junto a "Editar venta", solo texto y con un borde; el botón construido lleva el ícono `tacho` y la superficie `secondary` de `Boton`, como aceptó el dueño (decisión 1 de la parte 2 de GH-1055). `Estados.dc.html` (el tacho solo de ícono y "Sí, borrala" en `Antes de borrar`) y `VentaDetalleCompu.dc.html` ("Borrar venta") quedan desactualizados en esto; una Design capture que muestre esa diferencia no es un hallazgo.
- **Una venta que ya no existe** sigue accounts.md:
  - abrirla muestra "That is gone." con "Back to Sales", sin ningún número;
  - asignar, anular o deshacer muestra "That is gone. The list is up to date."
- No van nombres, notas ni montos a la consola ni al almacenamiento del navegador, y ningún id de negocio aparece en una URL.

### Sale bill (en el detalle de la venta)

Un Sale bill corto en texto plano de una venta, que la vendedora le manda al cliente en un toque. Solo hechos, nunca una factura.

**El texto**, en orden (las palabras fijas son las de la app, en inglés):
1. El nombre del negocio, y en una línea nueva `Sale #N · dd/mm` (el Sale number y la fecha, sin año). Una línea en blanco.
2. Una línea por cada línea de la venta:
   - lista, VIP, Customer type o Special price: `{product} {quantity} {unit} · {amount}`;
   - Bulk price (también la que llegó por la Bulk basis de la venta): `{product} {quantity} {unit} · bulk price {unitPrice}/{unit} · {amount}`;
   - regalo: `{product} {quantity} {unit} · Gift · $ 0`.
3. `Shipping · {amount}`, solo cuando el Shipping charged está por encima de $0.
4. Una línea en blanco, después `Total · {amount}`.
5. La línea de pago: "Paid" cuando la venta se pagó entera, en el momento o después, sin nombrar el medio; `Still owed on this sale: {amount}` cuando todavía se debe algo de ella, en parte o entera; ninguna cuando el estado de pago es none.
6. La línea de Balance: `Your balance: {amount}` cuando el Balance está por encima de $0; `In your favor: {amount}` para un Credit, como su valor absoluto.

**Líneas que pueden faltar**: el envío cuando es $0; la línea de pago cuando el estado es none; la línea de Balance cuando la venta no tiene cliente o el Balance es exactamente $0.

El Balance es la cuenta entera del cliente al momento de compartir, no en la fecha de la venta; para una venta compartida más tarde los dos pueden diferir, y es a propósito.

**El Sale number** del Sale bill es siempre el mismo que el del título del detalle, de la misma respuesta.

**Formatos**:
- Las cantidades se formatean a partir de centésimos enteros, nunca de un float: separadores argentinos, sin ceros finales (0,01 · 0,1 · 1,05 · 3,5 · 1.000). La forma en que la app ya muestra los gramos se lee exactamente igual que antes.
- La plata se lee `$ 11.000`, nunca con el formato del **Catalog**.
- El Sale number se lee sin ceros a la izquierda, sin prefijo y sin separador de miles.

**La entrada de unidad**: la unidad es una sola entrada con clave del Copy module, "g", hasta que #318 la haga configurable. Cada palabra fija del Sale bill vive en el Copy module (grupo `saleBill`), "Sale #N" incluido; ningún módulo del Sale bill tiene un literal "g" ni llama al formateador de gramos.

**Nunca en el Sale bill**: la nota, el nombre del cliente, el nombre de su Customer type, las palabras VIP, special o list, ids (el `sale.id` incluido) ni links.

**Sin formato propio**: ninguna palabra fija, separador ni formato del Sale bill lleva `*`, `_` ni comilla invertida. El texto que tipeó la vendedora (el nombre del negocio y los de los productos) sale exactamente como se tipeó, esos caracteres incluidos: nunca se escapa, se recorta ni se reemplaza, para que el cliente lea el mismo nombre que ve la vendedora. Cómo lo muestra una app de chat es asunto del chat; escapar para una app fijaría un canal (Assume nothing).

**El botón** (en el detalle, nunca dentro del aviso "Sale saved"):
- **Dónde**: el primer elemento de la fila de acciones del detalle, antes de Assign customer, como parte del contenido de la pantalla. Void no está en esa fila: va solo en la fila inferior.
- **Etiqueta**: Share donde el teléfono puede compartir; si no, Copy. Lleva su ícono decorativo (compartir o copiar) y la palabra sola como nombre accesible.
- **Share**: si sale bien no muestra nada (que se cierre la hoja es la confirmación); si se cancela no muestra nada; si falla muestra "Couldn't share. Tap Copy and paste it into the chat." con el ícono de atención debajo del botón, y la etiqueta pasa a Copy.
- **Copy**: si sale bien muestra el aviso "Bill copied", en el mismo lugar de avisos de la pantalla que usa "Customer assigned"; si falla muestra "Couldn't copy. Select the text below and copy it by hand." con el ícono de atención debajo del botón, y justo debajo el Sale bill en un bloque seleccionable, con nombre accesible "Sale bill".
- **Sin vista previa**: el texto aparece en pantalla solo cuando falla la copia.
- **Sin Sale bill**: el botón se oculta cuando el detalle responde sin Sale bill. Una venta sin cliente lo conserva, sin línea de Balance.
- **Cargando**: el botón conserva su etiqueta, queda deshabilitado y ocupado (`aria-busy`), y no muestra dígitos ni `$`. Después de Assign customer sigue ocupado hasta que el detalle leído de nuevo muestra el cliente.
- **No encontrada**: una venta que falta sigue el camino de no encontrada que ya existe.
- **Texto fresco**: se arma con el último detalle que tiene la pantalla; el detalle mantiene sus actualizaciones de siempre.
- **Toques repetidos**: un segundo toque mientras el primero sigue pendiente no hace nada; cuando la página vuelve a estar visible, el botón se libera aunque la hoja de compartir nunca haya respondido.
- **Teléfono**: al menos 44 px, solo tokens, funciona por http plano en la red de casa porque la llamada de compartir o copiar corre de forma sincrónica dentro del toque (ADR-0002); pasa el **Mobile check** sin ningún infractor nuevo.
- **Silencioso**: nada del Sale bill va a la consola ni al almacenamiento, y no existe un estado de "ya compartido".

### Estado de carga compartido

- En estas pantallas aplica al detalle de la venta, a la lista de Sales antes de su primera respuesta, a New sale mientras espera precios (al abrirse y al cambiar la fecha), a los resultados de Pick a customer antes de su primera respuesta, y al botón del Sale bill mientras carga el detalle.
- En New sale, desde la parte 3 de GH-1330, el aspecto de carga de las cifras sigue a `!pricesKnown` mientras ninguna lectura falló: ninguna línea tiene precio mientras los productos no cargaron con éxito o las Pricing settings no respondieron (criterio 71). Con una lectura fallida, en lugar de la carga se muestra el aviso de falla ("Si una lectura falla").
- El campo de producto de cada línea y el campo del medio muestran mientras cargan sus listas el estado de carga propio del Selector (selector.md), nunca el texto de conjunto vacío. La lista de medios viene del servidor desde la parte 24 de GH-318 (payment-methods.md).
- Mientras cargan los productos de la fecha, la pista de nada para vender no se muestra (parte 1 de GH-727). Mientras la página se abre, tampoco se guarda su lugar; solo se guarda al volver a pedir los productos después de un cambio de fecha que siguió a una pista (parte 2 de GH-793).
- No lleva ningún dígito, símbolo de moneda ni cifra de relleno (accounts.md, criterio 7).

### Chequeo en el teléfono

- El chequeo `mobile` recorre la lista de productos de una línea de New sale abierta en el teléfono en el estado `new-sale/line-variety-selector-open` (`web/src/mobile-standard/statesSales.ts`), con 12 productos o más, así que la búsqueda se muestra. Los demás estados `new-sale/*` eligen el producto de la línea tocando el campo y después la opción.
- El cambio al Selector borró de `autocomplete.json` las siete entradas `combobox:Line # product` que quedaron obsoletas (DescartarVenta, ElegirCliente, NuevaVenta, NuevaVentaCliente, NuevaVentaConLinea, NuevaVentaConLineaYPago y NuevoClienteEnVenta), y no agregó ningún infractor.
- Desde la parte 5 de GH-581 recorre también la lista de medios abierta en el estado `new-sale/method-selector-open` (`statesSales.ts`). Los estados `new-sale/*` que eligen un medio, como `NuevaVentaConLineaYPago`, lo hacen con Paid, después el campo y después la opción. Desde la parte 24 de GH-318 recorre además los estados del campo del medio cargando, con error del servidor, sin conexión y con un medio "no longer available".
- **Lectura de precios sin conexión** (parte 3 de GH-1330): el estado `new-sale/pricing-read-offline` (`statesSales.ts`) abre `SALE_NEW` sin pasos, con `/api/products` respondiendo 200 con `TWELVE_PRODUCTS` y `/api/pricing-settings` sin conexión (`{ status: 0, offline: true }`), y espera visible `common('common:offline')`. Sus infractores se juzgan como los de `NuevaVenta` (`offendersAs: 'NuevaVenta'`) y está en la lista NuevaVenta de `states.test.ts`. Un hallazgo del chequeo se arregla, nunca se lista: ninguna lista de infractores crece.
- El cambio del medio al Selector borró de `touch-action.json` las 21 entradas `radio:Cash`, `radio:Transfer` y `radio:Owing`: tres por cada estado DescartarVenta, ElegirCliente, NuevaVenta, NuevaVentaCliente, NuevaVentaConLinea, NuevaVentaConLineaYPago y NuevoClienteEnVenta. También borró cualquier otra entrada que dejó obsoleta y no agregó ningún infractor. Las celdas nuevas `radio:Paid` y `radio:Owing` pasan gracias al agregado de CSS de `SegmentedChoice`.
- **Void** (parte 2 de GH-1055): el estado `VentaBorrar` (`statesSales.ts`) toca "Void" y muestra "Yes, void"; `EstadosGoneAviso` (`statesGettingIn.ts`) toca "Void" y después "Yes, void"; la fila `EstadosConfirmar` del registro (`scripts/design/screens.json`) llega a la confirmación tocando "Void". Los textos del recorrido salen de las claves del Copy module. El cambio borró de `touch-action.json` todas las entradas que quedaron sin objeto o que ahora pasan: `button:Delete sale` en `VentaDetalle`, `VentaBorrar`, `VentaAsignarCliente` y `EstadosConfirmar`, y `button:No, keep it` y `button:Yes, delete it` en `VentaBorrar` y `EstadosConfirmar`. No agregó ningún infractor; las demás entradas de `VentaAsignarCliente` (la hoja de Pick a customer) quedan, porque el CSS limitado no la alcanza.
- La insignia con el nombre de un Customer type se comprueba en un navegador con su propia corrida (`web/e2e/typeBadge.spec.ts`): un cliente en un tipo de nombre de 40 caracteres y una venta cotizada por él, en la vista previa de New sale y en el detalle, a 320 y a 246 px, sin desplazamiento horizontal, sin nombre que desborde y sin cifra partida. El fixture de muestra fijado no cambia, y el chequeo `mobile` del detalle a 246x437 no gana ningún infractor.
- **Una Expense desde New sale** (parte 4 de GH-725): dos estados recorridos (`web/src/mobile-standard/states*.ts`), los dos sobre el negocio de muestra del recorrido:
  - **La franja**: New sale, el primer Product del Selector de la línea 1 y después "Expense" bajo "Other things to record". Se captura la franja ya asentada, con su total. Filas del registro: VentaEnCurso y VentaEnCursoOscuro.
  - **La vuelta**: lo mismo, después los campos obligatorios de la Expense completos y guardados, de vuelta en New sale con "Expense recorded" y la venta intacta. Filas del registro: VentaVuelve y VentaVuelveOscuro.
  - La fila NuevaVenta del registro incluye la fila "Other things to record".
  - A esas filas se llega por los pasos del recorrido, nunca por una ruta: no existe ruta propia para la venta en curso ni para la vuelta, y ninguna fila de teléfono sugiere una (los paths `/sales/in-progress` y `/sales/resumed` salieron de ellas). Las filas de computadora (`VentaEnCursoCompu`, `VentaEnCursoCompuOscuro`, `VentaVuelveCompu`, `VentaVuelveCompuOscuro`) no se tocaron; ordenarlas es una limpieza posterior.
  - Un paso que no llega a su pantalla se informa como inalcanzable y hace fallar el recorrido: nunca se saltea, nunca cuenta como pasado y nunca elige otro Product.
  - El estado sin monto de la franja mientras la venta se vuelve a cotizar no se recorre: es breve, y un control que depende de atraparlo sería inestable (un flake es un defecto del Gate). Lo dice esta definición en palabras.
  - Ninguna lista de infractores crece y ninguna tolerancia se agranda.
- **Nada para vender en la fecha** (parte 1 de GH-727): todavía no se recorre. Los estados "New sale - nothing priced on the date" y "New sale - date change refetching" (con la API retenida) y su paso por el chequeo `mobile` sin infractores nuevos son de #793. La decisión sobre un lugar de alto reservado ya está tomada (parte 2 de GH-793): mientras se vuelven a pedir los productos después de un cambio de fecha que siguió a una pista, una copia oculta guarda su alto; el estado "date change refetching" es el que va a medir con `content-shift` que el formulario no se mueve. Los colectores de texto del chequeo saltean esa copia porque no es visible. Hasta entonces la protegen el corte de la consulta y los tests del front con `fetch` retenido; los estados recorridos que ya existen usan productos con precio, así que no la muestran. Ni la parte 1 ni la parte 2 agregaron ninguna lista de infractores ni hicieron crecer ninguna.
- **Payment state por venta** (parte 1 de GH-500): no agrega ningún estado recorrido, pantalla, fila del registro ni elemento; las listas de infractores no cambian.
- **El resultado de Undo** (GH-869): no agrega ningún estado recorrido (`WalkState`) ni fila del registro; `TOAST_ELEMENTS` de `e2eToastRule.test.ts` sigue con sus tres entradas, y las listas de infractores no cambian.
- **El último medio sin Deposits** (parte 3 de GH-1083): no agrega ningún estado recorrido, pantalla, fila del registro ni texto; las listas de infractores no cambian.
- **La Bulk basis de la venta entera** (parte 1 de GH-1329): no agrega ningún estado recorrido, pantalla, fila del registro, control ni texto; las listas de infractores no cambian.

## Métricas

- **Matriz de cotización**: 100 % pasando. (Criterios 3, 17, 18, 37, 38, 69, 72, 73) Cubre:
  - las dos llaves apagadas, solo Bulk price encendida, solo Customer types encendida y las dos encendidas;
  - regalo y Special price primero, y el orden de los pasos;
  - la regla del menor precio por debajo, en y por encima del Bulk minimum;
  - el empate Customer-type price–bulk guardado con la regla del Customer type;
  - un Customer-type price por encima del Bulk price, guardado como "bulk" en el mínimo;
  - un List price posterior igual o menor que un Customer-type price, guardado como "lista";
  - un tipo sin precio vigente para el producto, un cliente sin tipo y una venta sin cliente, cotizados como antes;
  - el Customer-type price vigente en la fecha de la venta, para una venta con fecha anterior;
  - un Customer-type price atado a una Price entry que deja de regir desde una Price entry posterior sin precio para ese tipo;
  - los casos por línea (`lines`) corren con una Bulk basis igual a la propia cantidad de cada línea, que pasan los runners: la matriz no guarda ninguna;
  - los casos de totales (`totals`) calculan su Bulk basis con `bulk_basis` (pytest) o `bulkBasis` (vitest) sobre sus propias líneas. Las tres entradas que la regla nueva cambia se recalcularon y se renombraron para decirlo: dos líneas debajo del mínimo que ahora suman y van a bulk, el cambio de fecha "after" que pasa a $8.400 con las dos líneas en bulk, y la de VIP con 9,99 + 10, cuyas dos líneas pasan a bulk;
  - sin precio ese día, con y sin Special price;
  - regalo más Special price rechazado;
  - redondeo por debajo de ,50, exactamente ,50 y por encima de ,50;
  - una venta de varias líneas cuyo total es la suma de las líneas redondeadas.
- **Bulk minimum de la venta entera (criterios 69, 70, 72, 73)**: 100 % pasando. La sección `sales` de `web/src/sales/pricing-matrix.json` corre por `Sale.record` en pytest y por `priceLines` y `priceSale` en vitest. Cada caso da precios por producto, llaves, Customer type y líneas, y espera la regla, el precio y el total de cada línea y el total de la venta. Con List price $14.000, Bulk price $13.000 y mínimo 10 en A y en B, los casos de la parte 1 de GH-1329 son:
  - 5A+5B: $13.000 cada una, total $130.000;
  - 5A+4B: lista, total $126.000;
  - 5A+4B más 1B de regalo: lista, total $126.000;
  - 10A+1B: las dos a Bulk price;
  - 5A+5C, con C sin Bulk price: lista;
  - A con mínimo 10 y B con mínimo 20, 6 de cada uno: A a Bulk price, B a lista;
  - llave de Bulk price apagada: lista;
  - 4,99 + 5,01 contra un mínimo de 10: las dos a Bulk price, total $130.000;
  - una línea de Customer type que suma: A a su Customer-type price y B a Bulk price.
  - Pasaron a #1330: una línea sacada que deja la suma debajo del mínimo, un Customer-type price por encima del Bulk price que pasa a "bulk" por la suma, un empate Customer type–bulk, dos líneas del mismo producto, sin precio ese día con y sin Special price, y los casos solo de la vista previa (líneas a medio tipear y un Special price inválido).
- **La Bulk basis en el dominio (criterios 72, 73)**: 100 % pasando. Tests unitarios de `bulk_basis` (`tests/sales/test_pricing.py`) muestran que un regalo, un Special price, una línea sin precio, un precio sin Bulk price y una cantidad de 0 o menos no suman y nada rechaza; que una línea con Bulk price suma aunque la llave esté apagada, y `price_line` igual da lista; que 4,99 + 5,01 dan exactamente 10; y que una línea debajo del mínimo toma Bulk price cuando la venta lo alcanza.
- **Bulk basis en pantalla (criterio 70)**: 100 % pasando. Tests del front de New sale con Testing Library (`NuevaVenta.bulkBasis.test.tsx`, `fetch` simulado) muestran:
  - agregar una segunda línea de 5 a otra de 5 pasa las dos a Bulk price;
  - sacarla devuelve la otra a lista;
  - una tercera línea a medio tipear no suma y deja a las otras en Bulk price.
  - Pasó a #1330 el test de pantalla de que las líneas de regalo y con Special price no suman ni cambian. El cambio de fecha sin ningún precio antes de que respondan las dos consultas (criterio 71) lo cubre desde la parte 3 de GH-1330 el caso (b) de "Precios desconocidos" (abajo).
- **Bulk basis de punta a punta (criterios 69, 70)**: una corrida e2e (`web/e2e/bulkBasis.spec.ts`) con 5A+5B muestra $13.000 en cada línea y un total de $130.000, afirmados después de que se va `aria-busy`, y la venta guardada coincide: 0 diferencias.
- **Lo registrado con la base por línea no se mueve (criterio 72)**: no hay migración, y nada vuelve a cotizar una venta registrada. El test existente del puerto de import pasa la propia cantidad de cada venta de planilla como Bulk basis. El pin que muestra que una venta de planilla de una sola línea en el mínimo y otra debajo conservan su regla y su total es de #1330.
- **Pedidos mezclados a Bulk price (uso, criterio 69)**: entre las líneas nuevas guardadas como "bulk", la proporción cuya propia cantidad está por debajo del Bulk minimum de su producto (llegaron por la suma), por negocio y período, leída de lo guardado.
- **El atajo que se saca (uso, criterio 69)**: entre las ventas nuevas de varias líneas, la proporción de líneas con Special price; tiene que bajar en los negocios con Bulk price encendido.
- **Precios desconocidos, en pantalla (criterios 71, 74, 75, 76)**: 100 % pasando. Tests del front en el archivo de tests del formulario de New sale, con `fetch` simulado y un `QueryClient` con `defaultOptions.queries.retry: false`, muestran:
  - (a) al abrir, ningún precio ni total hasta que responden las dos lecturas;
  - (b) lo mismo después de un cambio de fecha;
  - (c) con la lectura de las Pricing settings fallida, ninguna cifra y el aviso a la vista, una sola vez;
  - (d) con la lectura de los productos fallida después de un cambio de fecha y una línea completa, ningún "has no price for that date", y "Save sale" llega a `POST /sales`, también sin cliente y con Paid sin medio;
  - (e) una lectura posterior exitosa saca el aviso y muestra las cifras.
  En el código no queda `NO_RULES`.
- **Precios desconocidos, chequeo en el teléfono (criterio 75)**: `new-sale/pricing-read-offline` llega a su pantalla con "You're offline" a la vista y pasa el chequeo `mobile` con los infractores de `NuevaVenta`: 0 infractores nuevos, 0 listas agrandadas y 0 tolerancias agrandadas.
- **Precios desconocidos, uso (criterios 74 a 76)**: entre las aperturas de New sale con una lectura de precios fallida, la proporción que termina en una venta guardada sin recargar la pantalla; ninguna venta se guarda con una cifra que la vendedora vio armada con datos por defecto, porque no se muestra ninguna.
- **Líneas cotizadas por un Customer type (criterio 37)**: la cantidad y la proporción de líneas nuevas con la regla del Customer type, entre las líneas de clientes con tipo, por negocio y período, leídas de lo guardado en cada línea.
- **Special price en clientes con tipo (criterio 37, el atajo que se saca)**: la proporción de líneas de clientes con tipo cotizadas con Special price; tiene que bajar cuando los tipos tienen precio. En esta parte solo se mueve por el VIP type.
- **Clientes con tipo cotizados como antes (criterio 38)**: las líneas de clientes con tipo guardadas como lista o bulk porque el tipo no tiene precio vigente; muestra lo que falta cargar.
- **Precio guardado inmutable**: 100 % pasando. (Criterios 3, 39, 72) El precio, la regla, la copia del nombre del tipo y el total de las líneas existentes no cambian después de:
  - agregar o borrar una Price entry, un VIP price incluido;
  - agregar o borrar un Customer-type price;
  - renombrar o eliminar un Customer type, o cambiar el tipo de un cliente;
  - cambiar cualquiera de las llaves de precio;
  - prender o apagar Customer types;
  - asignar un cliente;
  - agregar, editar o borrar una Stock entry;
  - registrar o borrar un pago;
  - borrar otra venta del mismo cliente.
- **Sin sorpresa para los VIP existentes (criterio 19)**: después de la migración, para cada cliente del VIP type, el precio por gramo, el total y la insignia mostrada de una venta son iguales a los de antes, para el mismo producto, día y gramos: 0 diferencias. Un test cubre también una Price entry con VIP price seguida de otra sin VIP price: desde la segunda, el cliente paga lista o bulk, como antes. Las líneas viejas con la regla `vip` siguen diciendo "VIP".
- **Una venta por pedido**: una venta de varios productos es una venta, con total = líneas redondeadas + envío una vez, por la API y por el formulario. (Criterios 2, 8)
- **Todo o nada**: una venta rechazada deja 0 filas nuevas en ventas, líneas y pagos, y no consume Sale number; también cuando el rechazo es un medio que ya no se ofrece. (Criterio 4)
- **Debiendo sin cliente**: 0 guardadas; el dominio lo rechaza y un test lo cubre. (Criterio 4)
- **Borrar devuelve gramos**: después de borrar una venta, el stock de sus productos sube exactamente los gramos de sus líneas, y la respuesta los nombra. La confirmación de Void nombra los gramos, y el aviso de Undo dice que vuelven.
- **Cobertura de aislamiento**: cada ruta de ventas está en el barrido y responde 404 o vacío desde otro negocio, incluidas referencias a un cliente, un producto o un Payment method de otro negocio; un Customer-type price de otro negocio nunca cotiza una línea. En pantalla, la venta de otro negocio abierta por id muestra "That is gone." (Criterio 5)
- **Sin eco**: (Criterio 5)
  - ningún cuerpo de rechazo ni línea de log contiene la nota, el nombre de un cliente ni un monto enviado;
  - después de una corrida completa del front, la consola y el almacenamiento del navegador no tienen ninguno.
- **Tiempo de registro**: la corrida del front registra una venta desde un viewport de teléfono con un cliente existente, uno nuevo (con o sin Phone number) o ninguno (`web/e2e/sales.spec.ts`, `web/e2e/ventasTelefono.spec.ts`), y el presupuesto de toques se cumple (`web/e2e/tapBudget.spec.ts`); ningún test mide su duración. Registrar responde en menos de 300 ms con unas pocas docenas de productos y clientes. (Criterios 1, 14, 33, 47) Desde la parte 4 de GH-581, esas corridas eligen el producto de cada línea con el Selector (`web/e2e/helpers/sale.ts`), en el teléfono y en la computadora; desde la parte 5, eligen el medio con Paid, después el campo y después la opción (`web/e2e/helpers/paymentMethod.ts`), y el presupuesto de toques crece como máximo en ese paso. Los controles del estado de guardado en curso siguen como estaban. La Bulk basis de la venta entera no agrega ningún toque.
- **Vista previa = guardado**: (Criterios 6, 70)
  - la vista previa del front pasa la misma matriz de cotización que el dominio, la sección `sales` incluida, para cada combinación de llaves, con y sin Customer type con precio;
  - la corrida de punta a punta compara la vista previa con el detalle guardado: 0 diferencias.
- **Llaves en pantalla (criterio 17)**: tests del front muestran, para cada llave apagada, ninguna insignia ni campo de esa regla en New sale, ninguna insignia VIP en Sales y ninguna marca VIP en Pick a customer, mientras el detalle de una venta conserva sus insignias registradas.
- **Insignia del tipo (criterios 37, 39)**: tests del front muestran el nombre del Customer type en la insignia de la vista previa y en el detalle; después de renombrar o eliminar el tipo, el detalle sigue mostrando el nombre guardado; una insignia con un nombre largo no desborda a 320 px ni con el texto al 130 %, y en el navegador, a 320 y a 246 px, ni la vista previa ni el detalle se desplazan en horizontal ni parten una cifra.
- **Detectado antes de guardar**: (Criterio 7)
  - Owing deshabilitado sin cliente, y sacar el cliente reinicia cómo se pagó;
  - con los precios conocidos, una línea sin precio muestra su mensaje antes de guardar;
  - un rechazo forzado de la API conserva cada campo tipeado;
  - cada rechazo de ventas tiene un código en `contract.json`, verificado por `tests/test_refusal_codes.py`.
- **Guardado en curso (criterio 7)**: un test del front con `POST /sales` retenido (`NuevaVenta.saveLock.test.tsx`) muestra las líneas dentro de `[inert]`; ante el rechazo de sin precio, la línea marcada queda abierta y su campo de producto recibe el foco; un segundo guardado con otro rechazo no vuelve a llevar el foco ahí; un guardado exitoso sigue abriendo la venta.
- **Undo no deja nada**: después de Undo quedan 0 filas de esa venta en ventas, líneas y pagos, y no está en ninguna lista. (Criterio 9)
- **El resultado de Undo, cada uno con su elemento (criterios 60, 61)**: 100 % pasando. Tests del front con Testing Library y reloj simulado muestran, para cada uno de los cuatro resultados, su elemento en pantalla al mostrarse y ya no a los 2,5 s: `deleted` con "Sale deleted · the grams go back to stock", `gone` con "That is gone. The list is up to date.", `offline` con el aviso sin conexión y `failed` con el error genérico; `gone`, `offline` y `failed` nunca muestran el texto de éxito. `saleDeletedGramsBack` está en la unión `SuccessToast` de `AvisoExito` y en `SUCCESS_TOASTS`, y los tests de vigencia de textos pasan.
- **El resultado de Undo, sin avisos apilados (criterio 62)**: el mismo test muestra un aviso nuevo mostrado mientras está un resultado de Undo: el resultado desaparece en el acto y hay un solo aviso a la vista.
- **El resultado de Undo, uso (criterios 60 y 61; se lee cuando una parte posterior de GH-869 lo conecte a Undo)**: entre los Undo tocados, la proporción que terminó en cada resultado; un Undo que no se aplicó nunca cuenta como sacado.
- **Sales**: (Criterios 10, 11)
  - el total y la cantidad de cada período son iguales a la suma y al número de las ventas mostradas;
  - la semana va de lunes a domingo;
  - el chip del Payment state de cada tarjeta coincide con el `payment_state` y el `still_owed` de la API (ver `payment-state.md`);
  - la lista responde en menos de 300 ms con unos pocos cientos de ventas: lo verifica `tests/sales/test_list_cost.py` con el plan de consulta de las sentencias de la lista (se buscan los índices, no se recorre ninguna tabla) y la cantidad de sentencias con 30 y 300 ventas, nunca por tiempo (docs/adr/0038).
- **Corregir**: la corrida de punta a punta asigna un cliente a una venta que no tenía (Assign customer desaparece) y anula una venta con "Void" y su confirmación "Yes, void" (`web/e2e/sales.spec.ts`, `web/e2e/payments.spec.ts`, `web/e2e/ventasTelefono.spec.ts`). (Criterio 11)
- **Void, en el detalle (criterios 66, 67, 68)**: 100 % pasando. Tests del front (`VentaDetalle.test.tsx`, fetch simulado) muestran "Void" en una venta saldada, en una sin cliente y en una que debe; tocarlo abre la confirmación con la pregunta de siempre, "This can't be undone", "No, keep it" y "Yes, void"; confirmar hace el mismo DELETE, vuelve a Sales y muestra el aviso de siempre; "No, keep it" cierra el diálogo y la venta queda. En el teléfono, `web/e2e/ventasPhone.spec.ts` mide al menos 44 px de alto en "Void", "Yes, void" y "No, keep it". Una búsqueda de `'Delete sale'` y de `SALES_TEXT.deleteSale` en `web/` no encuentra nada, y `touch-action.json` solo se achicó.
- **Sin desbordes en el teléfono (criterio 12)**: tests del front a 320, 375 y 430 px y con el texto al 130 %, para New sale, Sales y el detalle de la venta, muestran que nada queda recortado ni desborda en horizontal, "Special price", el envío, los campos de Dates y el título "Sale #N" incluidos; las pestañas de Sales cubiertas en una fila y de a dos.
- **Guardar a mano (criterio 12)**: en esos anchos, el total del pie y "Save sale" se ven al cargar; el encabezado se queda mientras el cuerpo se desplaza; con un teclado simulado el pie sigue visible; Paid · Owing, el campo "Payment method" y la ayuda de Owing (con margen lateral) se desplazan enteros por encima del pie.
- **Objetivos y campos (criterio 13)**: todo elemento interactivo de las tres pantallas, botones de diálogo incluidos, mide al menos 44 px de alto; todo campo tiene un tamaño de letra calculado de al menos 16 px; los gramos llevan `inputmode="decimal"`, los pesos `"numeric"`, y los campos de una línea `enterkeyhint`.
- **Nunca en blanco (criterio 14)**: tests del front muestran el estado de carga compartido en el detalle, la lista de Sales, la espera de precios de New sale (al abrir y al cambiar la fecha) y los resultados de Pick a customer, sin ningún dígito, símbolo de moneda ni cifra de relleno.
- **Cambio de fecha**: un test del front muestra que todo lo tipeado se conserva, las líneas muestran carga, y después cada línea se vuelve a cotizar; con la lista de productos de una línea abierta, la lista sigue abierta.
- **Guarda del volver (criterio 15)**: tests del front usan el gesto de volver del sistema: pregunta "Discard the sale?" con la condición de Close; "No, keep entering" conserva el formulario y el siguiente volver vuelve a preguntar; un formulario sin tocar se cierra en el acto; con Pick a customer, New customer o Assign customer abiertos, volver cierra solo la hoja de arriba como su propio "Close", la venta o el detalle de abajo quedan intactos y "Discard the sale?" nunca aparece.
- **Sin regresiones (criterio 16)**: los tests existentes de ventas y de navegación pasan sin editarlos; la matriz de cotización y "vista previa = guardado" siguen en 0 diferencias; `NuevaVentaCompu` y `VentasCompu` no cambian, salvo el desplegable del Selector en el producto de cada línea (parte 4 de GH-581) y en el medio de pago (parte 5), únicos pasos de elección que esos tests actualizan. Los tests que elegían Cash o Transfer por radio cambian solo sus pasos (Paid, el campo, la opción); sus aserciones quedan, también los `toBeDisabled()`/`toBeEnabled()` de Owing. Los tests de cotización del dominio pasan a la `bulk_basis` obligatoria de `price_line` (parte 1 de GH-1329) sin cambiar lo que afirman; las únicas expectativas que cambian son las de las tres entradas `totals` de la matriz que la regla nueva recotiza, renombradas para decirlo.
- **Producto de una línea, buscar y tocar (criterio 28)**: un test del front con 12 productos o más (`NuevaVenta.lineSelector.test.tsx`) elige el producto de una línea con la búsqueda y un toque, y no encuentra ningún `<select>` ni `role="radio"` para el producto.
- **Producto de una línea, el precio sigue (criterio 29)**: después de elegir, el precio por gramo, la insignia de regla y el total de la línea coinciden con el Current price del producto elegido.
- **Producto de una línea, volver (criterio 30)**: desde el + de la barra, desde el "+ New sale" de la barra lateral y desde New sale en la ficha de un cliente, volver o "Close" con la lista abierta cierran solo la lista (el historial sube una entrada al abrir y la baja al cerrar), la venta queda intacta y "Discard the sale?" no aparece; elegir en un formulario sin tocar tampoco lo hace aparecer; volver desde el formulario con datos sin guardar sí. Con la lista abierta no aparece Pick a customer, y abrirlo después muestra solo esa hoja.
- **Producto de una línea, ya no se ofrece (criterio 31)**: una línea con un producto archivado muestra su nombre con "no longer available" en el campo y su nombre en la fila cerrada, la lista no lo ofrece y el rechazo de esa línea no cambia.
- **Producto de una línea, carga y conjunto vacío (criterio 32)**: mientras cargan los productos, y con la consulta fallida, el campo tiene `aria-busy`, sin texto, y la lista no se abre; sin productos, la lista abierta muestra "No products yet. Add them in the Products tab." y cerrarla conserva la venta.
- **Producto de una línea, agregar una línea**: agregar una línea le da el foco a su campo de producto sin abrir la lista.
- **Chequeo en el teléfono, producto de una línea**: `new-sale/line-variety-selector-open` pasa el chequeo `mobile` sin ningún infractor nuevo, y no queda ninguna entrada `combobox:Line # product` obsoleta.
- **Medio, es un Selector (criterio 34)**: un test del front (`SelectorPago.test.tsx`, `NuevaVenta.method.test.tsx`) muestra bajo Paid el campo "Payment method" con exactamente los medios ofrecidos del negocio (en el test, Cash y Transfer), ningún grupo de radio ni botón `aria-pressed` con los medios y ninguna fila para borrar; bajo Owing el campo no está.
- **Medio, sin medio no se guarda (criterio 34)**: con Paid, total por encima de $0 y sin medio, tocar "Save sale" no hace ningún pedido a la API, no entra en el estado de guardado en curso y muestra "Choose how they paid." con el Attention icon junto al campo, que recibe el foco; elegir un medio saca la frase. Una venta de $0 con Paid se guarda sin medio.
- **Medio, valor enviado (criterio 34)**: tests unitarios de `paymentChoiceOf` y `validateSale` (`pricing.test.ts`) cubren cada valor que viaja (paid con `payment_method_id`, owing), el caso de $0, un medio que quedó guardado con Owing elegido (nunca se manda) y Owing sin cliente.
- **Medio, sin restos (criterio 34)**: elegir Transfer, pasar a Owing y volver a Paid deja el campo vacío.
- **Medio, ya no se ofrece**: un test del front con un guardado respondido 404 `payment_method.unavailable` conserva lo tipeado y marca el campo "no longer available"; un test de API manda un medio archivado, eliminado, inexistente y de otro negocio y no escribe ninguna fila.
- **Medio, volver y Escape (criterio 35)**: con la lista de medios abierta, volver o "Close" cierran solo la lista y "Discard the sale?" no aparece; en la computadora, Escape cierra solo el desplegable.
- **Medio, nada se pierde (criterio 36)**: sin cliente, Owing está deshabilitado con "To leave it owing, pick a customer"; los tests existentes de Owing pasan con sus aserciones sin cambios; el `FixedSet` de Paid · Owing declara su motivo y ningún medio está en `fixedSets.ts`.
- **Chequeo en el teléfono, medio (criterio 36)**: `new-sale/method-selector-open` pasa el chequeo `mobile` sin ningún infractor nuevo, y no queda ninguna entrada `radio:Cash`, `radio:Transfer` ni `radio:Owing` en `touch-action.json`.
- **Una Expense desde New sale, recorrido (criterio 40)**: los dos estados recorridos (la franja y la vuelta) llegan a su pantalla y pasan el chequeo `mobile` en claro y en oscuro: 2 de 2, 0 pasos inalcanzables, 0 pasos salteados. La vuelta muestra "Expense recorded" y la línea 1 con su producto todavía en New sale.
- **Una Expense desde New sale, nada se afloja (criterio 41)**: 0 entradas agregadas a cualquier lista de infractores y 0 tolerancias agrandadas en el diff.
- **Una Expense desde New sale, registro (criterio 42)**: las filas de teléfono NuevaVenta, VentaEnCurso, VentaEnCursoOscuro, VentaVuelve y VentaVuelveOscuro están en `scripts/design/screens.json`, alcanzadas por pasos; 0 filas de teléfono con un path que no es una ruta registrada; 0 rutas nuevas; las cuatro filas `*Compu` sin cambios.
- **Una Expense desde New sale, la definición (criterio 43)**: esta definición y navigation.md dicen la fila y su único tile (solo en el teléfono), la venta en memoria sin borradores y perdida al recargar, la franja con su estado sin monto, "Expense recorded" tal como se comporta, la computadora sin fila ni franja con `NuevaVentaCompu` sin cambios, el presupuesto de 2 toques y la entrada del historial sobre New sale. El diff no toca `docs/architecture/generated`, `docs/api` ni `decisiones.md`.
- **Nada para vender, la regla (criterios 44, 47)**: 100 % pasando. La tabla unitaria de `nothingSellable` (`nothingSellable.test.ts`, tipada con el `Variety` real) cubre una lista vacía (`'noProducts'`), un producto sin precio (`'noPrice'`), uno con precio entre otros sin precio (`null`) y todos con precio (`null`).
- **Nada para vender, al abrir (criterio 44)**: un test del front (`NuevaVenta.nothingSellable.test.tsx`) muestra la pista sin ningún toque en la primera apertura de New sale sin nada con precio, una sola vez, arriba del Selector de la línea abierta y atada a él con `aria-describedby`; sin productos, "No products yet…" aparece exactamente una vez con la lista cerrada; la pista no lleva ninguna clase ni estilo que la recorte.
- **Nada para vender, sigue la fecha (criterio 45)**: el mismo test, con `fetch` retenido, cambia la fecha de un día con precio a uno sin precio: 0 pistas visibles antes de que llegue la respuesta y la pista después; el sentido inverso también: la pista se va de la vista y no vuelve con la respuesta del día con precio. Mientras se espera la respuesta, la copia oculta del lugar guardado no cuenta como pista: no se ve y no describe al Selector. Con la consulta fallida, 0 pistas y el campo nunca dice "No products yet…".
- **Nada para vender, una sola pista**: con la pista a la vista, abrir una segunda línea la lleva a esa línea junto con su `aria-describedby`; la línea cerrada no tiene ni la pista ni la referencia.
- **Nada para vender, solo informa (criterio 46)**: con la pista a la vista, "Save sale" sigue habilitado; los tests existentes de guardado y de rechazos de ventas pasan sin editarlos.
- **Nada para vender, archivados (criterio 44)**: un test de comportamiento con `TestClient` (fixture `client`, `tests/products/test_products_api.py`) muestra que `GET /api/products?on=` deja afuera un producto con precio que se archivó y sigue listando el otro con su Current price.
- **Nada para vender, chequeo en el teléfono**: pendiente de #793 (los dos estados recorridos, 0 infractores nuevos, 0 listas de infractores agrandadas, 0 tolerancias agrandadas). La parte 1 no agrandó ninguna lista ni tolerancia.
- **Lugar guardado, sin pista que salte (criterios 48, 49, 50)**: 100 % pasando. Tests del front escritos antes del código, en `NuevaVenta.nothingSellable.test.tsx`, a través de la pantalla con `fetch` simulado: (a) un día con precio y un cambio de fecha a otro día con precio, retenido: la frase no está; (b) un día sin precio y un cambio de fecha, retenido: como máximo una copia, no visible, sin `id`, con `aria-hidden="true"`, y el Selector sin descripción accesible; (c) liberado con una respuesta sin precio: una pista visible que describe al Selector; (d) sin productos, un cambio de fecha retenido y la lista de productos de la línea abierta: la frase está como máximo una vez, y al cerrar la lista, todavía retenido, vuelve la copia oculta; (e) un día sin precio y un cambio de fecha respondido con un error: después de la respuesta la frase no está, ni visible ni oculta, y el Selector no tiene descripción. En cada paso, `queryAllByText(frase, {ignore:false}).length <= 1`. Los tests existentes de los criterios 44 a 47 pasan sin editarlos, con una sola excepción nombrada: en el test existente del cambio de fecha de un día sin precio a uno con precio, la aserción que, mientras se espera la respuesta, exigía que la frase no estuviera en el marcado pasa a exigir que no haya ninguna copia visible y que el Selector no esté descripto por ella (una línea). Su intención, que nunca quede a la vista una pista vieja (criterio 45), no cambia; el resto de ese test, incluido que la pista no vuelve con la respuesta del día con precio, queda igual.
- **Lugar guardado, el formulario no se mueve (criterio 48)**: el test (b) muestra que la copia oculta es el mismo elemento (`p.pie.nueva-venta__sin-vendible`) con el mismo ícono y la misma frase que la pista, así que ocupa su mismo alto. El movimiento en sí lo mide en el teléfono el `content-shift` del chequeo `mobile` sobre el estado "date change refetching" cuando se recorra (#793): 0 desplazamientos en ese estado.
- **Lugar guardado, sin ruido (criterio 49)**: 0 textos nuevos en el Copy module, 0 roles o regiones nuevas, y ningún `aria-describedby` que apunte a la copia oculta; el chequeo `mobile` no gana ningún infractor ni lista agrandada por ella.
- **New sale suggestions, la lectura (criterios 51 a 53)**: 100 % pasando. Un test del adaptador cubre los cinco casos del último medio: (1) el medio de la última venta pagada está archivado y uno más viejo sigue ofrecido: `null`; (2) la última venta queda debiendo: se saltea; (3) la última venta es de $0: se saltea; (4) otro negocio tiene una venta pagada más nueva: nunca se ve; (5) ninguna venta pagada: `null`. Tests HTTP cubren el orden de los clientes recientes (uno por cliente, fecha y después Sale number) y la exclusión de las ventas sin cliente; el orden de los más vendidos y el desempate por nombre sin mayúsculas; los regalos excluidos; los archivados excluidos y los ocultos incluidos; los productos sin nada vendido excluidos; los dos bordes de la ventana (on − 29 días adentro, on − 30 afuera, `on` adentro); el tope de 8 en cada lista; un negocio vacío con 200, listas vacías y `null`; y 422 `RequestInvalid` para un `on` que falta y uno mal formado.
- **New sale suggestions, el último medio sin Deposits (criterios 63 a 65)**: 100 % pasando. Un test del adaptador, en las dos Money scales con la parametrización `money_scale` existente: dos ventas pagadas en el momento por el camino real, la más nueva con Shipping charged; con el monto del pago de la más nueva bajado a mano en la sesión del test, se devuelve el medio de la más vieja; con los montos iguales, el de la más nueva; con una sola venta pagada en el momento y su pago bajado a mano, `null`. Los cinco casos existentes del último medio pasan sin editarlos. Sumas correlacionadas en la consulta del último medio: 0; sentencias o subconsultas sin filtro por `business_id`: 0; cambios en `method_usage.py` y `payments_ledger.py`: 0.
- **New sale suggestions, aislamiento (criterio 54)**: la ruta está en el sembrador de `tests/test_business_isolation.py`; los datos sembrados de otro negocio nunca cambian la respuesta.
- **New sale suggestions, uso (criterios 51 a 53; se lee cuando salga la pantalla de New sale de GH-496)**: entre las ventas nuevas, la proporción cuyo cliente, al menos uno de sus productos y su medio estaban entre las sugerencias al momento de guardar. La vara sigue siendo la venta en menos de un minuto del criterio 1.
- **New sale suggestions, medio corregido (criterios 53 y 63; se lee cuando salgan la pantalla de New sale de GH-496 y los Deposits de GH-1063)**: entre las ventas nuevas pagadas enteras en el momento con un medio propuesto, la proporción en que la vendedora cambió el medio propuesto antes de guardar; no tiene que subir después de que existan los Deposits.
- **Payment state, la regla (criterios 57, 59)**: 100 % pasando. Tests unitarios del dominio, escritos antes del código, cubren los tres estados (pagada, sin pagar, pagada en parte, con la saldada por un Credit como pagada) y los casos inconsistentes: pagada en el momento y listada por el Settlement; sin cliente y sin pago en el momento; con cliente y no listada; con cliente y un `still_owed` negativo; con cliente y un `still_owed` mayor que su total. Los tests existentes del Sale bill pasan sin editarlos.
- **Payment state, juego de referencia (criterios 55, 57)**: un juego por `TestClient` con una venta pagada en el momento, una pagada después, una pagada en parte, una sin pagar, una de $0, una saldada por un Credit, una sin cliente y una inconsistente a propósito: en la lista y en el detalle, `payment_state` y `still_owed` coinciden con el Settlement con 0 diferencias; la inconsistente lleva null en los dos campos en las dos respuestas, sin falla, y las demás filas no cambian.
- **Payment state, costo (criterio 56)**: `tests/sales/test_list_cost.py` está en 10 sentencias con 30 y con 300 ventas (la lectura de los ajustes de precios suma 1), con esa mezcla de estados en los datos.
- **Payment state, contrato**: `tests/test_contract_shapes.py` declara `payment_state` y `still_owed` como nullables; el tipo del front es `'paid' | 'unpaid' | 'part_paid' | null` y `number | null`.
- **Payment state, aislamiento (criterio 58)**: `tests/test_business_isolation.py` muestra que una venta de otro negocio nunca aparece en la lista y nunca cambia ningún `still_owed`.
- **Payment state, rastro (criterio 57)**: un test muestra, para la venta inconsistente, una línea de log con el id del negocio y el Sale number, y sin la nota, el nombre ni el teléfono del cliente, ningún monto ni Balance.
- **Juego de referencia del Sale bill (criterio 21)**: `saleBill.cases.json`, con los textos esperados escritos a mano contra esta definición, nunca generados; 0 diferencias. Casos: con y sin línea con Bulk price; una línea VIP, una cotizada por un Customer type y una con Special price que se leen como líneas de lista; un regalo; una venta de $0 solo de regalos con Balance distinto de cero; pagada en el momento con cualquier medio (siempre `paid`, sin nombrar el medio), pagada después, debiendo en parte, debiendo entera; un Balance, un Credit y un Balance de exactamente $0; sin cliente; con y sin envío; una línea y varias líneas; cantidades 0,01, 0,1, 1,05 y 1000; un producto cuyo nombre tiene `*`, `_` y una comilla invertida, mostrado sin cambios; Sale #1 y un Sale number de cuatro cifras sin separador de miles, en la línea `Sale #N · dd/mm`.
- **Formato de cantidades (criterio 21)**: `formatQuantity` da 1 → "0,01", 10 → "0,1", 105 → "1,05", 350 → "3,5", 100000 → "1.000" a partir de centésimos enteros; los tests existentes de `formatGrams` pasan sin editarlos.
- **Test de filtraciones del Sale bill (criterio 22)**: con nombres de negocio y de productos sin `*`, `_` ni comillas invertidas, ningún texto de los casos contiene la nota, el nombre del cliente, el nombre de su Customer type, "VIP", "special", "list", un id (el `sale.id` incluido), "http", `*`, `_` ni una comilla invertida; el esquema del Sale bill en la API es cerrado y no tiene ningún campo así.
- **Contrato cumplido**: un vitest lee los esquemas `SaleBillOut` de `tests/fixtures/openapi_snapshot.json` y verifica que sus nombres de propiedad y sus enums son iguales a las listas de claves del front, el Sale number incluido; el front y la API nunca se separan.
- **Unidad y palabras del Copy module (criterio 23)**: con la entrada de unidad puesta en "u", el texto dice "3,5 u" y "/u"; una guarda no encuentra ningún literal "g" ni llamada a `formatGrams` en ningún fuente `saleBill*`; `en-XA` está regenerado y los tests de vigencia de textos pasan.
- **Un toque (criterio 20)**: tests del front (fetch simulado) muestran que Share llama a compartir con el texto del Sale bill; con `isSecureContext=false`, `execCommand('copy')` se llama de forma sincrónica justo después del clic y aparece el aviso "Bill copied"; cancelar no muestra nada; si compartir falla aparece su línea con el ícono de atención y la etiqueta pasa a Copy; si copiar falla aparece su línea y el bloque seleccionable; `bill` nulo oculta el botón; cargando conserva la etiqueta, deshabilitado y ocupado, sin dígitos ni `$`. El proyecto móvil recorre el detalle de la venta por su fila del registro, cargado y retenido, y pasa sin ningún infractor nuevo. No se agrega ningún `WalkState` para los estados de copia fallida ni de carga: un estado nuevo en la ruta de la venta trae los infractores que esa ruta ya tiene bajo un nombre de pantalla nuevo, y las listas de infractores no pueden aceptarlo (`gate.md`). Los dos estados los cubren los tests del front de arriba.
- **El Sale bill no deja rastro**: después de los tests del front, la consola y el almacenamiento del navegador no tienen nada del Sale bill.
- **Sale number, propio y desde 1 (criterios 24, 26)**: test de aislamiento con dos negocios: los dos registran su primera venta como Sale #1 y siguen 2, 3… cada uno por su lado, intercalando guardados entre los dos; ni el detalle, ni el Sale bill, ni un rechazo de uno contienen nada que dependa de la cantidad de ventas del otro, y la venta de otro negocio sigue en 404. En `tests/test_business_isolation.py`.
- **Sale number, nunca reutilizado (criterio 24)**: borrar una venta del medio deja un hueco; borrar la de número más alto (por Void y por Undo) y registrar otra da el número siguiente, nunca el borrado; un guardado rechazado no consume número; dos guardados simultáneos en un negocio reciben números distintos. Editar la fecha no aplica (no se edita); asignar un cliente después no cambia el número.
- **Sale number, el mismo en los dos lugares (criterio 25)**: un test del front muestra que el título del detalle y la línea `Sale #N · dd/mm` del Sale bill llevan el mismo número para la misma venta; el título es texto seleccionable, no un botón; mientras carga, el título queda vacío y no aparece ningún `#`, dígito ni "Sale".
- **Sale number, historial (criterio 27)**: test de la migración: en una base con ventas de dos negocios, cada negocio queda numerado desde 1 por (fecha, momento de registro, id), con un empate de fecha y momento resuelto por id; la migración solo agrega una columna; la siguiente venta nueva de cada negocio sigue al número más alto. Una Spreadsheet import en un negocio vacío numera por fecha y orden de registro.
- **Design capture**: el detalle de la venta en el teléfono muestra "Sale #N" en el lugar dibujado, en claro y en oscuro (`docs/product/design-capture.md`), y la fila inferior con "Void" donde `VentaDetalle.dc.html` dibuja "Anular". `EstadosConfirmar` llega a la confirmación tocando "Void" y muestra "No, keep it / Yes, void"; su diferencia con `Estados.dc.html` está aceptada por el dueño y no es un hallazgo. En New sale, el campo de producto de la línea se lee como el campo del Selector dibujado en `NuevaVenta` y `NuevaVentaOscuro`. Paid · Owing, con el campo "Payment method" bajo Paid, se lee como lo dibujado en `NuevaVentaCompu` y `NuevaVentaClienteCompu`. Cualquier otra diferencia con el dibujo es un hallazgo aparte. La pista de nada para vender y su lugar guardado no tienen dibujo ni fila en el registro, así que su Design capture se informa como "not compared" hasta #793. El resultado de Undo tampoco tiene fila en el registro, y se informa como "not compared". El aviso de lectura de precios fallida (`new-sale/pricing-read-offline`, parte 3 de GH-1330) no tiene dibujo aprobado y se informa como "not compared".

## Fuera de alcance

- Pagos posteriores y parciales, Balances, **Owing since** y Credit: `payments.md`.
- Rechazar una venta por falta de stock: nunca (ADR-0009).
- Editar una venta: se anula y se registra de nuevo. Eso incluye cambiar el medio de un On-the-spot payment. ("Edit sale" es de #561, que va a entrar como primer hijo de la fila inferior del detalle).
- Pasar una venta de un cliente a otro o sacarle el cliente.
- Borradores o guardado automático de una venta; conservar la venta en curso después de una recarga.
- Profit y Cash en Sales: la capacidad de resultados.
- Actualizaciones en vivo entre socias mientras hay un formulario o una lista abiertos.
- Importar ventas desde la planilla.
- Un cambio de diseño de línea en el teléfono decidido por medición; desplazamiento horizontal o etiquetas acortadas en las pestañas de período de Sales.
- Cambios en los diseños de computadora como parte del rediseño para teléfono; textos de pantalla en inglés (#53); la regla de barra y volver (#59).
- Construir la confirmación de cambios sin guardar de New customer (customers.md): su propio issue, con sus propios textos, para Customers y Pick a customer por igual.
- Otras reglas VIP (un porcentaje sobre lista); promociones de precio por fecha.
- Rechazar o avisar en una venta porque las Pricing settings cambiaron en medio de la venta.
- Para los precios por Customer type: una pantalla para fijarlos o gestionarlos fuera del campo "VIP price" de una Price entry (la parte de la pantalla de precios por tipo); un aviso cuando un List price baja hasta un Customer-type price; volver a cotizar líneas registradas.
- Para la Bulk basis de la venta entera (parte 1 de GH-1329): la lista de productos dentro de New sale (`NuevaVentaProductos`, `productRows`), que sigue con la base por línea, no la monta ninguna ruta (nada de lo que se cobra la usa) y alinearla queda para una parte posterior; cualquier pista o texto sobre por qué una línea está en Bulk price o cuánto falta para el mínimo; volver a cotizar ventas registradas o migrarlas; descuentos, controles, configuraciones o textos nuevos. Por la decisión Narrow del dueño pasaron a #1330: cotizar en New sale solo cuando las Pricing settings respondieron y su test del cambio de fecha con las consultas retenidas (criterio 71), que entrega la parte 3 de GH-1330 como `pricesKnown`, junto con el reemplazo del respaldo de las dos llaves apagadas; y además la guarda de arquitectura de la suma única (`bulkBasisGuard.test.ts`), el test de pantalla de las líneas de regalo y con Special price, los casos restantes de la sección `sales` de la matriz, los casos solo de la vista previa y el pin del puerto de import. La regla está en [ADR-20261208-the-bulk-minimum-is-reached-by-the-whole-sale](../adr/20261208-the-bulk-minimum-is-reached-by-the-whole-sale.md).
- Para los precios desconocidos en New sale (parte 3 de GH-1330): un texto nuevo del Copy module o un botón de reintento; cualquier cambio cuando las dos lecturas responden; cambiar lo que acepta el servidor; agregarle o sacarle a "Save sale" una traba de carga; la Sheet de New sale, la Collect Sheet y `useNewSalePricing`, que ninguna ruta monta todavía (sale-in-progress.md); pulido o tests propios de la computadora.
- Para el Sale bill: un año en la fecha; un paso de vista previa; un estado de "ya compartido"; un recibo de pago; el nombre del medio de pago; elegir un canal o enviar desde la app; una factura; escapar o reescribir los nombres que tipeó la vendedora para el formato de alguna app de chat; hacer configurable la unidad (#318); cualquier otro idioma (#317).
- Para el Sale number: buscar o filtrar ventas por número; mostrarlo en Sales, en la historia del cliente, en Home o en Analysis; el resto del rediseño del detalle de la venta (#530) y la línea "por Telegram" del dibujo (un hallazgo aparte, y un canal choca con Assume nothing); el `sale.id` global que ya lleva el camino del detalle (`/sales/{sale_id}`), un hallazgo aparte con su propio issue.
- Para Void (parte 2 de GH-1055): cambiar el texto del resultado y del aviso después de anular ("Sale deleted", y el resultado `deleted` de Undo que lo comparte), un seguimiento conocido porque el botón dice "Void" y el resultado "deleted"; pasar a "void" las confirmaciones de otras pantallas, que conservan "Yes, delete it" (`COMMON_TEXT.yesDelete`); renombrar Undo; una variante nueva de `Boton` o un cambio global de `Boton` o `ConfirmDialog`; mostrar u ocultar Void según el estado de la venta; mencionar deuda o Credit en la confirmación; volver a dibujar `Estados.dc.html` o `VentaDetalleCompu.dc.html`.
- Para el producto de una línea: crear un producto desde la línea (se crea en la pestaña Products); cambiar el texto de "elegir un producto", el nombre accesible, el mensaje de conjunto vacío o el rechazo; abrir la lista sola al agregar una línea; saltar solo a los gramos después de elegir; dibujar la lista abierta en `pantallas/`.
- Para el medio de pago: gestionar la lista (vive en payment-methods.md); informes por medio (Cash separado por medio, totales por medio); recordar el último medio o proponer uno por defecto en pantalla (la lectura que lo va a sostener existe desde la parte 1 de GH-496; la preselección en New sale y el cambio del criterio 34 son de una parte posterior de GH-496); el ícono del medio dentro del Selector; cambiar el estado Paid · Owing más allá de cómo está construido; dibujar la lista abierta en `pantallas/`; un descuento por medio de pago como el "10 % pagando en efectivo" del dibujo del paso de cobro, que no tiene regla escrita.
- Para una Expense desde New sale (parte 4 de GH-725): cambiar las filas `*Compu` del registro, el diseño de computadora o `NuevaVentaCompu`; rediseñar el toast o cualquier comportamiento de la parte 3; recorrer el estado sin monto de la franja; un conteo de toques por cada Tab root dentro del recorrido.
- Para la pista de nada para vender (parte 1 de GH-727): un link o un botón que arregle el producto o el precio que falta; explicar de a uno los productos sin precio cuando otros tienen; otra redacción para el caso del Special price; cualquier cambio en lo que New sale acepta o bloquea; pulido o tests propios de la computadora. (El mensaje de New sale para la consulta de productos fallida lo entrega la parte 3 de GH-1330: el aviso de lectura fallida; el campo de producto sigue en carga). Pasaron a otras partes por decisión del dueño: la lista `OTHER_RECORDS` de la fila "Other things to record" y `describeNewSale` con la descripción del + (#792); mover la frase "Add a price to a product so you can sell" a la copia de ventas con el cambio de import de la barra lateral y `en.baseline.json`, y los dos estados recorridos del chequeo `mobile` (#793).
- Para el lugar guardado de la pista (parte 2 de GH-793): el ascenso del formulario cuando un cambio de fecha pasa de un día sin precio a uno con precio y llega la respuesta (es el contenido que cambia, no un salto); el ascenso cuando la consulta del día nuevo falla (el lugar cae con la falla); guardar lugar al abrir la página por primera vez (usa el estado de carga compartido y no hay pista previa cuyo lugar guardar); cualquier texto, rol, anuncio o descripción nuevos; los estados recorridos del chequeo `mobile` (#793).
- Para las New sale suggestions (parte 1 de GH-496): la pantalla de New sale que las muestra y cualquier otra pantalla que las use (Collect y la ficha del cliente no las usan); nombres, precios, montos o un parámetro de límite en la respuesta; cualquier regla de precio dentro de la lectura; un atajo de "repetir la última venta" o "copiar una venta"; un índice nuevo.
- Para el último medio sin Deposits (parte 3 de GH-1083): registrar Deposits u Orders (GH-1063); cambiar cómo Cash, Money in o el uso por medio cuentan un Deposit; el medio más usado en lugar del último; buscar una venta más vieja cuando el medio de la última pagada entera está archivado; cualquier cambio de pantalla, de texto o del campo del medio.
- Para el Payment state por venta (parte 1 de GH-500): cualquier pantalla, texto, filtro u orden con `payment_state` o `still_owed` (los muestra la tarjeta de Sales desde #1020, ver `payment-state.md`); sacar `still_owing`; que `GET /sales` deje de ser una lista o gane un parámetro de consulta; cualquier cambio de comportamiento o de redacción del Sale bill; guardar el estado o el monto; deduplicar el log de las ventas inconsistentes o alertar por ellas; un umbral de tiempo para la lista; recortar un `still_owed` imposible a un valor válido en lugar de tratarlo como inconsistente.
- Para el resultado de Undo (GH-869): conectarlo a Undo y cualquier reintento después de un Undo fallido (una parte posterior de GH-869); un texto nuevo o propio de Undo para la falla o el sin conexión; una duración más larga para los resultados de falla o sin conexión; cambiar "grams" en el texto de éxito, un supuesto existente que reescriben el barrido #330 y la parte units de GH-318; agregar entradas a `TOAST_ELEMENTS` o un `WalkState`.

## Planeado en GH-318

Todavía no está construido. Hasta que salga la parte nombrada, lo que hace la app son las secciones de arriba.

Cada pasaje nombra el ADR que lo decide, la parte que lo va a entregar y la frase actual que va a reemplazar. La parte que entrega un pasaje lo saca de acá y edita Comportamiento y Fuera de alcance en el mismo diff.

### Unit

Decidido en docs/adr/0056-a-stored-quantity-is-a-whole-number-of-hundredths-whatever-the-unit-and-decimals-only-validate-and-display.md; lo entrega la parte units.

- La cantidad de una línea va a estar en la unidad de su producto, guardada como un número entero de centésimos sea cual sea la unidad; los 0 a 2 decimales de la unidad solo van a validar lo tipeado y decidir cómo se muestra. El pie y el total de la venta van a mostrar la cantidad vendida y la cantidad regalada como un monto por unidad, cada uno con su etiqueta, nunca sumados entre unidades.
- Reemplazó: "Tiene un producto del mismo negocio y gramos por encima de cero, con a lo sumo dos decimales, sea cual sea su regla." y "**El total de la venta** se muestra con los gramos vendidos y los gramos regalados."

### Money scale

Decidido en docs/adr/0058-money-crosses-the-wire-in-currency-units-as-decimal-and-is-stored-per-business-at-scale-0-or-2-behind-one-adapter-helper.md; lo entrega la parte money.

- Los montos van a viajar en unidades de moneda como Decimal y se van a guardar en la escala del negocio (0 o 2). El redondeo con la mitad hacia arriba de una línea va a pasar por un único helper, `round_half_up`, que la parte money crea en `app/shared/money.py`; subir los decimales de un negocio no va a cambiar el valor de ningún monto registrado.
- Va a reemplazar: "**Special price**: el total tipeado para la línea, en pesos enteros y por encima de $0.", "gramos × el precio por gramo guardado, redondeado al peso entero más cercano, con la mitad exacta hacia arriba" y "**Shipping charged**: pesos enteros, cero o más, $0 por defecto."

### Business time zone

Decidido en docs/adr/0057-the-business-time-zone-replaces-argentina-days-today-is-worked-out-per-business-and-upkeep-is-due-when-its-last-check-was-not-on-the-business-s-own-today.md; lo entrega la parte time-zone.

- Va a reemplazar: "Por defecto es hoy, el día del negocio en hora de Argentina." y "**Períodos**: Today · Week · Month · Dates, en hora de Argentina."; las dos van a leer la zona horaria propia del negocio.

### Applied promotion

Decidido en docs/adr/0060-the-applied-promotion-snapshot-is-typed-sale-promotion-rows-recorded-as-the-sale-stood-when-saved-and-never-recomputed.md; lo entrega la parte promotions-at-sale-time.

- La vendedora va a definir las promociones propias del negocio (un descuento, un precio fijo por unidad, llevá N pagá M, un combo, un regalo, un umbral), cada una con a qué aplica y cuándo. Las que califican se van a aplicar solas al vender; la vendedora va a ver cada Applied promotion y va a poder sacar cualquiera antes de guardar.
- Una línea va a conservar su Pricing rule y el descuento se va a registrar encima. Una línea con Special price, y una línea de regalo, no van a recibir promoción. El ítem gratis de una promoción se va a registrar como línea de regalo.
- La venta va a registrar qué promociones aplicaron y cuánto descontó cada una, tal como estaban al guardarla, como filas tipadas `sale_promotion`, que crea la parte promotions-at-sale-time (ADR-0060). Editar, pausar o archivar una promoción nunca va a tocar ventas pasadas; borrar una venta le va a devolver su uso.
- Va a reemplazar, en Fuera de alcance: "Otras reglas VIP (un porcentaje sobre lista); promociones de precio por fecha." (la mitad de "promociones de precio por fecha").
- El motivo de retiro "Promotion" se va a renombrar "Marketing" antes de que salga cualquier código de Applied promotions (`stock.md`), para que las dos palabras nunca se crucen en una misma pantalla.
