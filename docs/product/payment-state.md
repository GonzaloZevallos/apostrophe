## Jobs

**Cuando** recorro mis ventas (la lista de un día ahora, la historia de un Customer más adelante), **quiero** que cada Sale me diga de entrada si está pagada, pagada en parte y cuánto se debe todavía, o sin pagar, **para** saber qué ventas me quedan por cobrar sin abrir cada una ni sumar Payments de cabeza. (GH-855: sirve al trabajo del Brief "saber quién me debe qué". El "desde cuándo" es del **Owing since** del Customer, no de este chip. #939 construyó el chip, #928 construyó la tarjeta de Sales que lo lleva y #1020 la conectó en la lista de Sales).

**Cuando** miro mis ventas recientes en el teléfono, **quiero** que cada una muestre quién compró, qué, el total y cómo está de pago (pagada, pagada en parte con cuánto falta, o sin pagar), **para** saber de un vistazo cuáles me quedan por cobrar sin abrir cada una. (GH-855, la tarjeta de Sales. La lista de Sales sirve para mirar atrás, no para cobrar: cobrar sigue en Customers, en "Owed to you" y Collect).

**Cuando** busco una venta en el teléfono, **quiero** que cada venta muestre para quién fue, su total y cómo está de pago (pagada, pagada en parte con lo que todavía se debe, o sin pagar), **para** saber cuáles están saldadas sin abrirlas. (#1020, parte 2 de GH-928: la vendedora abre Sales para encontrar una venta puntual, casi siempre reciente o una por la que pregunta un cliente, y abrirla para mirarla, compartir su Sale bill, corregirla o borrarla. "Cuánto me deben en total" ya lo contestan el bloque "Owed to you" de Home y la vista "Owed to you" de Customers).

**Cuando** miro una Sale que un Customer me pagó solo en parte, **quiero** ver cuánto de ella ya está cubierto junto a cuánto se debe todavía, **para** decidir si le reclamo el resto y con cuánta insistencia, sin abrir su cuenta ni hacer la cuenta yo. (Parte 1 de GH-1278: agrega la cifra `paid` a la API de ventas; ninguna pantalla la muestra todavía y no hay parte programada para mostrarla. La cifra es lo que el **Settlement** cubrió de esa Sale, no lo que el Customer entregó por ella; los Payments de a uno se siguen leyendo en la cuenta del Customer).

**Cuando** recorro mi lista de Sales en el teléfono, **quiero** ver a qué **Customer type** pertenece ahora el Customer de cada venta, **para** reconocer a quién le vendí sin abrir el Customer. (Parte 2 de GH-1278: agrega `customer.type_name` a la fila de la API de ventas; ninguna pantalla lo muestra todavía, y la parte que lo muestre en la tarjeta de Sales la programa el dueño, con su propia comparación con el dibujo. No dice por qué una venta costó lo que costó: eso lo guarda cada Sale line en su **Pricing rule** y se mira en el detalle de la Sale).

# Payment state en pantalla

Cómo se muestra el **Payment state** de una Sale:

- un chip, `SalePaymentChip` (`web/src/screens/ventas/SalePaymentChip.tsx`);
- la tarjeta de Sales, `SaleCard` (`web/src/screens/ventas/SaleCard.tsx`), que lleva el chip y repite su oración en su nombre accesible. Desde #1020 es lo que muestra la lista de Sales, una tarjeta por venta, en todo ancho.

La regla que calcula el estado y lo que todavía se debe vive en la API y está definida en sales.md ("Payment state por venta", parte 1 de GH-500). La cifra de lo ya cubierto (`paid`), que sale de ese mismo estado, está definida acá, en "Lo cubierto de una venta en la API" (parte 1 de GH-1278). El nombre actual del Customer type en la fila de la lista (`customer.type_name`) está definido acá, en "El tipo actual del Customer en la fila de la API" (parte 2 de GH-1278). Esta capacidad solo muestra el estado y nunca lo vuelve a calcular.

Antes, la vendedora no podía saber desde una Sale si estaba pagada en parte ni cuánto quedaba. La lista de Sales mostraba filas con una marca ámbar "owes you" que no decía si la deuda era parcial ni cuánto faltaba, así que abría la venta o la ficha del Customer y lo sacaba a mano. Supuesto: no hay otro atajo que importe. El Balance, el **Total owed**, las **Sales still owing** y "Owed to you" quedan exactamente como están; el conteo de Sales still owing se sigue viendo en el bloque "Owed to you" de Home.

Desde GH-1201 (parte 2 de GH-1116), el detalle de la Sale muestra el mismo `SalePaymentChip`, dentro de `SaleCustomerCard`, con la misma regla y los mismos estados, "Payment can't be shown" incluido. Solo el detalle le pasa un medio (`method`), tomado de `payment_method?.name ?? null`, y el chip lo lee solo para una Sale pagada con un medio no nulo, que entonces se lee "Paid · <medio>" (`sales:card.payment.paidWith`). Sin medio, o con un nombre en blanco, se lee "Paid". `SaleCard` nunca le pasa un medio, así que en la lista una Sale pagada siempre se lee "Paid".

`web/scripts/docs/front-exclude.json` ya no lista `SalePaymentChip.tsx`, `SaleCard.tsx` ni `salePayment.ts`: #1020 los conectó a una pantalla y sacó sus entradas (D-62e6dc23). Queda `^src/screens/ventas/saleWith\.ts$`, para siempre, porque solo lo importan los tests.

## Comportamiento

### Lo cubierto de una venta en la API (`paid`, parte 1 de GH-1278)

Sin la cifra, la vendedora restaba lo adeudado del total de cabeza o abría la cuenta del Customer y leía los Payments. La API de ventas ahora da lo que ya está cubierto de una Sale pagada en parte. Ninguna pantalla lo muestra todavía, y no hay ninguna parte programada para mostrarlo.

- **Qué es**: lo que el **Settlement** cubrió de esa Sale puntual, empezando por la deuda más antigua. No es lo que el Customer entregó por esa Sale, porque un solo Payment puede repartirse entre varias Sales. Ningún texto lo llama así. Un **Deposit** (planeado en GH-1063) cuenta como cubierto sin ningún caso especial, porque el Settlement arranca esa Sale en su total menos el Deposit.
- **Dónde se calcula**: solo en el dominio, en la propiedad de solo lectura `SalePayment.paid` (`app/sales/domain/sale_bill.py`). Para `PaymentState.PART_PAID` es el total menos `still_owed`; para cualquier otro estado es None. Se calcula en cada lectura a partir del mismo Payment state que `still_owed` y nunca se guarda, así que un Payment registrado o eliminado después lo cambia en la lectura siguiente. Ningún router, schema, ayuda de tests ni código del front resta `still_owed` del total.
- **Sin cifra**: una Sale pagada, una sin pagar o una sin Payment state tiene `paid` null, y null nunca es $0. Una Sale pagada en parte cuyo `still_owed` queda fuera del rango entre 0 y el total ya sigue el camino desconocido (`view_payment`, en `app/sales/application/sale_bill.py`, devuelve None), así que también tiene `paid` null. No hay ninguna rama aparte.
- **Dónde va**: `paid: MoneyOut | None`, en la misma forma de dinero que los otros montos y en el Money format del Business, en `SaleOut` (la fila de `GET /api/sales`) y en `SaleDetailOut` (`GET /api/sales/{id}`). Lo arma `_paid_out` (`app/sales/adapters/schemas.py`), que lee solo `payment.paid`. `POST /api/sales` y `PUT /api/sales/{id}/customer` devuelven, para la misma Sale, el mismo valor que la fila de la lista.
- **Lo que no cambia**: el **Sale bill** (`BillPayment`, `BillPaymentOut`), `docs/api/**`, el chip y la tarjeta.
- **Contrato y front**: `paid` es obligatorio y nullable en los tipos de la lista y del detalle de `web/src/api/sales.ts`, con el tipo de dinero que ya existe. También figura en los fixtures `sale.json`, `sale-detail.json` y `sale-detail-gift.json`, en `tests/contract_nullable.py`, en `saleWith.ts` y en `statesSales.ts`.

### El tipo actual del Customer en la fila de la API (`customer.type_name`, parte 2 de GH-1278)

Sin el campo, para saber a qué Customer type pertenece el Customer de una venta, la vendedora abre la ficha del Customer o se lo acuerda. Supuesto: no hay otro atajo que importe (ni una nota en la venta ni una planilla aparte). La API de ventas ahora da el nombre actual del tipo en la fila de la lista, para que una parte posterior lo muestre en la tarjeta de Sales. Ninguna pantalla lo muestra todavía.

- **Qué es**: el nombre **actual** del Customer type del Customer de la venta, leído en el momento del pedido. Un tipo renombrado se lee con su nombre nuevo. No es lo que cotizó la venta: cada Sale line guarda su **Pricing rule** y su propia copia del nombre del tipo, que nunca sigue un renombre ni un borrado, y eso se mira en el detalle de la Sale. Ningún texto puede presentar este nombre como el motivo de un precio.
- **Dónde va**: `customer.type_name: str | None` solo en la fila de la lista, `SaleOut`, mediante `SaleListCustomerOut` (que extiende `SaleCustomerOut`) en `app/sales/adapters/schemas.py`. La llevan `GET /api/sales`, `POST /api/sales` y `PUT /api/sales/{id}/customer`, que dan el mismo valor, campo por campo, que la fila de la lista para la misma Sale. `_out` sigue siendo el único que arma un `SaleOut`.
- **Null en cuatro casos**:
  - el interruptor Customer types de las **Pricing settings** está apagado, también para un Customer del **VIP type**: la pertenencia se conserva pero ni se muestra ni se aplica;
  - la venta no tiene Customer (**Sale without a customer**);
  - el Customer no tiene tipo;
  - el tipo es de otro Business. El join del adaptador está acotado al propio Business, así que nada de otro Business, ni señal de que existe, llega a la fila. El caso es un estado imposible que solo construye un test por el motor, y la fila igual dice null.
- **Dónde se aplica el interruptor**: solo en la capa de aplicación de ventas, con `customer_type_name_shown(view, settings)` (`app/sales/application/view_sales.py`), que devuelve el nombre solo con `settings.is_vip_customers` encendido y la venta con Customer. El adaptador SQL (`SqlSales._views`) trae el nombre con un `outerjoin` a `CustomerTypeRow` acotado al Business y nunca lee las Pricing settings.
- **Costo**: una cantidad fija por pedido, nunca una lectura más por fila: una lectura de las Pricing settings por pedido. `tests/sales/test_list_cost.py` fija 10 sentencias (antes 9, sales.md criterio 56) y 7 sin Customer (antes 6); la igualdad entre 30 y 300 ventas y el control del plan siguen.
- **Lo que no cambia**: el detalle de la Sale (`SaleDetailOut`, `GET /api/sales/{id}`) sigue con `SaleCustomerOut` y no tiene la clave `type_name`; `customer.vip` se comporta exactamente como antes; el Sale bill, el chip, la tarjeta y toda pantalla quedan como estaban.
- **Contrato y front**: `type_name: string | null` es obligatorio solo en el tipo del Customer de la lista en `web/src/api/sales.ts`. Figura en el fixture `sale.json` (no en los del detalle), declarado nullable en `tests/contract_nullable.py`, y en `saleWith.ts`, `statesSales.ts` y los fakes que marque el chequeo de tipos. No agrega ningún WalkState, infractor ni entrada de `front-exclude.json`.
- **Entrega**: agregar el schema propio de la fila es un corte para el chequeo de diferencias de la API (ADR-0066). El cuerpo del pull request lleva, en una línea propia, la declaración `Breaking-API:` que dice que las tres rutas devuelven el Customer con el `type_name` nullable agregado y que `id`, `name` y `vip` no cambian. Va en el cuerpo, nunca en un mensaje de commit, y `docs/api/**` no se edita a mano.

### Una sola fuente para la oración del pago

`web/src/screens/ventas/salePayment.ts` es el único lugar que convierte `payment_state` y `still_owed` en lo que se lee:

- `paymentView(state, stillOwed, money)` devuelve la variante (`paid`, `unpaid`, `part_paid` o `unknown`) y, solo para `part_paid`, el monto ya formateado.
- `paymentText(t, view, method?)` devuelve la oración. Para `paid` con un medio que no está en blanco devuelve "Paid · <medio>", y si no, "Paid".

El chip dibuja esa oración y la tarjeta la lleva en su nombre accesible, así que lo que se ve y lo que se escucha nunca pueden decir cosas distintas.

### El chip

- **Qué lee**: solo `payment_state` y `still_owed` de la Sale (props `state` y `stillOwed`) y, cuando se lo pasan, el nombre del medio (prop `method`), que lee solo si la Sale está pagada. El formateador de dinero del Business sale de `useMoney()`. Nunca lee `still_owing`, los Payments ni el Balance del Customer.
- **Estados**:

| Estado | Lo que lee la vendedora | Clase |
|---|---|---|
| `paid` | "Paid", o "Paid · <medio>" cuando el detalle le pasa un medio | `.payment-chip--paid` |
| `unpaid` | "Unpaid" | `.payment-chip--unpaid` |
| `part_paid` con `still_owed` mayor que 0 | un círculo lleno a la mitad y "Part-paid · {amount} owed" | `.payment-chip--part-paid` |
| null, un valor desconocido, o `part_paid` con `still_owed` null, no finito, 0 o negativo, o que en el Money format queda en $0 | el **Attention icon** y "Payment can't be shown" | `.payment-chip--unknown` |

- **El monto**: es exactamente `still_owed`, en el **Money format** del Business (su símbolo y sus decimales). Va en su propio elemento con la clase de cifra `.cifra-n` (**Tabular figures**) dentro de la oración. Nunca se saca del total, de los Payments ni del Balance, aunque no coincida con ellos.
- **Nunca un estado adivinado**:
  - Pagada en parte significa que todavía se debe algo. Un `part_paid` cuyo `still_owed` es null, no finito o menor o igual a 0 muestra "Payment can't be shown". Lo mismo pasa si el monto formateado da lo mismo que $0 (por ejemplo, 0,4 en un Business sin decimales). Nunca muestra $0 ni un monto inventado.
  - El `switch` de `paymentView` es exhaustivo, con un `assertNever` propio que no tira error. Su rama por defecto da la variante `unknown`, así que un valor que mande un servidor más nuevo no rompe la pantalla.
  - En la lista, una venta sin estado muestra "Payment can't be shown" solo en su propia tarjeta; las demás tarjetas no se ven afectadas.
- **Nunca solo por color**: cada estado se lee por su palabra, y pagada en parte también por su círculo. Unpaid y Part-paid comparten el tono de deuda y se distinguen por la palabra y el círculo.
- **Nombre accesible**: el círculo y el Attention icon (un `Icono` sin etiqueta) son decorativos, con `aria-hidden`. El texto del chip es su nombre accesible, según la **Icon and text rule**. El chip no se toca y no tiene estado de presión.
- **Teléfono angosto**: el chip (`inline-flex` con `flex-wrap: wrap`) pasa a una segunda línea cuando hace falta. No usa elipsis ni `overflow: hidden`, así que el monto nunca se corta, se acorta ni se oculta (**Phone first**). Dentro de la tarjeta, el monto (`.sale-card .payment-chip .cifra-n`) lleva `white-space: nowrap`: el chip se parte entre palabras, nunca dentro de la cifra.
- **Aspecto**: una píldora chica (`border-radius: 999px`, `padding: 2px 8px`) con la letra de `.rotulo` y sin borde, el mismo lenguaje de la píldora de VentaDetalle. El círculo mide 0,8em, así que crece con el texto.
- **Colores**: las reglas `.payment-chip*` de `app.css` usan solo tokens, y solo pares que ya están en la tabla de contraste del README. Cada color está en una regla de una sola clase. No se usa verde (`--positivo`) ni ningún hex.
  - Paid es neutro: `--tinta2` sobre `--superficie`, por decisión del dueño (estilo limpio: solo resalta lo que pide atención). Sobre una tarjeta blanca se lee como texto apagado, sin píldora visible.
  - Unpaid va en el tono de deuda que la app ya usa para lo que se debe: `--deuda` sobre `--deuda-fondo`, por decisión del dueño.
  - Pagada en parte va en `--deuda2` sobre `--deuda-fondo`, con el círculo (`.payment-chip__half`) en `--deuda`: borde de 1px y mitad rellena.
  - La línea desconocida sigue la regla del Attention icon (Icon and text rule y regla Attention del README): `--critico` sobre `--superficie`, y el ícono toma ese color por `currentColor`.
  - Si el chip o la tarjeta necesitaran un par que no está en la tabla de contraste, el trabajo se frena y se informa; nunca se agrega un par.
- **Censo de colores** (`colorCensus.ts`): lleva una entrada por cada selector del chip cuya regla usa un color de estado. Cada una nombra la palabra o la forma que lleva su significado y cita `SalePaymentChip.test.tsx`:
  - `.payment-chip--unpaid`: la palabra "Unpaid".
  - `.payment-chip--part-paid`: la palabra "Part-paid" y el círculo.
  - `.payment-chip--unknown`: el Attention icon y la oración "Payment can't be shown".
  - `.payment-chip__half`: el círculo junto a la palabra "Part-paid".

  `.payment-chip--paid` no entra, porque es neutro y el control del censo rechaza una entrada sin color de estado. Por lo mismo, ninguna regla `.sale-card*` entra: la tarjeta usa solo tokens neutros (`--tinta`, `--tinta2`, `--linea`). Una regla `.sale-card*` futura con un color de estado llevaría su propia entrada y su test.

### La tarjeta de Sales (`SaleCard`)

- **Qué es**: un solo `InAppLink` con clase `.sale-card` que lleva al detalle de la Sale (`/sales/:id`, armado desde la tabla de rutas con `pathTo(SALE, { id })`). Recibe la Sale (prop `sale`) y usa `useMoney()`. Mide al menos 44 px de alto (`min-height: var(--alto-tocable)`).
- **Qué lee**: de la Sale, solo `payment_state`, `still_owed`, `total`, `lines`, el nombre del Customer, `id` y `date`. Nunca lee `still_owing`, los Payments, una marca VIP, el Payment method ni el Balance del Customer, y nunca lee el reloj del dispositivo. Todavía no lee `customer.type_name` (parte 2 de GH-1278): mostrarlo es de una parte posterior.
- **Contenido, en este orden**:
  1. `.sale-card__name`: el nombre del Customer, o "No customer" en una **Sale without a customer**. Nunca muestra una marca VIP, aunque el Customer la tenga.
  2. `.sale-card__items`: la primera Sale line en el orden guardado, como `{{name}} × {{quantity}}` (`.sale-card__item`), con el formateador de cantidad de siempre y sin palabra de unidad (**Assume nothing**). La × es U+00D7. Cuando hay otras líneas le sigue `.sale-card__more`, "+N more" con la cantidad de líneas restantes. Un **Gift** cuenta como línea.
  3. `.sale-card__total`: el total de la Sale con el **Shipping charged**, en la clase de cifra `cifra-n` (**Tabular figures**).
  4. El chip de pago, sin medio.
  5. `.sale-card__date`: la fecha propia de la Sale como dd/mm (`formatDateShort(sale.date)`), también para las de hoy.
- **Lo que no muestra**: gramos, la **Note**, el **Sale number**, una marca VIP, el Customer type, un chevrón, el Payment method ni el Balance del Customer. Todo eso, salvo el Balance y el Customer type, sigue en el detalle de la Sale.
- **Nombre accesible**: `sales:card.name`, "{{customer}}, {{items}}, {{payment}}, total {{total}}". Por ejemplo: "Ana Pérez, Blue Dream × 5 +1 more, Paid, total $ 11.000".
  - `{{items}}` es el texto de la primera línea, más un espacio y "+N more" cuando lo hay.
  - `{{payment}}` es la oración del chip, tomada de `salePayment.ts`.
  - El nombre no lleva la fecha.
- **Presión**: `.sale-card` está en el grupo `--superficie` del bloque `/* pressed */` vivo y en `SELECTABLE` de `touch.test.ts`. `.fila-venta` ya no está en ninguno de los dos (#1020); solo queda en la foto congelada `pressedBlock.bdc2945.ts`.
- **Disposición** (`app.css`, solo tokens, #1020):
  - una grilla de dos columnas: a la izquierda el texto (`minmax(0, 1fr)`, así que puede achicarse), a la derecha el total y el chip (`fit-content(60%)`). Fila 1: nombre y total; fila 2: línea de productos y chip; fila 3: fecha, con el chip pudiendo ocupar también esa fila;
  - el nombre (16 px, 600) y la línea de productos se cortan con elipsis, y la línea de productos se achica primero (`flex: 0 10 auto`); "+N more" no se achica;
  - el total (17 px, 600) y el chip nunca se achican; el total va en `nowrap` y el chip igual puede pasar a una segunda línea, con su monto nunca cortado;
  - la línea de productos y la fecha van en 13 px y `--tinta2`; el nombre y el total en `--tinta`;
  - las tarjetas se separan con una línea de 1 px en `--linea`, sin línea bajo la última.
- **Dibujo**: el dibujo de la tarjeta está en `Pedidos.dc.html` (decisión 2 del humano en GH-928). Las diferencias con ese dibujo (los chips dibujados como texto de color, el ícono en Pagado y Sin pagar, las tarjetas con botones de acción y Pagado en verde) quedan resueltas por esta definición y por las decisiones de GH-928: una tarjeta es un solo link, sin acciones, y Paid es neutro. Ante una diferencia, rige **Drawing as guide**: cuenta solo si el dueño, en el teléfono, leería o haría algo distinto.

### En pantalla: Sales

![Ventas](../assets/screens/Ventas.webp)

(La imagen se vuelve a tomar después del merge de #1020; hasta entonces puede mostrar las filas de antes, y gana el texto).

- **La lista**: `Ventas.tsx` dibuja una `SaleCard` por venta dentro de `.sale-card-list`, en todo ancho. Cada tarjeta es un solo link a su venta, así que encontrar y abrir una venta lleva 2 toques desde cualquier Tab root y llegar a su Sale bill lleva 3, los mismos que con las filas.
- **Lo que no cambia**: las pestañas de período, el total y la cantidad del período, el orden, el estado de carga y el estado vacío siguen como los define sales.md.
- **Lo que se fue, para siempre**: las filas `.lista-ventas`/`.fila-venta*`, la marca "owes you" con su total ámbar (`SALES_TEXT.owesYou`, sacado del Copy module y de `en.baseline.json`), la insignia VIP y los gramos de cada venta. Ninguno vuelve, ni visible ni oculto (D-69509906). La lista del front ya no lee la configuración de precios para la insignia VIP, así que abrir Sales hace un pedido menos; el servidor sí lee las Pricing settings una vez por pedido para decidir `customer.type_name` (parte 2 de GH-1278). El conteo de **Sales still owing** ya no se muestra en Sales: se ve solo en el bloque "Owed to you" de Home.
- **En la computadora**: las mismas tarjetas, más anchas, sin pulido dedicado (**Phone first**). `Ventas.dc.html` y `VentasCompu.dc.html` quedan reemplazados para la lista (decisiones 1 y 2 del humano en GH-928).
- **Sin filtro ni orden por estado**: la lista no filtra ni ordena por Payment state ni por Customer type.
- **Salida ante "Payment can't be shown"**: abrir la venta. Desde GH-1201 el detalle muestra el mismo chip con la misma regla, así que ahí también se lee "Payment can't be shown". Lo que se debe se lee en la cuenta del Customer.
- **e2e**: los localizadores de la lista son `.sale-card`; `payments.spec.ts` encuentra la tarjeta por `.sale-card__total` y espera que su `.payment-chip` diga `Unpaid`.

### Textos

Viven solo en el **Copy module**, en inglés:

- en `web/src/copy/locales/en/sales.json`, con su `en-XA` generado;
- en `en.baseline.json`, con las filas `sales.ts:SALE_PAYMENT_TEXT.*` y `sales.ts:SALE_CARD_TEXT.*`;
- en `baselineKeys/sales.json`.

Son las palabras exactas de la tabla del Tech Writer que el humano pegó en la decisión 2 de GH-928:

- `sales:card.payment.paid`: "Paid".
- `sales:card.payment.paidWith`: "Paid · {{method}}", solo en el detalle.
- `sales:card.payment.unpaid`: "Unpaid".
- `sales:card.payment.partPaid`: "Part-paid · {{amount}} owed".
- `sales:card.payment.unknown`: "Payment can't be shown". Antes decía "Payment cannot be shown" y la corrigió GH-928 por decisión 2 del humano, que reemplaza la nota anterior de que un aviso no lleva contracciones.
- `sales:card.noCustomer`: "No customer".
- `sales:card.item`: "{{name}} × {{quantity}}".
- `sales:card.more`: "+{{count}} more". Sigue la regla de conteo del repo, con la misma forma para todo conteo (`more_one` y `more_other`).
- `sales:card.name`: "{{customer}}, {{items}}, {{payment}}, total {{total}}".

`SALES_TEXT.owesYou` ("owes you") ya no existe (#1020). Ninguno de estos textos nombra una unidad, una moneda ni un tipo de producto (**Assume nothing**). El nombre del medio de "Paid · <medio>" es dato propio del Business, nunca un texto fijo, y solo aparece en el detalle. Las partes 1 y 2 de GH-1278 no agregan ningún texto; el nombre del Customer type es dato propio del Business.

### Ayuda de tests

`saleWith(state, overrides?)` (`web/src/screens/ventas/saleWith.ts`, solo para tests) devuelve una `Sale` tipada con `payment_state` y `still_owed` puestos como par, con `paid`, obligatorio y nullable, desde la parte 1 de GH-1278, y con `customer.type_name`, obligatorio y nullable, desde la parte 2. Los `overrides` se aplican al final. Las pruebas de la tarjeta arman sus ventas solo con `saleWith`, nunca con `still_owing` ni `payment`. Ni `saleWith` ni ningún fake calcula `paid` restando `still_owed` del total.

## Criterios de éxito

1. **Se lee sin color**: en el teléfono, el estado se lee por la palabra, y pagada en parte también por el círculo. Nunca se lee solo por el color.
2. **El monto de la venta, tal cual**: lo que se debe de una venta pagada en parte es exactamente su `still_owed`, en el Money format del Business, también cuando no coincide con el total. Evidencia: el test con un `stillOwed` distinto del total.
3. **Nunca un estado adivinado**: el chip muestra "Payment can't be shown" con el Attention icon decorativo en tres casos: cuando los hechos de pago no se concilian (null), cuando llega un valor desconocido y cuando un `part_paid` trae un `still_owed` inservible. Nunca muestra un estado adivinado ni $0, y en la lista no afecta a las demás tarjetas.
4. **Assume nothing**: ningún texto fijo del chip ni de la tarjeta nombra una unidad, una moneda, un Payment method ni un tipo de producto, los montos siguen el Money format del Business, y todos los textos viven solo en `web/src/copy/`.
5. **Nada se corta**: el chip pasa a una segunda línea y el monto nunca queda cortado ni oculto. Evidencia: el test de `Ventas.test.tsx` con un monto de nueve dígitos que queda entero en un solo `.cifra-n`. El Mobile check (sin infractores nuevos) recorre `/sales` en el teléfono, pero su negocio de muestra solo tiene ventas pagadas, así que todavía no ve un chip pagado en parte ni desconocido en un navegador.
6. **Lo que se ve es lo que se escucha**: el nombre accesible de la tarjeta contiene, para cada estado, exactamente el texto visible de su chip, porque los dos salen de `salePayment.ts`. Evidencia: `SaleCard.test.tsx`.
7. **Solo los hechos de esta venta**: la tarjeta toma la fecha de la propia Sale (dd/mm) y nunca del reloj. Tampoco lee `still_owing`, los Payments ni el Balance del Customer.
8. **Cada venta, sin abrirla** (#1020): en el teléfono, para cada venta de la lista, la vendedora sabe sin abrirla si está Paid, Part-paid (con lo que todavía se debe) o Unpaid.
9. **Sin la marca vieja** (#1020): nada en la lista de Sales usa la marca "owes you" ni su texto; un grep de `fila-venta|lista-ventas|te-debe|owesYou` en `web/` y `scripts/` solo encuentra `pressedBlock.bdc2945.ts`. El conteo de Sales still owing sigue en Home.
10. **Sin toques de más** (#1020): encontrar y abrir una venta, y llegar a su Sale bill, no lleva más toques que con las filas.
11. **El mismo chip en el detalle** (GH-1201): el detalle de una Sale lee el mismo estado que su tarjeta en la lista, y una Sale pagada con medio se lee "Paid · <medio>" solo en el detalle. Evidencia: `VentaDetalle.test.tsx`.
12. **Lo cubierto cierra con lo adeudado** (parte 1 de GH-1278): en toda Sale pagada en parte, `paid` más `still_owed` da exactamente el total de la Sale, con los decimales del Money format del Business. Evidencia: los tests de dominio de `SalePayment.paid` y el test de todos los estados de `tests/sales/test_payment_state_api.py`, contra `_settlement`, en la lista y en el detalle.
13. **Sin cifra no es $0** (parte 1 de GH-1278): una Sale pagada, una sin pagar o una cuyo pago no se puede mostrar (incluida una pagada en parte con `still_owed` fuera del rango entre 0 y el total) tiene `paid` null, nunca $0, y las demás filas no cambian. Evidencia: los tests con `_bend` en `GET /api/sales`, `GET /api/sales/{id}` y `PUT /api/sales/{id}/customer`, y el test de `view_payment`.
14. **La misma cifra en cada respuesta** (parte 1 de GH-1278): la fila de la lista, el detalle y las respuestas de `POST /api/sales` y `PUT /api/sales/{id}/customer` dan el mismo `paid` para la misma Sale.
15. **Una sola resta** (parte 1 de GH-1278): `paid` sale solo de `SalePayment.paid`, a partir del mismo Settlement que el Payment state, y nunca se guarda. Ningún router, schema, ayuda de tests ni código del front resta `still_owed` del total.
16. **Apagado no se ve** (parte 2 de GH-1278): con Customer types apagado, `customer.type_name` es null en toda fila, también para un Customer del VIP type, y en ese mismo caso `vip` no cambia. Evidencia: `tests/sales/test_sale_list_type_name.py`.
17. **El nombre de hoy** (parte 2 de GH-1278): con Customer types encendido, la fila da el nombre actual del tipo del Customer, y un tipo renombrado por su ruta se lee con su nombre nuevo. `PUT /api/sales/{id}/customer` da el tipo del Customer recién asignado. Evidencia: `tests/sales/test_sale_list_type_name.py`.
18. **Sin Customer o sin tipo, nada** (parte 2 de GH-1278): una Sale without a customer y una venta de un Customer sin tipo dan `type_name` null. Evidencia: `tests/sales/test_sale_list_type_name.py`.
19. **Nada de otro Business** (parte 2 de GH-1278): un Customer apuntado por el motor a un tipo de otro Business da `type_name` null, y ninguna respuesta revela que ese Business existe. Evidencia: el test de aislamiento con `other_client` de `tests/sales/test_sale_list_type_name.py`.
20. **Todo lo demás igual** (parte 2 de GH-1278): `GET /api/sales/{id}` no tiene la clave `type_name`; las respuestas de `POST /api/sales` y `PUT /api/sales/{id}/customer` son iguales, campo por campo, a la fila de la lista; la lista hace 10 sentencias con Customer y 7 sin él, las mismas con 30 que con 300 ventas, sin nada agregado por fila. Evidencia: `tests/sales/test_sale_list_type_name.py` y `tests/sales/test_list_cost.py`.

## Pendiente

- Confirmar con la **Design capture** de `/sales` contra `Pedidos.dc.html`, que ningún líder pudo ver antes del merge, que Paid, neutro, se sigue leyendo como parte de la misma familia de chips.
- Que un chip pagado en parte y uno desconocido se vean en un navegador en el teléfono: el negocio de muestra fijado solo tiene ventas pagadas, y cambiarlo cambia todas las listas de infractores.
- Decidir si "Payment can't be shown" necesita una forma de resolverlo ahí mismo. Hoy la salida es abrir la Sale, que muestra el mismo chip.
- Volver a tomar `Ventas.webp` después del merge de #1020.
- Los comentarios de cabecera de `SaleCard.tsx` y `SalePaymentChip.tsx` todavía dicen que no están en ninguna pantalla; ya no es cierto.
- Mostrar `paid` en la lista de Sales y en el detalle: no tiene parte programada (la parte 2 de GH-1278 entregó `customer.type_name` en su lugar). Su texto no puede llamarlo lo que el Customer entregó por la Sale.
- Mostrar el Customer type en la tarjeta de Sales a partir de `customer.type_name`: una parte posterior que programa el dueño, con su propia redacción y su comparación con el dibujo. Su texto no puede presentarlo como el motivo del precio de la venta.
- sales.md, criterio 56, todavía dice que `GET /sales` hace 9 sentencias; desde la parte 2 de GH-1278 son 10 (7 sin Customer).
