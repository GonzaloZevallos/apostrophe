# Apostrophe

El back office de los negocios chicos que venden productos, por unidad, por peso, por volumen o de otras formas: qué vende cada uno y a qué precio, qué entra y qué sale del Stock, quién debe qué, en qué gasta y si gana plata. Una instalación guarda varios Businesses, y nunca se mezclan. Reemplaza la planilla `Control_de_ventas_y_gastos`.

Cada término lleva `_In the app_`: la palabra en inglés que una persona ve en pantalla (la app está en inglés, `docs/product/product-language.md`); donde el término del glosario se leería como código, la palabra de pantalla es una más simple en inglés. El código, los tests y los docs usan el término del glosario. Las definiciones están escritas en español; los términos, `_In the app_` y `_Avoid_` siguen en inglés.

## Businesses y Users

**Business**:
La operación de un vendedor y todo lo que se registra para ella: Products, precios, Customers, Sales, Stock, Expenses y Catalog. Nada de lo registrado para un Business se ve nunca desde otro.
_In the app_: Business
_Avoid_: tenant, account, store, shop, organization

**User**:
Una persona que inicia sesión en la app y trabaja en exactamente un Business.
_In the app_: User
_Avoid_: operator, admin, member, seller, customer (customers never log in)

**Invitation**:
Un link que deja entrar a una persona, una sola vez, en un plazo de siete días: o bien para abrir un Business propio nuevo, o bien para sumarse al Business que lo emitió.
_In the app_: Invitation
_Avoid_: signup link, referral, code

**Business logo**:
La imagen propia de un Business, un PNG o JPEG de hasta 1.048.576 bytes; es un registro de ese Business, nunca se ve desde otro, y no es la Yerba mark, que es del producto. Todavía no se muestra en ningún lado: ni en el Catalog, ni en Telegram, ni en una pantalla.
_In the app_: no tiene palabra propia
_Avoid_: logo, avatar, Yerba mark

## Catalog y precios

**Product**:
Lo que vende un Business, identificado por su nombre dentro de ese Business; es la única palabra para eso en el código, en la API (`/api/products`, `product_id`) y en pantalla, "Product" / "Products" para todo Business, sin ninguna configuración para otra palabra. Su Stock, sus Stock entries, sus precios, su aviso de Stock bajo y sus Catalog attributes están en su propia página, en la pestaña Products; sin Product history se puede eliminar, y con historial se archiva y restaura. Las columnas siguen siendo `variety_id` hasta que se renombre la tabla `variety` y los paths del front `/varieties/*` no cambian (ADR-0061).
_Avoid_: variety, varieties, strain, item, SKU, article, product word
_In the app_: Product; la pestaña es Products.

**Price entry**:
El List price de un Product, y opcionalmente sus Bulk steps (de 0 a 5, cada uno un Bulk price con su Bulk minimum; por ahora se registra uno como máximo) y un VIP price, que rige desde una fecha en adelante. Nunca se edita una vez que se registra: una Price entry posterior la reemplaza desde su propia fecha, y una equivocada se elimina, nunca se reescribe; una Sale no se ve afectada porque cada Sale line registra el precio al que se vendió. Una regla desactivada al momento de registrar no guarda nada para esa regla. Planned in GH-318 (not yet in the code): lo que cambia junto a esta Price entry se cuenta en el bloque de cierre de abajo. _In the app_: Price (price history).
_Avoid_: price change, price update, tariff
_In the app_: Price (price history)

**Current price**:
Para un Product en una fecha dada, la Price entry con la fecha de vigencia más reciente en esa fecha o antes. Un Product sin una Price entry así no tiene precio ese día.
_In the app_: Current price
_Avoid_: today's price, active price

**List price**:
El precio de un Product por cada una de su propia Unit (una unidad, un kilo, un gramo) cuando no se aplica ninguna otra regla. Si la Unit falta o es desconocida, se muestra sin nombrar ninguna y nunca se supone `gram` (docs/product/product-unit.md). _In the app_: Price per {Unit} ("Price per unit", "Price per kilo", "Price per gram"), o Price si la Unit falta o es desconocida.
_Avoid_: base price, regular price

**Bulk price**:
Un precio por gramo más bajo que se aplica a una Sale line cuando la Bulk basis de la Unit de esa línea en su Sale llega al Bulk minimum del Product de esa línea. Es opcional: una Price entry tiene tanto Bulk price como Bulk minimum, o ninguno de los dos. Existe solo en un Business con la opción Bulk price activada.
_Avoid_: discount, wholesale price
_In the app_: Bulk price

**Bulk minimum**:
La cantidad de un Product desde la cual se aplica su Bulk price; la alcanza la Bulk basis de la Unit de ese Product en la Sale entera, nunca una Sale line sola ni las líneas de otra Unit. El formulario New price de un Product existente lo pide en la Unit de ese Product, con su etiqueta, su ayuda ("From how many kilos it applies") y su teclado según esa Unit; si la Unit falta o es desconocida, la etiqueta es "Minimum", sin ayuda y con teclado decimal, y nunca se supone `gram` (docs/product/product-unit.md).
_Avoid_: threshold, minimum order
_In the app_: Minimum in grams; Minimum in {abreviatura de la Unit} con otra Unit conocida ("Minimum in u", "Minimum in kg"); Minimum si la Unit falta o es desconocida.

**Bulk step**:
Un Bulk price con su Bulk minimum dentro de una Price entry: desde qué cantidad de un Product rige y a qué precio por su Unit. Una Price entry tiene de 0 a 5, en orden estricto, y se aplica el más alto que se alcanza; en el formulario de precio cada uno es una fila del bloque "Bulk price". Hasta una parte posterior de GH-1762 se registra uno como máximo por Price entry y ninguna pantalla muestra esas filas. _In the app_: step.
_Avoid_: tier, bracket, level, volume discount

## Customers y lo que se debe

**Customer**:
Una persona a quien un Business le vende, identificada dentro de ese Business por su propio registro. El nombre es la forma en que un User la reconoce; el Phone number, cuando hay uno, es un dato de contacto opcional y nunca se exige para registrar a alguien ni para seguir vendiéndole. La misma persona que le compra a dos Businesses es un Customer distinto en cada uno.
_Avoid_: client, buyer, contact, user
_In the app_: Customer

**Phone number**:
Dato de contacto opcional de un Customer, guardado en una sola forma internacional: uno tipeado con + sigue la regla del país de su código (o se guarda como + y 8 a 15 dígitos si el código no está en la lista), y uno sin + se lee con la regla del Phone country que muestra el formulario, o se rechaza con Other. Un valor en blanco significa que no hay ninguno, dos Customers de un Business nunca comparten uno, y un número mandado sin tocar al editar se conserva sin leer ningún país. Se muestra agrupado según el país de su propio código (p. ej. +598 99 123 456), y tal como está guardado cuando su código no está en la lista o su largo no tiene plantilla; agrupar solo agrega espacios y guiones. En la app: Phone.
_Avoid_: contact, handle, username, identifier
_In the app_: Phone

**VIP customer**:
Un Customer del VIP type, que paga el VIP price de un Product cuando lo tiene y es menor que lo que da cualquier otra regla. Solo en un Business con el interruptor Customer types activado; mientras está desactivado, la pertenencia sigue guardada pero ni se muestra ni se aplica. La marca VIP de antes queda congelada, no se lee ni se escribe. _In the app_: VIP customer (la marca VIP).
_Avoid_: friend, Amigo, preferred customer
_In the app_: VIP customer

**Customer type**:
Un grupo de Customers que define el vendedor, con un nombre único en el Business (sin importar mayúsculas ni espacios, hasta 40 caracteres) y un ícono neutro; un Customer está en uno como máximo, o en ninguno. Un Business nuevo arranca sin ninguno, y uno con Customers no se puede eliminar; eliminarlo se lleva sus Customer-type prices. Cada tipo puede tener Customer-type prices, aunque en esta parte solo el VIP type los recibe. _In the app_: Customer type.
_Avoid_: tier, segment, group, VIP mark
_In the app_: Customer type

**Sale**:
Todo lo que un Customer se lleva de una vez: una fecha, como máximo un Customer, el Shipping charged, una Note opcional y una o más Sale lines. Una Sale cuenta en su propia fecha, esté paga o no. Su Customer puede omitirse solo cuando no queda nada adeudado.
_Avoid_: order, transaction, purchase (that is stock coming in)
_In the app_: Sale

**Save key**:
La clave opcional, de 1 a 128 caracteres ASCII visibles, que identifica una Sale in progress, para que repetir su guardado registre una sola Sale. Solo una Sale registrada la toma, por Business, y queda usada aunque la Sale se elimine: una repetición con el mismo contenido (según `fingerprint_of`, sobre el pedido tal como se mandó) devuelve el primer éxito byte por byte, y otro contenido o una Sale eliminada responden 409 `sale.key_already_used`. Desde la parte 3 de GH-1688 `POST /api/sales` acepta un `save_key` opcional (inválida: 422 `sale.save_key_invalid`) y la tabla `sale_save_key` guarda su huella y su primera respuesta; ninguna pantalla la manda todavía.
_Avoid_: idempotency token, request id, nonce, dedupe key, draft id
_In the app_: no tiene palabra propia

**Sale without a customer**:
Una Sale pagada por completo en el acto a alguien que no está registrado como Customer, muchas veces una persona que quizá nunca vuelva a comprar. Cuenta en todos los totales y en el historial de ningún Customer. Se le puede asignar un Customer más adelante, una sola vez; nunca pasa de un Customer a otro.
_In the app_: No customer
_Avoid_: anonymous sale, walk-in, guest, consumidor final

**Sale line**:
Un Product y su cantidad dentro de una Sale, con el precio por gramo al que se vendió. Para el Bulk minimum cuenta junto con las demás líneas de su misma Unit en la Bulk basis de su Sale, nunca sola ni con las de otra Unit. Su total y su Special price siguen usando su propia cantidad.
_Avoid_: item, row, product
_In the app_: Line

**Gift**:
Gramos entregados gratis dentro de una Sale: se cobra $0 y igual se descuentan del Stock. Los gramos que se reparten para promocionar el Business son una Promotion, nunca un Gift. _In the app_: Gift.
_Avoid_: sample, freebie
_In the app_: Gift

**Special price**:
Un total mayor que 0, con hasta los decimales del Money format del Business, tipeado a mano para una Sale line, que reemplaza al calculado. Una Sale line gratis es un Gift, nunca un Special price de $0. _In the app_: Special price.
_Avoid_: override, custom price, discount
_In the app_: Special price

**Pricing rule**:
Qué regla fijó el precio de una Sale line: list, bulk, Customer type, gift o Special price, y VIP solo en las líneas guardadas antes de los Customer-type prices. Exactamente una por Sale line, guardada con su precio cuando se registra la Sale y nunca se vuelve a calcular; la de Customer type guarda el tipo y una copia de su nombre, que nunca sigue un renombre ni un borrado, y gana un empate con el Bulk price. _In the app_: list, bulk, el nombre del tipo, VIP, gift, special.
_Avoid_: type, price type, Amigo
_In the app_: list, bulk, VIP, gift, special

**Shipping charged**:
Lo que el Customer paga por el envío, sumado a lo que compró.
_In the app_: Shipping charged
_Avoid_: delivery fee, shipping cost (that is an expense)

**Note**:
Texto libre en una Sale para recordar lo que el resto no dice, como quién compró cuando no hay Customer.
_In the app_: Note
_Avoid_: comment, description, memo

**Payment**:
El dinero que un Customer entrega en una fecha, con uno de los Payment methods de su Business, sin Note. Puede ser un On-the-spot payment registrado con su Sale, o un Payment posterior registrado mediante Record payment, que se abre con "Collect" en una fila de deudor de Customers o Home o desde la ficha del Customer. Su fecha, monto y medio nunca cambian; se elimina y se vuelve a registrar, nunca se edita. _In the app_: Payment.
_Avoid_: collection, settlement, receipt, abono
_In the app_: Payment

**Payment method**:
Una forma en que le pagan a un Business, de su lista propia: un nombre único en el Business (sin importar mayúsculas ni espacios, archivados incluidos, hasta 60 caracteres), un ícono de un conjunto fijo y neutro y una posición. Todo Business arranca con "Cash" y "Transfer", medios comunes que se renombran, reordenan, archivan o eliminan como cualquiera; uno con Payments o con Expenses solo se archiva, y el último ofrecido no se puede sacar. Un Payment o una Expense (opcional, GH-837) apunta a su medio por id, así que muestra su nombre actual aunque el medio se archive después (ADR-20261111-payment-methods-by-id); elegir un medio archivado se rechaza, conservar el que ya tiene no. _In the app_: Payment method.
_Avoid_: payment type, channel, Owing, paid later

**Balance**:
Lo que debe un Customer: lo que compró y no pagó, menos sus Payments; se calcula en el momento. Un Payment posterior siempre salda primero la deuda más antigua. Menor que cero es un Credit. _In the app_: Owes you.
_Avoid_: debt account, tab, cuenta corriente
_In the app_: Account / Owes

**Owing since**:
La fecha de la Sale más antigua de un Customer que no está pagada por completo.
_In the app_: Since
_Avoid_: overdue date, due date

## Stock

**Stock entry**:
Gramos de un Product que entran en una fecha, con un único origen: Purchase, Harvest, Opening stock o Adjustment. Una Purchase lleva su costo total; un Adjustment puede ser negativo. A diferencia de una Price entry, cualquier Stock entry se puede editar o eliminar en cualquier momento, sin importar lo que ya haya alimentado: su fecha, gramos, costo u origen (ADR-0009).
_In the app_: Entry
_Avoid_: restock, delivery, intake

**Purchase**:
Una Stock entry que el Business pagó. Su costo es dinero que sale en su fecha.
_In the app_: Purchase
_Avoid_: order, buy

**Lot**:
Los gramos de una Stock entry junto con su costo por gramo. Los gramos vendidos, regalados o retirados salen primero del Lot más antiguo de su Product, el más antiguo por fecha; una Stock entry o un Stock withdrawal registrados tarde o corregidos ocupan su lugar por fecha, y los Lots posteriores se vuelven a calcular (ADR-0009). _In the app_: Lot.
_Avoid_: batch
_In the app_: Lot

**Stock**:
La cantidad en existencia de un Product, en su propia Unit: todo lo que entró menos todo lo que se vendió, regaló o retiró. Puede quedar negativa, y la cifra igual se muestra, nunca se oculta, con la abreviatura de la Unit del Product; las cifras de varios Products nunca suman Units distintas. _In the app_: Stock, que se muestra en Products y en la página de un Product.
_Avoid_: inventory, balance
_In the app_: Stock

**Pending cost**:
Lo que cuestan los gramos vendidos, regalados o retirados más allá de todo lo registrado como ingresado: todavía no se conoce, y nunca se muestra como $0. Una Stock entry posterior de ese Product, caiga donde caiga su fecha en el Lot order, lo salda (ADR-0009). _In the app_: Pending cost.
_Avoid_: unknown cost, zero cost
_In the app_: Pending cost

**Draw**:
Gramos que salen de un Product, tomándolos de sus Lots primero el más antiguo: una Sale line (los Gifts incluidos), un Adjustment negativo o una línea de un Stock withdrawal. Tiene una parte con costo y, más allá de todo Lot, gramos pendientes. En la app no tiene palabra propia.
_Avoid_: outflow, consumption, movement, out
_In the app_: no word of its own; on screen it is the line's "Cost of goods sold".

**Lot order**:
El orden único en que se toman los Lots y los Draws de un Product: por fecha, y después por orden de registro.
_In the app_: no word of its own.
_Avoid_: chain, chain position, FIFO order

**Low-stock threshold**:
Una cantidad opcional, en la Unit del Product y con los decimales que esa Unit admite, por debajo de la cual el Stock de ese Product cuenta como bajo. Se muestra con la abreviatura de la Unit del Product. _In the app_: Warn below.
_Avoid_: reorder point, alert level
_In the app_: Warn below

## Resultados

**Cost of goods sold**:
Lo que costaron los gramos vendidos o regalados en un período, tomados de los Lots de los que salieron tal como están hoy, primero el más antiguo; se vuelve a calcular cada vez que cambia una Stock entry anterior, por lejos que quede en el pasado (ADR-0009). Una parte puede ser Pending cost.
_In the app_: Cost of goods sold
_Avoid_: COGS, average cost, cost per gram

**Expense**:
Dinero que sale por algo que no es una Purchase, archivado bajo una Expense category, con un detalle opcional (uno en blanco se guarda vacío) y, opcionalmente, uno de los Payment methods del Business, guardado por id para mostrar siempre su nombre actual. Lo que se compra para el Stock es una Purchase, nunca una Expense, y su medio no cambia ningún total. _In the app_: Expense.
_Avoid_: cost, outflow, bill
_In the app_: Expense

**Expense category**:
El rubro propio de un Business para sus Expenses, con un nombre único dentro de ese Business sin importar mayúsculas, minúsculas ni espacios. Un Business nuevo arranca con cuatro valores por defecto en su Stored language al abrirse (en inglés "Growing supplies", "Packaging", "Shipping and transport" y "Other"), que un cambio de idioma nunca renombra; los Businesses anteriores conservan los valores que recibieron, los de español incluidos. Una Expense category no se puede eliminar mientras tenga Expenses.
_Avoid_: type, tag, label, account, cost center
_In the app_: Category

**Profit**:
Las Sales (con el envío incluido, estén pagas o no) menos el Cost of goods sold, el Stock shortfall, el costo de cada Withdrawal reason y las Expenses, en un período, cada uno contado en su propia fecha; las Purchases nunca entran. Cuando algún costo está pendiente, se calcula sobre la parte con costo y se marca con "and N g without cost", donde N suma los gramos pendientes vendidos, regalados, sacados por Adjustments negativos y retirados en el período; en Analysis la marca muestra la cantidad pendiente de cada Unit en su propia Unit ("and 1,5 kg · 3 u without cost"), sin sumar nunca Units distintas, y no hay marca cuando no queda nada pendiente. Una cantidad pendiente ilegible o menor que 0 hace fallar toda la lectura de Analysis y del Panel de Home (nunca una cifra a medias). Puede ser negativo y entonces se muestra con signo menos. _In the app_: Profit.
_Avoid_: margin, earnings, net
_In the app_: Profit

**Cash**:
Los Payments recibidos menos las Expenses menos las Purchases, en un período: el dinero que realmente se movió.
_In the app_: Cash
_Avoid_: cash flow, balance, profit

**Sold quantity**:
Lo que se vendió en un período, por Unit: una cantidad en cada Unit, nunca sumada con la de otra; en la API es el `quantity_sold_by_unit` de cada período de `/panel` y de `/analysis`, y la fila de un Product conserva su propio `quantity_sold`, `quantity_gifted` y `unit`. En pantalla se muestra solo en Analysis, en las filas y tarjetas de semana y de mes y en "By product"; el subtítulo de ventas de Home y la línea de la cabecera del mes de Analysis no la muestran para ningún Business (GH-1817). La regla completa está en `docs/product/sold-quantity.md`.
_In the app_: sold
_Avoid_: grams sold, total sold

## Telegram

**Catalog**:
El texto que ofrece cada Product sin archivar y visible, con Stock mayor que cero y un Current price hoy: su emoji, nombre, Indica share, Aroma y precios, cada precio terminado en la abreviatura de la Unit del Product ("$14.000/g", "$2.000/u") y el Bulk minimum en esa misma Unit, y, como lo último de su bloque, su Product description cuando hay una, entre las dos partes del Catalog header and footer del Business. Conserva sus marcadores **bold** y su propio estilo de dinero (el símbolo pegado a la cifra, punto para los miles: $11.000), con el símbolo y los decimales del Money format del Business. _In the app_: Catalog.
_Avoid_: menu, price list, flyer
_In the app_: Catalog

**Pinned catalog**:
El mensaje del Catalog fijado en el chat del canal de Telegram del Business por su propio bot, editado en el lugar cada vez que cambia el texto del Catalog, también por un cambio de Catalog language, y nunca enviado de nuevo en ese chat. Cuando nada califica, muestra la línea vacía ("Nothing to offer for now." en inglés) entre las dos partes del Catalog header and footer; con Catalog language `spanish` muestra solo esas dos partes, o la línea en inglés si las dos están en blanco. El idioma de sus líneas fijas se define en docs/product/catalog-language.md.
_Avoid_: post, broadcast
_In the app_: Pinned message

**Test send**:
El Catalog enviado solo al chat de Telegram propio del User, con los Bot settings tipeados en la pantalla. Se guardan solo si el envío tiene éxito. Hace falta un Test send exitoso desde el último cambio de los Bot settings antes de Publish. La API además manda el Catalog de hoy al chat propio guardado con los Bot settings guardados (`POST /pinned-catalog/test/saved`): no escribe nada, no cuenta para ese requisito y todavía ninguna pantalla lo ofrece. _In the app_: Test it.
_Avoid_: preview, draft
_In the app_: Test it

**Upkeep**:
La edición automática del Pinned catalog después de un cambio que puede afectar su texto, o al comenzar un nuevo día en hora de Argentina. Solo edita: nunca envía ni fija. _In the app_: no tiene palabra propia.
_Avoid_: sync, auto-publish, refresh
_In the app_: no word of its own

**Last published text**:
El texto fuente (marcadores incluidos) enviado por última vez al Pinned catalog del bot y del chat del canal actuales. _In the app_: no tiene palabra propia.
_Avoid_: cache, last snapshot
_In the app_: no word of its own

## Lenguaje

**Stock status**:
Cómo está un Product en cuanto a Stock, el primero que corresponda: sin movimientos (no se movió nada: ninguna Stock entry, ninguna Sale ni Gift, ningún Stock withdrawal), agotado (Stock en cero o menos), bajo (mayor que cero y por debajo de su Low-stock threshold), ok. Se distingue por forma y palabra, nunca solo por color. _In the app_: no entries, sold out, low, ok.
_Avoid_: stock level, alert, availability

**Days left**:
El Stock de un Product dividido por el promedio diario de gramos vendidos, regalados o retirados en los últimos 30 días, redondeado hacia abajo a días enteros. No se muestra cuando el Stock está en cero o menos o cuando no salió nada en esos 30 días. _In the app_: At the pace of the last 30 days.
_Avoid_: runway, coverage, forecast

**Opening stock**:
Una Stock entry que registra los gramos que ya había cuando un Business empieza a llevar Stock. Es un origen común, sin límite por Product, y su Lot cuesta $0 salvo que se registre un costo. _In the app_: Initial stock.
_Avoid_: initial balance, baseline, starting inventory

**Harvest**:
Una Stock entry de gramos que el Business cultivó. Su Lot cuesta $0 salvo que se registre un costo; los insumos de cultivo son Expenses y nunca se reparten entre las Harvests. _In the app_: Harvest.
_Avoid_: crop, yield, production

**Adjustment**:
Una Stock entry que registra la diferencia entre un conteo físico y el Stock que muestra la app, en más o en menos. Un Adjustment negativo no tiene costo y saca sus gramos de los Lots más antiguos, igual que los gramos que salen. _In the app_: Adjustment.
_Avoid_: correction, recount, shrinkage, write-off

**Catalog attributes**:
Lo que un Product muestra en el Catalog: si se muestra, su emoji, su Indica share, su Aroma y su Product description. Nunca afectan los precios, el Stock ni las Sales, y se editan solo en la página propia del Product, salvo la Product description, que por ahora se guarda solo por la API (`PUT /catalog/products/{product_id}`) y que ninguna pantalla ofrece todavía. _In the app_: In the catalog.
_Avoid_: catalog settings, metadata, tags

**Indica share**:
El porcentaje de indica de un Product, un número entero de 0 a 100; el resto es sativa. Opcional; si no se conoce, el Catalog deja afuera su línea. _In the app_: % indica.
_Avoid_: genetics, ratio, type

**Aroma**:
Una línea de texto libre que describe el aroma y el sabor de un Product para el Catalog, de hasta 200 caracteres. _In the app_: Aroma/flavor.
_Avoid_: description, notes, flavor profile

**Catalog header and footer**:
El texto propio de un Business que abre y cierra el Catalog, de varias líneas y de hasta 500 caracteres cada uno; uno en blanco se deja afuera. Un Business nuevo arranca con los valores por defecto en su Stored language al abrirse (en inglés "🌿 **CATALOG** 🌿" y "📩 Questions and orders by private message."); desde entonces son datos propios, que se editan solo en Settings, y un cambio de idioma nunca los reescribe. Los Businesses anteriores conservan lo que guardaron.
_Avoid_: title, signature, intro, outro

**On-the-spot payment**:
El Payment registrado junto con una Sale pagada por completo con uno de los Payment methods del Business. Salda solo esa Sale, nunca una deuda más antigua, y se elimina solo junto con su Sale. _In the app_: Paid · <método>.
_Avoid_: cash sale, immediate payment

**Settlement**:
Qué Sales cubre un Payment posterior: primero la deuda más antigua del Customer (las Sales por fecha y después por orden de registro; los Payments por fecha y después por orden de registro), sin importar la fecha del propio Payment. Se calcula en el momento a partir de las Sales y los Payments tal como están ahora, y nunca se guarda. Se muestra solo en Record payment y su vista previa; la cuenta del Customer no lo muestra. _In the app_: On account of the sale of dd/mm (solo en Record payment y su vista previa).
_Avoid_: allocation, application, imputación

**Credit**:
Un Balance menor que cero, que queda solo cuando se elimina una Sale que unos Payments habían saldado; registrar nunca crea uno. Se aplica automáticamente a las próximas Sales del Customer que queden con deuda y no cuenta en ninguna cifra de deuda. En la cuenta del Customer no es una fila propia: "In your favor" en una fila solo marca que el saldo corrido después de esa fila es menor que cero, un punto del libro que no es por sí mismo un Credit. _In the app_: Credit (cabecera de la ficha y Customers); In your favor (saldo corrido de una fila de la cuenta).
_Avoid_: refund, saldo a favor, overpayment

**Sales still owing**:
Toda Sale de un Business que no está pagada por completo una vez que se aplica el Settlement, las pagadas en parte incluidas, cada una contada una sola vez. Su conteo se muestra solo en el bloque "Owed to you" de Home: desde #1020 la lista de Sales ya no muestra la marca "owes you", y Customers no lo muestra desde la parte 1 de GH-831. _In the app_: la línea del conteo del bloque "Owed to you" de Home.
_Avoid_: unpaid orders, pending sales, open invoices, owes you

**Total owed**:
La suma del Balance de cada Customer mayor que $0 en un Business; los Credits nunca la restan. Se muestra en la vista "Owed to you" de Customers cuando alguien debe, y en el bloque "Owed to you" de Home. _In the app_: la cifra de la vista "Owed to you" de Customers y el título del bloque "Owed to you" de Home.
_Avoid_: receivables, outstanding

**Margin**:
Las Sales de gramos con costo de un Product en un período menos lo que costaron esos gramos, en pesos; los Gifts suman su costo y $0 de Sales, así que puede ser negativo. Las Sales de gramos con costo son, por línea, el total de la línea × gramos con costo ÷ gramos de la línea, redondeando la mitad hacia arriba; las cantidades pendientes se dejan afuera y se marcan con "and N g without cost" (en Analysis, cada Unit del Product con su propia abreviatura, nunca sumadas entre Units). _In the app_: Margin.
_Avoid_: profit, earnings, markup, ganancia

**Margin percentage**:
El Margin de un Product sobre sus Sales de gramos con costo en el período. No hay ninguno cuando esas Sales son $0, como en un Product solo regalado o con todos los gramos pendientes. _In the app_: Margin %.
_Avoid_: markup, rentabilidad, return

**Cost and margins**:
El costo por unidad de la última Purchase de un Product con costo mayor que 0 y cantidad mayor que 0, con fecha del día o anterior (en un empate de fecha gana la registrada después), redondeado la mitad hacia arriba a los decimales del Money format del Business, y su margen en porcentaje entero contra cada precio vigente de una regla activada (lista, mayorista y VIP solo para el VIP type con Customer types activado), calculado desde el costo exacto y redondeado la mitad hacia arriba, así que un -2,5 es -2. Es un costo de reposición, no el Lot order ni el Cost of goods sold, y nunca se guarda; un Product sin Purchase con costo no tiene costo ni márgenes, uno sin precio hoy no tiene márgenes y uno archivado no tiene ninguno. En el código: `LatestCostedPurchase` (el puerto de productos que implementa stock), `CostedPurchase`, `PriceRule` y `CostAndMargins`; _In the app_: lo expone `GET /api/products/{id}` como `cost`, y todavía ninguna pantalla lo muestra.
_Avoid_: markup, ganancia, average cost, COGS

**Average margin**:
El Margin total de un mes en todos sus Products sobre las Sales de gramos con costo del mes, marcado cuando algún Product tiene una cantidad pendiente en cualquier Unit. _In the app_: Average margin.
_Avoid_: average profit, mean margin

**First record**:
El registro más antiguo de un Business en la app: una Sale, una Stock entry, un Stock withdrawal, un Payment o una Expense. El historial de Analysis y sus totales desde el inicio empiezan ahí, así que el costo de ningún Stock withdrawal queda afuera de ellos. También marca dónde empieza `last_7_days` del Panel: un día anterior a él no tiene cifra (nulo, nunca $0), y sin First record antes de hoy la serie entera es nula. _In the app_: Since the first record.
_Avoid_: start date, opening date, inception

**Best week**:
De las últimas 8 semanas de lunes a domingo, la que tiene el total de Sales más alto, con el envío incluido; en un empate gana la más reciente, y no se marca ninguna cuando todas son $0. _In the app_: Best week.
_Avoid_: top week, record week

**Best weekday**:
Desde el First record, el día de la semana con el total de Sales más alto; en un empate gana el día que viene antes de lunes a domingo, y no hay ninguno cuando todos son $0. La API lo sigue marcando, pero la pantalla no muestra ninguna marca: se reconoce por la barra más larga y su cifra (docs/product/analysis-layout.md). _In the app_: no tiene palabra propia.
_Avoid_: peak day, top day

**Stock shortfall**:
Lo que costaron los gramos sacados por Adjustments negativos en un período, en la fecha del Adjustment, tomados de sus Lots tal como están hoy, primero el más antiguo; una parte más allá de todo Lot queda pendiente, nunca en $0. Baja el Profit. _In the app_: Stock shortfall.
_Avoid_: shrinkage, write-off, loss, merma

**Stock withdrawal**:
Un registro con fecha de gramos de uno o más Products sacados del Stock por un solo Withdrawal reason de la lista propia del Business, con una nota opcional. No se mueve dinero y el Cash no se toca; sus gramos se costean en su fecha a partir de los Lots, primero el más antiguo, y una parte más allá de todo Lot es Pending cost, nunca $0. El costo se muestra en una línea propia por Withdrawal reason y baja el Profit, nunca entra en el Margin de un Product ni en el Cost of goods sold, y el retiro se puede editar o eliminar en cualquier momento. _In the app_: Withdrawal, registrado con la acción "Take from stock".
_Avoid_: gift (a gift is a sale line at $0 price), shrinkage, write-off

**Publish**:
Enviar y fijar el Catalog en el chat del canal del Business, o editar ahí el Pinned catalog que ya existe. Tiene dos caminos que no se mezclan: la pantalla del Catalog, donde se muestra desactivado mientras falte el canal o un Test send y, disponible, siempre envía aunque el texto no haya cambiado; y el botón "Publish catalog" de Products, a 2 toques como máximo desde cualquier Tab root, que nunca está desactivado: si falta configuración lleva a Settings → Integrations y, mientras rigen las reglas laterales de primer uso y nada califica (`nothing_qualifies`), muestra la línea de nada para ofrecer y no envía nada. _In the app_: Publish; en Products, Publish catalog.
_Avoid_: broadcast, push, sync, Send catalog

**Bot settings**:
El único token de bot de Telegram de un Business, guardado cifrado y que nunca se vuelve a mostrar una vez que se guarda, más el chat de su canal y el chat propio del User. Cambiar cualquiera de ellos exige un nuevo Test send antes de publicar. _In the app_: Integrations, en Settings.
_Avoid_: integration, connection, config

**Out of date**:
El estado del Pinned catalog cuando los Customers no están viendo el Catalog de hoy: la última actualización automática falló (Telegram caído, el bot no puede enviar, mensaje eliminado, texto demasiado largo), o se probó un token o un canal nuevo pero todavía no se envió. Muestra un solo motivo fijo y, cuando ya se envió algo al chat actual, la fecha del último envío. Su único otro estado es el de actualizado. _In the app_: Out of date / Up to date.
_Avoid_: stale, pending, out of sync, error

**Panel**:
La vista de una sola pantalla de Home sobre un Business, en hora de Argentina. Today muestra lo que se vendió hoy, lo que se debe y el Stock por Product; Week y Month suman Cost of goods sold, Stock shortfall, el costo de cada Withdrawal reason (en el orden de su lista, y una línea toda pendiente con sus cantidades sin costo en la Unit de cada una), Expenses, el Gift cost (You gave away, en plata desde la parte 2 de GH-1472), Purchases, Profit y Cash. Es de solo lectura, cada cifra viene del servidor, y una cantidad pendiente ilegible o menor que 0 hace fallar toda su lectura: Home muestra su error genérico, nunca el Offline notice ni una cifra a medias. _In the app_: Home (pestañas Today · Week · Month).
_Avoid_: dashboard, overview, home, summary, Analysis

**Average sale**:
El total de Sales de un período, con el envío incluido, dividido por su cantidad de Sales (no de líneas), redondeando la mitad hacia arriba al peso entero. No se muestra cuando el período no tiene Sales.
_Avoid_: average ticket, mean order, ticket promedio

**Operator**:
La persona que maneja la instalación desde afuera de la app. Ejecuta scripts/invite-business.sh, scripts/reset-password.sh y la Business removal, hace el deploy, mantiene los backups y ejecuta el Restore drill. No es un User de ningún Business; nada de lo que hace sucede desde una Session iniciada, y nunca ve ni elige la contraseña de un User.
_Avoid_: admin, administrator, superuser, owner, PM

**Business export**:
Un archivo JSON con cada dato registrado de un Business tal como está guardado, cada registro con el nombre de aquello a lo que se refiere, sin ninguna cifra calculada, hash de contraseña, secreto ni Invitation. Sus montos van a la Money scale del Business, con `money {scale, decimals}` al lado para leerlos. Los bytes de una columna binaria van en base64 estándar bajo la clave `<columna>_base64`, tal como están guardados. Se escribe solo como primer paso de la Business removal.
_Avoid_: backup, dump, archive

**Business removal**:
El comando del Operator que hace el Business export de un Business y después borra cada fila de él, los Users y las Invitations incluidos, junto con el historial de intentos de login de sus Users, en una sola transacción. No se borra nada a menos que el Business export se haya escrito, releído y sus conteos coincidan con lo que se borra.
_Avoid_: offboarding, account deletion, purge, wipe


**Login brake**:
Lo que frena el adivinado de contraseñas al iniciar sesión y en un Password change. Un email se bloquea tras 5 fallos seguidos, y una dirección de origen tras 20 logins fallidos en un plazo de 15 minutos, cada uno por 15 minutos. Cada intento rechazado cuenta para ambos, una contraseña actual incorrecta en un Password change incluida. Un login, un Password change o un reseteo exitosos reinician solo el conteo del email, y ambos bloqueos responden igual. _In the app_: el mensaje del freno bajo Sign in y en Change password.
_Avoid_: rate limit, throttle, ban, captcha

**Restore drill**:
La prueba que el Operator ejecuta a mano, `python -m scripts.drill <copy.age> --identity <file>`, para saber si una Sealed copy se puede recuperar: la abre en un directorio temporal propio, que borra antes de imprimir, y pasa solo si la base de datos está sana, se pudo leer entera, cada tabla tiene la cantidad de filas registrada en la copia y cada Product photo coincide con su checksum; nunca toca la app en marcha ni compara con la base viva. Interrumpida con Ctrl+C, al cerrar la terminal o con un `kill` común, también borra lo descifrado y termina sin veredicto, con `drill interrupted: this run gives no verdict on the copy.` y 128 más el número de la señal; si no puede confirmar el borrado, no pasa y lo avisa, y un final forzado (como un SIGKILL, un corte de luz o `Ctrl+\`) puede dejar `apostrophe-drill-*` sin aviso en el directorio temporal del sistema o en `TMPDIR`. Se corre sobre las Sealed copies que hace `python -m scripts.daily_copy`; las copias del formato anterior no las puede abrir (docs/product/restore-drill.md).
_Avoid_: backup test, recovery check, DR test

**Spreadsheet import**:
La carga única del historial de un Business desde la planilla `Control_de_ventas_y_gastos` en ese Business. La corre el Operator de la instalación el día del traspaso, y solo en un Business sin registros todavía. Nunca aparece en la app; en pantalla, los datos cargados desde la planilla son iguales a los cargados a mano.
_Avoid_: migration, sync, upload, restore

**Unfinished row**:
Una fila de Ventas, Entradas o Gastos de la planilla que el Spreadsheet import deja afuera porque la propia planilla la marca como no lista: las de Ventas por tener texto en lugar de un número en su fórmula Total, las de Entradas y Gastos por tener un Revisar que no está en blanco. Se lista en el reporte del Spreadsheet import con el texto de la propia planilla, no crea ningún Customer, ningún VIP ni ninguna grafía conservada, y nunca frena el Spreadsheet import.
_Avoid_: incomplete row, invalid row, skipped row
_In the app_: (operator terminal only; never shown on screen)

**Session**:
Un dispositivo con sesión iniciada de un User, que dura 30 días como una cookie y un token. Un Password change de ese User cierra todas sus Sessions, salvo el dispositivo que lo hizo con Change, que recibe una nueva. _In the app_: Session (Sign out).
_Avoid_: login, device, token, connection

**Password change**:
Un User que define una contraseña nueva con la actual, desde Settings → Your account. La única regla es como mínimo 10 caracteres, y se acepta la misma contraseña. Cierra todas las demás Sessions de ese User y retira sus Reset links sin usar, mientras que el dispositivo que hizo el cambio sigue con la sesión iniciada. _In the app_: Change password.
_Avoid_: password update, rotation, edit password

**Reset link**:
Un link que el Operator imprime con scripts/reset-password.sh y que permite a un User elegir por sí mismo una contraseña nueva, una sola vez, en un plazo de 24 horas, sin la actual. Un User tiene como máximo un link activo: un link más nuevo o cualquier Password change lo retira. Un link retirado, usado, vencido o desconocido responde el mismo 404. _In the app_: link ("This link no longer works").
_Avoid_: recovery code, reset token, magic link, forgot-password email

**Navigation**:
La estructura fija de la app para un Business: la barra del celular (Home · Sales · + · Customers · Products, con el + redondo como tercer lugar de su propio `<nav>`), la barra lateral de la computadora con su "+ New sale" y su link "Settings" de engranaje, el avatar "Settings" del encabezado del celular, Settings, y la única regla que le da a cada pantalla su marco y su camino de vuelta. Decide desde dónde se llega a cada capacidad, nunca qué hace; desde GH-651 no hay pantalla More, desde la parte 3 de GH-727 no hay "+ New sale" flotante en el celular, y desde la parte 7 de GH-495 la barra lateral no tiene fila del Business. En la app: no tiene palabra propia.
_Avoid_: menu, sitemap, routing, shell, More, floating button

**Tab root**:
Una pantalla principal de una pestaña: Home, Sales, Customers, Products y Analysis, y en una computadora también Expenses, que se abre desde la barra lateral. En el celular, a Analysis se llega con el segmento Home | Analysis de Home, cuyas opciones reemplazan la entrada del historial, y Analysis marca Home como activa; Expenses es un detalle con "‹ Analysis". Muestra la barra con su + en el celular, igual que las tarjetas y los detalles desde la parte 3 de GH-727, o la barra lateral con su "+ New sale" en una computadora; solo un formulario, una Sheet o una pantalla de entrada no muestra ni la barra ni el +, y no hay ningún botón flotante (docs/product/navigation.md).
_Avoid_: home, main screen, section, More

**Settings**:
El único lugar que reúne cada configuración de todo el Business. Sus filas, sus atajos y su búsqueda salen solo del registro `settingsRows.ts`. En el celular abre con el campo Search settings (la Settings search), una tarjeta de solo lectura del Business (inicial, nombre y cantidad de Users) y tres atajos (Prices, Payment methods, Integrations), y sigue con cinco grupos con encabezado: Business, Catalog, Payments and stock, Channels, y Team and app; en la computadora conserva su lista de siempre, sin búsqueda, y la configuración de un solo Product vive en el Product, nunca acá. _In the app_: Settings.
_Avoid_: Ajustes (in the spreadsheet that held prices), preferences, admin, Negocio (that is one group), menu

**Onboarding**:
La configuración paso a paso por la que se guía a un Business recién creado una vez que se acepta su Invitation de Business nuevo. Tiene dos pasos obligatorios (un Product con precio para hoy, su Opening stock) y otros opcionales (Catalog header and footer, bot de Telegram, un socio, Expense categories); nunca pregunta cómo se llama lo que vende el Business ni pide una Unit, y no pone ningún aviso en Home. Retoma donde quedó solo cuando se vuelve por su propia entrada (el aterrizaje tras la Invitation o la dirección `/onboarding`), termina para siempre al llegar a su pantalla "Done" o cuando un Spreadsheet import carga el Business, y nunca se ofrece en el Business de un User que se sumó ni en uno que existía antes de que saliera.
_Avoid_: tour, wizard, welcome screen, setup guide, setup notice

**Theme choice**:
La elección de Automatic, Light o Dark de un dispositivo. Se hace solo en Settings → Appearance, se aplica de inmediato y se conserva solo en ese dispositivo. No está atada a un User ni a un Business, sobrevive al cierre de sesión y no guarda nada más. Sin ninguna guardada, la app sigue al teléfono en vivo; una elección guardada es solo de ese dispositivo y gana sobre el teléfono. _In the app_: Theme (Automatic · Light · Dark).
_Avoid_: preference, dark mode setting, skin, user setting, system theme

**Own chat lookup**:
Buscar el número del chat propio del vendedor entre los chats privados que le escribieron al bot del Business, con el token que usaría Test it. Completa el campo del chat propio solo cuando escribió exactamente una persona en privado, muestra solo el número y no guarda nada; los Bot settings se siguen guardando solo con un Test send exitoso. _In the app_: Find my chat.
_Avoid_: auto-detect, discovery, getUpdates, chat search, sync

**VIP price**:
El precio por gramo opcional que se tipea en una Price entry para el VIP type: un monto mayor que 0, con hasta los decimales del Money format del Business, y menor que el List price de esa Price entry, independiente del Bulk price. Se guarda como el Customer-type price del VIP type, atado a esa Price entry; la columna `price_entry.vip_price` queda congelada y nunca se vuelve a leer ni escribir. Nunca se muestra en el Catalog. _In the app_: VIP price.
_Avoid_: friend price, discount, Amigo price

**Pricing settings**:
Cuáles de Bulk price y Customer types usa un Business: dos interruptores independientes. Customer types es el que antes se leía "VIP customers" y gobierna los Customer types y el VIP price. Una regla desactivada queda oculta y deja de aplicarse a las Sales nuevas, mientras que todo lo guardado para ella se conserva. _In the app_: Prices, en Settings.
_Avoid_: price config, pricing mode, plan, tariff settings

**Money format**:
El símbolo de la moneda (de 1 a 4 code points de caracteres visibles, sin dos asteriscos seguidos, siempre antes del monto) y los decimales (de 0 a 2) con que un Business muestra y acepta su dinero, "$" y 0 por defecto. Cualquier User cambia el símbolo en Settings → Currency and decimals; subir los decimales por encima de 0 llama al rescale cuando la escala todavía es 0, bajarlos se rechaza mientras algún monto registrado tenga más, y un cambio nunca cambia el valor de un monto. Se guarda en una fila de money_format por Business, junto con la Money scale (ADR-0058).
_Avoid_: currency settings, locale, number format

**Money scale**:
Si un Business guarda su dinero en unidades enteras de moneda (0) o en centésimos (2): los Businesses que ya existían quedan en 0 y los nuevos empiezan en 2. Es un dato de guardado, no de pantalla, que se aplica solo dentro del SQL del adaptador mediante el único helper de dinero; ningún caso de uso la lee y ningún pedido la lleva. Decidido en docs/adr/0058-money-crosses-the-wire-in-currency-units-as-decimal-and-is-stored-per-business-at-scale-0-or-2-behind-one-adapter-helper.md.
_Avoid_: precision, cents mode, decimals

**Promotion**:
Una Stock withdrawal para dar a conocer el Business, p. ej. gramos compartidos en una fiesta para que los prueben varias personas. Su costo es lo que costaron los gramos sacados de sus Lots tal como están hoy, y se muestra como una línea propia que baja el Profit. _In the app_: Promotion.
_Avoid_: gift (a gift is a sale line, to someone, inside a sale), sample, freebie, promo

**Own use**:
Una Stock withdrawal que el vendedor consume él mismo. Su costo es lo que costaron los gramos sacados de sus Lots tal como están hoy, y se muestra como una línea propia que baja el Profit. _In the app_: Own use.
_Avoid_: personal, shrinkage

**More info**:
El porqué o el cómo más largo detrás de una línea acortada, a un toque en una "i" al final de esa línea, que se expande en el lugar y se colapsa con un segundo toque; siempre se abre cerrada y nunca se recuerda. Nunca es una consecuencia, la solución de un rechazo ni un estado. _In the app_: More info (su nombre accesible, con aria-expanded).
_Avoid_: tooltip, popover, help modal, info sheet, details

**Icon and text rule**:
La única regla escrita sobre cómo cada pantalla rotula sus opciones, acciones y avisos. Decide cómo se rotula cada cosa, nunca qué hace. Su texto completo vive en `docs/product/icon-and-text-rule.md`. En la app: no tiene palabra propia.
_Avoid_: style guide, UI guidelines, icon policy

**Attention icon**:
El único ícono, el mismo en todas partes, puesto junto a la oración de un aviso o estado que le pide al vendedor que actúe o dice que algo falló. Su regla completa vive en `docs/product/icon-and-text-rule.md`. En la app: no tiene palabra propia.
_Avoid_: warning icon, alert icon, badge, error icon

**Gate**:
Los controles que todo cambio debe pasar antes de integrarse: pytest, vitest y e2e, corridos como jobs del CI de GitHub; `agentic merge` rechaza un head salvo que cada job listado en `ci:` esté en verde, e2e incluido. En un pull request cada suite corre solo cuando el cambio la afecta, y una suite omitida por no afectada cuenta como pasada; un push a una rama `agentic-ci/**` selecciona sus suites igual que un pull request, contra el merge-base con master; un Dispatch de `ci.yml` en un sha corre el workflow de master sobre ese head y selecciona sus suites como un pull request, contra su merge-base con master; todo push a master las corre todas. Un Gate en rojo debe significar una regresión del producto, nunca que el calendario pasó un vencimiento o un límite de día; un flake es un defecto del Gate con su propio issue, nunca ruido. En la app: no tiene palabra propia.
_Avoid_: pipeline, build, test run

**Dispatch**:
La corrida manual de `ci.yml` en un sha, que usa el workflow y los scripts de master para juzgar el head de una tarea que toca `.github/`, cuyo propio workflow no es de fiar. Selecciona las suites del head como un pull request, contra su merge-base con master, y solo vale en `refs/heads/master`. Es una vía de entrada al Gate, no un control aparte. Su regla completa vive en docs/adr/0072-una-corrida-manual-de-ci-yml-en-un-sha-juzga-el-head-con-el-workflow-de-master.md. En la app: no tiene palabra propia.
_Avoid_: re-run, manual run, workflow run

**Tappable notice**:
Un aviso que el vendedor toca para abrir aquello a lo que apunta. Su oración lleva el significado y es su nombre accesible. Su regla completa vive en `docs/product/icon-and-text-rule.md`.
_Avoid_: banner, card button, row, callout, alert

**Design capture**:
La captura lado a lado del archivo de diseño de una pantalla y la app construida, adjunta a un PR como evidencia de revisión y juzgada a ojo contra el Drawing as guide; nunca es un paso del Gate, y en el teléfono se toma en su viewport real, sin agrandarlo nunca (scroll y unión). Una pantalla que la herramienta no puede capturar queda not-captured y se informa como "not compared", nunca como AE 0 ni como un pase; eso no bloquea por sí solo, pero nunca reemplaza la mirada a la app en marcha que pide la Visual bar. Su regla completa vive en `docs/product/design-capture.md`.
_Avoid_: screenshot test, visual regression test, snapshot, gate step

**Screen image**:
La imagen de una pantalla del teléfono, tomada de la app construida sobre el negocio de muestra el 16/09/2026, que acompaña a la definición escrita en `docs/product/`. Su nombre es el de su fila en el registro de pantallas. Es la misma en cada corrida. Ayuda a leer y nunca es una especificación, un paso del Gate ni evidencia de revisión; si el texto y la imagen difieren, gana el texto. Su regla completa vive en `docs/product/screen-images.md`. En la app: no tiene palabra propia.
_Avoid_: screenshot test, snapshot, mockup, Design capture

**Product language**:
El idioma en que el producto escribe lo que una persona lee. El inglés es el texto fuente y, hasta que salga un segundo idioma (#317), el único Selectable language. Abarca pantallas, nombres accesibles, mensajes de la API, la salida de los scripts del Operator y las líneas fijas del Catalog, nunca los datos propios del vendedor; su única excepción con nombre es el nombre accesible "Vender" del + de la barra del celular (`common:newSaleFabName`, decisión 3 del humano en GH-727). El `detail` de un rechazo de la API es un diagnóstico en inglés, nunca se muestra, y los formatos numéricos y de fecha siguen siendo argentinos.
_Avoid_: locale, i18n, translation, Rioplatense

**Language**:
Un idioma para el que el Copy module tiene textos, identificado por su etiqueta. En la app: no tiene palabra propia.
_Avoid_: locale, translation

**Selectable language**:
Un idioma al que se puede configurar un Business: todo idioma con textos completos (cada mensaje en inglés tiene una traducción no vacía) salvo el Test locale. Solo inglés hasta #317. En la app: no tiene palabra propia.
_Avoid_: supported language, available locale

**Shown language**:
El idioma en que se muestran las pantallas de la app a un Business: su Stored language, salvo que la Forced language lo reemplace. No decide el texto del Catalog, que sigue al Catalog language. Hasta #317 todo Business está en inglés; en la app no tiene palabra propia.
_Avoid_: display locale, UI language

**Test locale**:
`en-XA`, generado a partir del inglés y usado solo para juzgar la disposición de los elementos en pantalla, nunca los límites de caracteres. Nunca es seleccionable ni lo elige un pedido. En la app: no tiene palabra propia.
_Avoid_: pseudo-language, fake language

**Forced language**:
El Test locale, activado para toda la instalación por el Operator mediante `APOSTROPHE_FORCED_LANGUAGE`. Reemplaza al Shown language, al Pre-sign-in language y al texto del Catalog solo cuando el Catalog language es `english`; nunca al de `spanish`, a la salida del Operator ni a un Stored language. En la app: no tiene palabra propia.
_Avoid_: override mode, debug language

**Pre-sign-in language**:
El idioma de la página antes de iniciar sesión, calculado a partir del `Accept-Language` del teléfono y de los Selectable languages solamente, inglés cuando nada coincide. Ningún Business, User, Invitation ni link puede influir en él, así que la página no revela nada sobre ninguno de ellos. En la app: no tiene palabra propia.
_Avoid_: browser language, default language

**Copy module**:
El único lugar con claves que guarda cada texto que muestra la interfaz, nombres accesibles incluidos. Ninguna pantalla guarda un texto propio, así que un cambio de redacción o un idioma agregado es un cambio solo ahí.
_Avoid_: messages file, strings, translations, dictionary

**Mobile check**:
El control del Gate que recorre las filas de teléfono del registro de pantallas y falla ante cualquier infracción del estándar móvil que las listas de infractores no nombren. El estándar móvil vive en CODING_STANDARDS.md §10 "Phone", y DESIGN_STANDARDS.md remite a él. El control, sus listas y las condiciones para que crezcan están en docs/product/mobile-check.md y docs/product/gate.md.
_Avoid_: mobile test, phone audit, lint, allowlist

**Drawing as guide**:
Una diferencia con el dibujo es un hallazgo solo cuando el dueño, en el teléfono, leería o haría algo distinto; la definición escrita del producto y los ADRs ganan sobre el dibujo. Juzga solo la diferencia con un dibujo: una falla visual de la app en marcha es siempre un hallazgo, con dibujo o sin él (Visual bar). En la app: no tiene palabra propia; la regla vive en DESIGN_STANDARDS.md.
_Avoid_: exact spec, pixel-perfect, design fidelity, mockup diff

**Phone first**:
Cuando hay que elegir, sale primero el flujo que funciona en el teléfono, y la computadora, que conserva todas las capacidades, nunca le gana al teléfono. No sirve para descartar ni postergar una falla visual en ninguno de los dos: la de una pantalla que la tarea toca se arregla en esa tarea, y la encontrada en otro lado abre su propio issue. En la app: no tiene palabra propia; la regla vive en DESIGN_STANDARDS.md.
_Avoid_: mobile-only, responsive, mobile first, polish pass

**Stored language**:
El único idioma registrado en un Business. Un Business nuevo lo toma del teléfono que acepta cuando se acepta su Invitation, un Business existente tiene inglés, y después solo lo cambia la elección de un User en Settings → Business. Es lo que muestra y edita el control de idioma, y es el Shown language salvo que la Forced language del Operator lo reemplace. En la app: no tiene palabra propia.
_Avoid_: locale, display language, preferred language, business locale

**Sheet**:
Con un ancho menor que 900 px, cómo se dibuja un formulario: a pantalla completa, un diálogo modal con "Close" arriba y su acción principal fija abajo, dibujado por un solo componente compartido sobre la pantalla desde la que se abrió (o sobre su pantalla padre en una dirección directa). Sus únicas salidas son "Close" y el gesto de volver del teléfono, que son la misma acción; no tiene afuera, así que nada a su alrededor (ni siquiera la franja de área segura junto a la barra de estado) la cierra. En una computadora el mismo formulario conserva su propio marco. En la app: no tiene palabra propia.
_Avoid_: modal, overlay, drawer, bottom sheet, popup, capa

**Assume nothing**:
El cuarto criterio del dueño: la app nunca fija en el código la forma de trabajar de un Business (tipo de producto, Units, moneda, Payment methods, Pricing rules, canales, etcétera), y cada Business la hace funcionar a su manera mediante configuraciones con valores por defecto neutros. No hay configuraciones prearmadas por tipo de Business. Su prueba es "would this still be right for a business that sells something else, in other units, other ways?" Si no, es un hallazgo, incluso un valor por defecto que le sirve a un solo Business; se aplica al trabajo nuevo, mientras que los supuestos existentes se barren en #330 y se vuelven personalizables en #318. En la app: no tiene palabra propia; la regla vive en DESIGN_STANDARDS.md.
_Avoid_: business-neutral, white label, vertical, preset, template, multi-tenant

**Sale bill**:
Los datos de una Sale registrada que un vendedor puede compartir con el Customer de esa Sale: nombre del Business, Sale number, fecha, líneas, Shipping charged, total, estado de Payment (con lo que todavía se debe y, solo en una Sale pagada en parte, lo que el Settlement ya cubrió de ella, `paid`) y el Balance actual del Customer. Se calculan en el momento a partir del Settlement cuando se lee el detalle de la Sale y nunca se guardan; `paid` todavía no lo muestra el texto ni ninguna pantalla (lo usa el recibo de GH-1056). Se comparte como texto plano en el detalle de la Sale: Share es el botón redondo de la fila del título, que aparece solo donde el dispositivo puede compartir, y Copy es la acción del bloque del Sale bill, que nunca ofrece Share; _In the app_: Sale bill (el nombre accesible de su bloque seleccionable), y las acciones dicen Share y Copy.
_Avoid_: invoice, receipt, statement, ticket

**Documentation language**:
El idioma en que se escribe la documentación funcional y técnica del producto, `docs/product/` y las definiciones de `CONTEXT.md` incluidas: español rioplatense, con identificadores, nombres de clases, nombres UML, términos del glosario y palabras de pantalla en inglés. No es el Product language, que sigue en inglés, y no cambia nada de lo que muestra la app. En la app: no tiene palabra propia.
_Avoid_: Product language, locale, idioma de la app, traducción

**Unit**:
Cómo mide un Business un Product: una de siete claves fijas (unit, gram, kilogram, liter, milliliter, meter, centimeter), cada una con sus decimales de 0 a 2, que solo validan lo que se ingresa y deciden cómo se muestra (ADR-0056), y con su abreviatura (u, g, kg, l, ml, m, cm); dos Units distintas nunca se suman, y una que falta o es desconocida nunca se supone `gram`. Todo Product tiene una, obligatoria: se elige en New product, donde arranca marcada "Unit", y se cambia en Edit product mientras el Product no tenga Product history ni esté archivado; el Onboarding, el Spreadsheet import y un `POST /api/products` sin `unit` crean en `gram`. En el código es `Unit`, `Product.unit` y `QuantityByUnit`; la elección y el formulario de precio se definen en `docs/product/product-unit.md`, y los chequeos y cómo se escribe cada cantidad en `docs/product/quantity.md`. _In the app_: Sold by.
_Avoid_: measure, UoM, unit of measure, unidad de medida

## Planned in GH-1063 (not yet in the code)

Estos términos no forman parte del glosario actual. El código, los tests y las pantallas conservan los términos actuales hasta que se entregue la parte que registra un Deposit; la definición de On-the-spot payment de arriba no cambia hasta entonces. Cada línea da el término y el ADR que lo decide.

**Deposit**:
Un On-the-spot payment parcial: un monto mayor que $0 y menor que el total de la Sale, con uno de los Payment methods del Business, que salda solo su propia Sale. Existe solo como el de un Order. El Settlement arranca esa Sale en su total menos el Deposit; la cuenta del Customer la muestra con su total completo seguida de una fila de Deposit. Decidido en docs/adr/20261125-an-on-the-spot-payment-may-be-partial-only-as-an-orders-deposit-and-settlement-starts-its-sale-at-total-minus-it.md.
_Avoid_: down payment, advance, anticipo

**Order**:
Un pedido de un Customer que se registra como una Sale y puede llevar un Deposit. Decidido en docs/adr/20261125-an-on-the-spot-payment-may-be-partial-only-as-an-orders-deposit-and-settlement-starts-its-sale-at-total-minus-it.md.
_Avoid_: reservation, preorder

## Planned in GH-318 (not yet in the code)

Estos términos no forman parte del glosario actual. El código, los tests y las pantallas conservan los términos actuales hasta que se entregue la parte nombrada en cada línea; solo esa parte pasa su término al glosario propiamente dicho y corrige la definición que reemplaza. Cada línea da el término, el ADR que lo decide y la parte a cargo, nombrada por capacidad.

**Quantity, in hundredths of a unit**:
Una cantidad guardada de cualquier Unit, siempre un número entero de centésimos. Decidido en docs/adr/0056-a-stored-quantity-is-a-whole-number-of-hundredths-whatever-the-unit-and-decimals-only-validate-and-display.md; a cargo de la parte units.
_Avoid_: amount, grams

**Business time zone**:
La zona que decide cuándo empieza y termina el día de un Business; a todo Business existente se le da la de Argentina. Decidido en docs/adr/0057-the-business-time-zone-replaces-argentina-days-today-is-worked-out-per-business-and-upkeep-is-due-when-its-last-check-was-not-on-the-business-s-own-today.md; a cargo de la parte time-zone.
_Avoid_: locale, region

**Customer-type price**:
El precio por gramo que paga un Customer type por un Product, guardado como una fila con fecha de vigencia que nunca se edita, opcionalmente atada a la Price entry con la que se guardó. Rige la fila más reciente en esa fecha o antes, y una atada a una Price entry rige solo mientras esa Price entry es el Current price. Es un entero mayor que $0 y menor que el List price de su fecha; en esta parte solo se fija el del VIP type, con el campo "VIP price" de una Price entry. _In the app_: VIP price (para el VIP type); en una línea, el nombre del tipo.
_Avoid_: tier price, group price, discount, VIP price column

**Applied promotion**:
Una Promotion tal como estaba una Sale cuando se guardó, registrada como filas tipadas que nunca se vuelven a calcular. Decidido en docs/adr/0060-the-applied-promotion-snapshot-is-typed-sale-promotion-rows-recorded-as-the-sale-stood-when-saved-and-never-recomputed.md; a cargo de la parte promotions-at-sale-time, que también define en qué se diferencia de una Promotion.
_Avoid_: discount line, coupon

## Language

**Yerba mark**:
La marca del producto Apostrophe: un cuadrado redondeado #1E6B47 con el apóstrofo en blanco, igual en claro y oscuro, cuya única fuente es `web/public/icons/mark.svg`; de ella derivan el ícono de la app, el favicon y el lockup con el Wordmark, y desde GH-723 ningún encabezado del teléfono la muestra. Es del producto, nunca de un Business, y nunca aparece en el Catalog, el Sale bill ni en Telegram. En la app: no tiene palabra propia; su nombre accesible es "apostrophe".
_Avoid_: logo, icon, badge, Business logo

**Wordmark**:
El nombre "apostrophe" en minúscula, en Geist 600, con el ’ en `--acento`. Acompaña a la Yerba mark en Sign in, en la aceptación de Invitation y arriba de la barra lateral de la computadora; desde GH-1070 ningún paso del Onboarding lo muestra. Es fijo para toda la instalación: ninguna configuración ni idioma lo renombra. En la app: apostrophe.
_Avoid_: logo, title, brand name, Business name

**Tabular figures**:
Cifras de ancho fijo que se alinean dígito por dígito, aplicadas a dinero, cantidades, porcentajes mostrados como cifra y Days left mediante las clases de cifra y la del componente de dinero. Nunca se aplican a fechas, horas, Phone numbers, conteos dentro de una oración ni texto libre. Un número va en Tabular figures si el ojo lo recorre en una columna, una fila de cifras o un total. En la app: no tiene palabra propia.
_Avoid_: monospace, number font, alignment

**Product history**:
Cualquier Sale line de un Product (los Gifts y los Special prices incluidos), cualquier Stock entry de él (de cualquier origen, un Adjustment de cualquiera de los dos signos incluido) o cualquier línea de Stock withdrawal de él; se calcula en el momento y nunca se guarda. Un Product con historial solo se puede archivar; uno sin historial se puede eliminar para siempre, y sus Price entries, su Low-stock threshold y sus Catalog attributes se van con él.
_Avoid_: variety history, usage, activity, movements, references

**Archived product**:
Un Product que quien vende sacó de toda lista y selector (Products, What you have left, New sale, los formularios de Stock entry y de Price entry, el Catalog y el Pinned catalog), mientras que todo registro pasado conserva su nombre y sus cifras tal cual. Conserva reservado su nombre y su marca de Hidden product, se ve y se restaura solo desde Archived, tiene una página de solo lectura y al restaurarlo vuelve exactamente como estaba. En la app: Archived.
_Avoid_: archived variety, deleted, hidden, inactive, disabled

**Hidden product**:
Un Product que quien vende eligió dejar fuera del Catalog, sin importar su precio o su Stock; sigue figurando en Products y en todos los selectores. Un Product que queda afuera por falta de precio o de Stock no está oculto, y un Archived product es otra cosa que conserva su marca de Hidden product. En la app: Hidden.
_Avoid_: hidden variety, inactive, disabled, archived

**Withdrawal reason**:
Uno de los motivos de la lista propia de un Business bajo el que se registra cada Stock withdrawal, con un nombre único en el Business (sin importar mayúsculas, minúsculas ni espacios, de hasta 60 caracteres) y una posición. Un Business nuevo arranca con "Marketing" y "Own use" en su Stored language, que un cambio de idioma nunca renombra. La lista se edita solo en Settings → Withdrawal reasons, nunca queda vacía, y un motivo con retiros no se puede eliminar; nunca registra Stock perdido, que es un Adjustment negativo. _In the app_: Withdrawal reasons (la lista), Reason (en el formulario), y cada motivo por su nombre.
_Avoid_: category, type, tag, cause, Promotion (old name of one default reason)

**VIP type**:
El Customer type "VIP" que la actualización creó en cada Business existente, con los Customers que tenían la marca VIP. Hasta la parte customer-type prices es el único tipo cuya pertenencia da el VIP price; lo identifica la actualización, nunca su nombre, así que renombrarlo no cambia nada y un tipo del vendedor llamado "VIP" no da ningún precio. En la app: no tiene palabra propia; se ve como un tipo más.
_Avoid_: VIP mark, VIP flag, default type

**Phone country**:
El país con el que se lee un Phone number tipeado sin + ni código de país, elegido por número en el formulario del Customer entre una lista fija (Argentina, Uruguay, Chile, Paraguay, Brazil, Mexico, Spain, United States) o Other. No se guarda, porque la forma internacional del número lo lleva; cuando el número empieza con +, lo decide su código y el campo queda bloqueado. Ya no es una configuración del Business ni está en Settings (ADR-20261111-phone-country-per-number, que reemplaza a ADR-0082). En la app: Phone country.
_Avoid_: default country, business country, locale, region, country setting

**Sale number**:
El número correlativo de una Sale dentro de su Business, que se asigna una sola vez al guardarla, en orden de guardado, empezando en 1. Nunca cambia ni se reutiliza, aunque se borre la Sale que lo tenía, y no revela nada de ningún otro Business. Las Sales que ya existían se numeraron una sola vez por fecha y después por orden de registro. _In the app_: Sale #N.
_Avoid_: order number, invoice number, id, ticket, receipt number

**Selector**:
El único control para elegir una opción de un Growable set: un campo con etiqueta que en el teléfono abre su lista en una Sheet, como su propia entrada del historial, y en la computadora abre un desplegable con teclado. Tiene búsqueda con más de 8 opciones, nunca reordena las opciones, muestra con la marca "no longer available" una elección que ya no se ofrece, y nunca parece vacío mientras carga. Puede estar bloqueado, con su valor a la vista y un motivo visible en palabras, cuando otra cosa del formulario decide el valor (como el + de un Phone number); bloqueado, su lista nunca se abre. _In the app_: no tiene palabra propia; se ve como la etiqueta de su campo.
_Avoid_: dropdown, picker, select, chooser, combobox, chips

**Growable set**:
Un conjunto que puede tener una opción con la que la app no vino, hoy o por una decisión ya tomada, como los Products, las Expense categories, los Withdrawal reasons, los Customer types y los Payment methods. Siempre se elige con el Selector, nunca con chips. En la app: no tiene palabra propia.
_Avoid_: dynamic list, open set, custom list, user list

**Fixed set**:
Un conjunto de opciones con el que la app viene y que ninguna decisión tomada deja crecer, como Today · Week · Month. Se declara en `web/src/components/fixedSets.ts` con un motivo no vacío, y es lo único de donde chips, pills, Pestanas y controles de radio toman sus opciones. Ningún conjunto leído de los datos o la configuración de un Business es nunca un Fixed set (docs/adr/0074-fixed-chip-sets-are-a-branded-type-declared-in-one-registry-the-native-select-is-banned-and-the-selector-is-the-only-control-for-a-growable-set.md). En la app: no tiene palabra propia.
_Avoid_: enum, static list, constant set, hard-coded options

**Detected country**:
El Phone country que el formulario de un Customer propone por defecto, calculado solo en el dispositivo: la primera región de idioma del teléfono que está en la lista; si no hay, el país de su zona horaria, cuando está en la lista; si no, Other. Nunca se guarda ni se envía como tal, no hace ninguna llamada de red, y el formulario nunca recuerda una elección. En la app: no tiene palabra propia; se ve como el valor del campo Phone country.
_Avoid_: guessed country, auto-detect, geolocation, locale, default country

**Retired address**:
Una dirección del front que la app dejó de admitir, como los paths viejos en español (`/ventas`, `/clientes/7`) o `/more` y `/mas`. Se borra: nunca redirige y responde exactamente como cualquier dirección desconocida, así que no queda ninguna lista de direcciones viejas que mantener y la única redirección de un path del front es la de un path actual con una sola barra final. Regla del dueño del 2026-11-16; en la app no tiene palabra propia.
_Avoid_: legacy path, old path, alias, redirect, moved page, dirección vieja

**Writing standards**:
Las reglas de redacción del texto que la app muestra en pantalla: límites de largo por tipo de texto, voz en inglés, palabras a evitar, regla neutral para cualquier Business y patrones con ejemplos reales. Apunta a la Icon and text rule, al Product language y al glosario sin copiarlos. Su regla completa vive en `WRITING_STANDARDS.md`. En la app: no tiene palabra propia.
_Avoid_: style guide, copy guide, UI guidelines

**New sale suggestions**:
Los ids que la lectura de ventas le ofrece a New sale para acortar elecciones: hasta 8 Customers a los que se les vendió más recientemente, hasta 8 Products más vendidos en los 30 días que terminan en la fecha de la venta (sin Gifts ni Archived products) y el Payment method de la última Sale pagada por completo en el momento (su On-the-spot payment igual a sus líneas más el Shipping charged, así que un pago parcial en el momento nunca cuenta), o ninguno si ese medio está archivado. Solo acortan elecciones: nunca fijan un precio, un monto ni una cantidad, y salen solo del propio Business.
_Avoid_: recommendations, favorites, shortcuts, defaults, quick picks

**So far**:
Las ventas de un día registradas en su propia fecha hasta la hora local del día de ahora, al segundo, envío incluido, pagadas o no. Se compara con la misma medida del mismo día de la semana anterior; una Sale registrada en un día distinto de su fecha no entra nunca, y sin nada en la base no hay porcentaje. En la app: todavía no tiene palabra propia (la muestran partes posteriores de GH-497).
_Avoid_: to date, running total, pace, progress, hasta ahora

**Sale in progress**:
La Sale que se está armando en New sale antes de guardarla: cliente, líneas (a lo sumo una por Product, cada una con el texto de su cantidad tal como se tipeó o se movió con − / +, en la Unit de su Product y nunca recortado ni reformateado, y opcionalmente un Gift o un Special price, nunca los dos), fecha (un día real no posterior al día del Business), Shipping charged, Note y cómo se paga, con el Payment method propuesto por las New sale suggestions. En el teléfono, agregar un Product que ya está no hace nada y solo el + de su fila lo sube; en el New sale register, Add o Enter sube su línea el mismo paso que su +. Vive solo en memoria durante una apertura de New sale, nunca se guarda en el dispositivo y cuenta como sin guardar solo con al menos una línea; en el código es `useSaleDraft`, con líneas `DraftLine`. En la app: Sale in progress.
_Avoid_: cart, basket, order, pending sale, borrador guardado

**Money in**:
Los Payments con fecha de hoy de un Business, On-the-spot payments y posteriores, en total y por cada Payment method con Payments hoy (los archivados incluidos, con su nombre actual y en el orden de la lista). Su total es siempre igual a los Payments recibidos del Cash de hoy. En la app: todavía no tiene palabra propia (la muestran partes posteriores de GH-497).
_Avoid_: income, revenue, collections, takings, cobrado, Cash, cash in hand

**Payment state**:
Cómo está pagada una Sale: pagada (paid), pagada en parte (part_paid) o sin pagar (unpaid). Va junto con lo que todavía se debe de ella (`still_owed`) y, solo si está pagada en parte, con lo que el Settlement ya cubrió de ella (`paid`, el total menos `still_owed`, que nunca es lo que el Customer entregó por esa Sale), exactamente como lo da el Settlement. Lo calcula una sola regla de dominio, `payment_state`, y nunca se guarda. Una Sale cuyos hechos de pago no se pueden conciliar no tiene ninguno, y entonces `paid` es null, nunca $0. Se muestra de dos formas, sin volver a calcularse nunca:
- el chip de pago de cada tarjeta de la lista de Sales (desde #1020, payment-state.md), que muestra "Payment can't be shown" cuando falta o cuando una Sale pagada en parte no tiene un monto adeudado mayor que 0;
- desde GH-1279 parte 2, el bloque de pago del detalle de una Sale (sale-detail.md), con las oraciones de `salePayment.ts`: la cifra de lo que falta primero y, si está pagada en parte, el `paid` de la API y una barra.
_In the app_: en la lista, Paid, Unpaid, Part-paid · {amount} owed y Payment can't be shown; en el detalle, las oraciones del bloque de pago.
_Avoid_: status, payment status, settled, paid flag, estado de cobro, owes you, amount given, amount handed over

**Best sellers**:
Hasta 4 Products de un Business con más plata cobrada en las Sales con fecha desde el lunes de la semana en curso hasta hoy: la suma de los totales guardados de sus Sale lines, sin envío y con los Gifts en $0. Se dejan afuera los de $0, los empates van por nombre, entran los Archived y los Hidden products, y nunca se completa con otra semana. En la app: todavía no tiene palabra propia (la muestran partes posteriores de GH-497).
_Avoid_: top products, top sellers, ranking, most sold, más vendidos, favorites

**Received**:
Lo que el Customer entrega en mano al pagar en el momento, tipeado de forma opcional en la Collect Sheet solo para ver el Change. Arranca vacío, nunca viene precargado, nunca se guarda ni se manda y no cambia el Payment, que sigue siendo el total de la Sale con el Payment method elegido. Se oculta mientras la venta queda debiendo y nunca se ata al nombre de un medio ni a una marca de efectivo. _In the app_: Received.
_Avoid_: tendered, cash given, amount paid, pago, Payment

**Change**:
El vuelto que la vendedora devuelve: Received menos el total de la Sale, calculado solo por `changeFor` a los decimales del Money format y mostrado solo cuando Received alcanza el total (0 si son iguales). Es una ayuda para la entrega: nunca se guarda, nunca se manda y no es un Credit ni un Payment. _In the app_: Change.
_Avoid_: refund, Credit, vuelto, balance, difference

**Customer search**:
La Sheet de New sale con la que se elige el Customer de la Sale in progress, entre los Customers a los que se les vendió más recientemente o tipeando parte del nombre o del Phone number, sin importar acentos ni mayúsculas. Ofrece "Create «query»" y "No customer" como salidas, y nunca elige a nadie sin un toque en una fila. Hasta la parte flip de GH-496 no la monta ninguna ruta. En la app: Customer (título) y Choose a customer (nombre de la Sheet).
_Avoid_: customer picker, customer selector, lookup, autocomplete, contact search

**Re-pricing note**:
Una sola línea atenuada bajo la fila del Customer en New sale que dice qué precios rigen después de un cambio real de Customer (otro id, o quitarlo cuando había uno) que movió el precio de alguna línea: "Prices for {type} applied" o "List prices applied". Si algún precio se movió lo decide solo `linesRepriced`, nunca la pantalla. Cada cambio decide de nuevo: mientras se espera no hay nota, un cambio que no mueve ningún precio quita la anterior, y una edición de línea durante la espera cancela la decisión; con el Customer anterior pendiente, o con Customer types desactivado, no hay nota; ya mostrada, ignora las ediciones de línea. Vive solo mientras New sale está abierta. _In the app_: Prices for {type} applied, List prices applied.
_Avoid_: price warning, discount notice, banner, toast

**Undo**:
Eliminar con un toque, sin confirmación, la última Sale guardada desde New sale, durante los 5 segundos de su aviso "Sale to {name} saved". Es la misma eliminación que se hace desde el detalle de la Sale, y siempre muestra cómo terminó; un Home que ya está en pantalla conserva sus cifras. _In the app_: Undo.
_Avoid_: revert, rollback, cancel sale, void, anular, deshacer venta

**Offline notice**:
El aviso de atención que muestra la app cuando una solicitud falla porque se cayó la red, con el título "You're offline" y el detalle "apostrophe needs a connection.", igual en el banner global (nunca más de uno en pantalla) y en el aviso en línea de una pantalla, que puede verse junto al banner; no promete ni ofrece reintentar (docs/product/offline-notice.md). Tiene dos excepciones con nombre: el aviso de falla de la Customer search ("Customers did not load." con "Try again", decisión del dueño del 2026-12-08, GH-1013) y la línea del título de la cuenta de un Customer con filas en pantalla, que muestra solo el título, sin el detalle (GH-2043). _In the app_: You're offline.
_Avoid_: No connection, error banner, network error, sin conexión, toast, offline banner, connection error, alert, banner

**Recorder**:
El User que registró un Payment, guardado como sus iniciales copiadas al registrarlo (la marca de quien registró, docs/product/initials.md) junto con una referencia al User que se anula cuando el User se va, mientras que las iniciales quedan. En el código es el valor `Recorder` (`app_user_id`, `initials`) que da `CurrentRecorder` a partir de la Session; todavía ningún router lo usa ni ninguna pantalla lo muestra (partes posteriores de GH-1057). En la app: todavía no tiene palabra propia.
_Avoid_: author, creator, cashier, collector, owner, recorded by user

**Products search**:
La búsqueda por nombre dentro de la pestaña Products del celular. Quien vende tipea una parte del nombre de un Product y ve solo los Products que coinciden, en la vista Catalog o Stock en la que está; los Archived products nunca aparecen. La línea de resumen, Archived (N) y Publish catalog siempre leen la lista completa. El texto vive solo en memoria y nunca se guarda en el historial, el path, la consulta ni el dispositivo; sigue ahí al cambiar de vista o al ir a un Product y volver, y se borra al ir a otra pestaña, al tocar Products o al recargar. No hay búsqueda en la computadora (#1216). Su campo es `SearchField`. _In the app_: Search products; sin coincidencias, "No Products match your search.".
_Avoid_: Global search, filter, lookup, finder, Ctrl K

**Settings search**:
La búsqueda por etiqueta de fila en la pantalla de inicio de Settings del celular: quien vende tipea parte del nombre de una configuración y toca la fila que coincide para abrir su pantalla en un paso. Busca solo entre las filas que mostrarían los grupos, sin importar acentos ni mayúsculas, y su estado es una entrada del historial con la marca `settingsSearch`, nunca un Sheet (ADR 20261123). Mientras el texto encuentra algo o nada, se ocultan la tarjeta del Business y los atajos, y un lugar de encabezado justo debajo del campo muestra la cantidad de resultados o 'Nothing found' solo cuando las dos lecturas respondieron o fallaron; antes de eso queda vacío. En el código: `SettingsSearch`, `searchSettingsRows` y `useSettingsSearchEntry`; _In the app_: Search settings.
_Avoid_: Global search, Products search, filter, lookup, finder, settings finder

**Sales summary**:
El encabezado de sección de la pestaña Sales: el nombre del período elegido (Today, Week, Month o Dates, nunca las fechas), la cantidad de Sales de la lista como frase y, a la derecha, el total de esas Sales, pagadas o no y con envío incluido, que salen siempre de la misma lista que las tarjetas. Nunca es Profit ni Cash, y no muestra lo que se debe. _In the app_: Sales summary (el nombre accesible de su grupo).
_Avoid_: period total line, dashboard, resumen, totals bar, section header

**Reminder**:
El mensaje que un User le manda a un Customer con Balance mayor que $0, con su Balance y cada una de sus Sales still owing (Sale number, fecha dd/mm y lo que falta pagar), tal como las manda el servidor y sin calcular ninguna cifra. Lo arma solo `renderReminder`, que no arma nada cuando faltan las líneas, y su único link de WhatsApp sale de `whatsappLink`. Lo ofrece el botón redondo de la fila de deudor de Customers en el celular: abre WhatsApp cuando el Customer tiene un número con dígitos y, si no, comparte o copia el texto; la app nunca lo envía ni registra que se envió. _In the app_: Remind {name}, Reminder copied.
_Avoid_: dunning, collection notice, payment request, cobranza, recordatorio de deuda, statement

**Bulk basis**:
Por cada Unit, la suma exacta en centésimos, sin redondear ni convertir entre Units, de las cantidades de las Sale lines de esa Unit en una Sale que no son Gift, no tienen Special price, tienen un Bulk price en la fecha de la Sale y una cantidad mayor que 0. Dentro de una Unit suman las líneas del mismo Product y las cotizadas por un Customer type, y una Unit nunca cuenta para el Bulk minimum de otra (decisión del dueño del 2026-12-08). Se calcula una sola vez al registrar (`QuantityByUnit`), cada línea se compara con la suma de su propia Unit contra el Bulk minimum de su Product, y nunca se vuelve a calcular.
_Avoid_: bulk total, order quantity, cart total, volume, per-line minimum

**Sales view**:
Qué ventas mira la pestaña Sales: Today (por defecto), Week de lunes a domingo, Month calendario, Dates con un rango propio o Unpaid con el rango de hoy, cada una con su `date_from` y su `date_to` calculados solo desde `me.today`. Es un Growable set que se elige con el Selector "View", nunca un Fixed set. Unpaid nunca decide por sí misma el estado de pago, que es de `payment_state`. En la app: View (la etiqueta del selector), y cada vista por su nombre.
_Avoid_: period tab, filter, tab, range, period, vista de período

**Gift cost**:
Lo que costaron los Gifts con fecha en un período, de sus Lots tal como están hoy, primero el más antiguo: una parte del Cost of goods sold, nunca otro descuento del Profit. Se muestra como plata en Week y Month de Home y, desde la parte 2 de GH-1438, en las filas de semana y de mes de Analysis y en la cabecera del mes; con una parte pendiente, Home lleva su nota de Pending cost y Analysis la marca "and … without cost" por Unit del Profit, y todo pendiente nunca es $0. Un Gift de un Lot de costo $0 cuesta $0 y no está pendiente. En el código es `GiftCost` (de `Buckets.gift_cost`), en `GET /panel` es `gift_cost` y `GET /analysis` lo lleva en cada fila y en la cabecera del mes; _In the app_: You gave away (en la cabecera del mes de Analysis, given away).
_Avoid_: gifted quantity, gift value, giveaway cost, quantity_gifted, costo regalado

**Quantity field**:
El único control compartido para tipear o mover con − / + la cantidad de un Product en su propia Unit: la cifra va entre − y +, con la abreviatura de la Unit como sufijo, se lee solo con `parseQuantityInput`, se rechaza solo con `quantityRefusal` y muestra el rechazo recién al salir del campo, una sola vez; sin Product su nombre accesible es "Quantity". Lo montan cada línea de "Take from stock", la fila de línea de New sale en el teléfono y, desde GH-1787, en el New sale register, y el formulario de Stock entry, en su Sheet y en el paso de stock del Onboarding (docs/product/quantity-field.md). En el código es `QuantityField` (`web/src/components/`); _In the app_: su nombre accesible, "Quantity of {product} in {unit plural}".
_Avoid_: stepper, QuantityStepper, number input, spinner, quantity picker, cantidad, Grams field

**New sale register**:
La disposición de New sale para la computadora: la Tabla de resultados de Products a la izquierda y, a la derecha, el panel de la Sale in progress, con Customer, líneas (cada una con su Quantity field, su precio por unidad y su total), la fila Date, shipping and note y la barra con el total y Collect fija abajo, siempre a la vista; Add o Enter sobre un Product que ya está sube su línea el mismo paso que su +. No calcula ninguna cifra y no es un diálogo; en el código es `NewSaleRegister`, que monta `NewSaleSheetHost` en `sale-new` a ancho computadora. _In the app_: Sale (título del panel) y Sale in progress (nombre accesible del panel).
_Avoid_: POS, register screen, checkout, desktop form, caja

**Starting place**:
La pantalla desde la que se abrió New sale dentro de la app, marcada por la entrada (el + de la barra, el "+ New sale" de la barra lateral, el link de la ficha de un Customer o "Add my first sale" del Onboarding) con `inAppState`. Close, "Yes, discard it", el gesto de volver y, desde la parte 1 de GH-1750, un guardado exitoso (con el aviso "Sale to {name} saved") llevan a ella en una sola acción; sin Starting place, New sale va a Sales. Es parte de cómo llegó quien vende, no de la Sale in progress, así que sobrevive a una recarga.
_Avoid_: origin, return path, referrer, previous page, back target

**Same-name notice**:
El aviso que dice, mientras se tipea el nombre de un Customer, que el Business ya tiene hasta tres Customers con ese mismo nombre, y muestra el teléfono y la última Sale de cada uno. Informa y nunca rechaza un nombre, y nunca habla de un nombre distinto del que está en el campo; todavía ninguna pantalla lo monta (docs/product/same-name-notice.md). _In the app_: A customer with this name already exists.
_Avoid_: duplicate warning, duplicate error, name conflict, Customer search, merge

**Shared control**:
Una pieza de formulario que usan varias pantallas, como un campo, un grupo de opciones, un botón o la ayuda de un campo, y que se ve igual en todas porque su aspecto se define en un solo lugar. Su regla completa vive en `docs/product/shared-controls.md`. En la app: no tiene palabra propia.
_Avoid_: widget, UI kit, form element, screen override

**API documentation**:
Las páginas que describen la API y que la propia app puede servir en `/docs`, `/redoc` y `/openapi.json`. Están apagadas por defecto y responden como cualquier dirección desconocida; solo el Operator las prende, con `APOSTROPHE_API_DOCS=1`, y entonces las ve cualquiera que pueda llegar a la app. No es la referencia generada en `docs/api/`, que sale del código sin una app en marcha. En la app: no tiene palabra propia.
_Avoid_: Swagger, API reference, developer portal, docs

**Tunnel**:
La conexión que abre un programa (`cloudflared`) desde la misma computadora que corre la app y que le da a la instalación una dirección pública https sin abrir ningún puerto; para la app es un proxy de esa misma computadora, así que su único valor en `APOSTROPHE_TRUSTED_PROXIES` es `127.0.0.1/32`. Funciona a la vez que la entrada por http desde la red de casa: la cookie de la Session es `Secure` por el Tunnel y no lo es para un dispositivo de casa, según la regla de docs/product/tunnel.md, y sus instrucciones están en `README.md`. _In the app_: no tiene palabra propia.
_Avoid_: VPN, port forwarding, published install, deploy, ngrok

**Sealed copy**:
Un solo archivo cifrado con `age` que tiene la base de datos de la instalación, con todos los Businesses, y la cantidad de filas de cada tabla registrada cuando se hizo; se abre solo con la identidad del Operator, también con el comando estándar `age -d`. La hace y la sube al repositorio privado `python -m scripts.daily_copy`, que el Operator corre a mano porque ninguna copia está programada (docs/product/daily-copy.md), y el Restore drill la abre y compara esos conteos con los de la base que trae (docs/product/sealed-copy.md). _In the app_: no tiene palabra propia.
_Avoid_: backup, dump, snapshot, archive, encrypted backup, Business export

**Newest first**:
La regla de que toda lista de cosas que ya pasaron va de lo más nuevo a lo más viejo, salvo una cuyo propio job es ocuparse primero de lo más viejo: "Owed to you" en Customers y Home, la vista previa de Record payment y el Reminder con sus Sales still owing; un gráfico no es una lista y va de izquierda a derecha. Por ahora se aplica solo a la cuenta del Customer, y su regla completa vive en `docs/product/newest-first.md`. En la app: no tiene palabra propia.
_Avoid_: reverse order, descending, latest first, sort order, orden cronológico

**Error record**:
El registro que deja un error inesperado de la API o del front en la computadora de la instalación, armado solo con cinco campos permitidos: cuándo, release, plantilla de la ruta, tipo de error y lugar en el código. Nunca lleva datos personales, el texto del error, el Business ni el User, y solo lo lee el Operator, con un comando que los agrupa por tipo y lugar (docs/product/error-records.md). _In the app_: no tiene palabra propia.
_Avoid_: log, crash report, trace, telemetry, incident, alert

**Crash message**:
Lo que la app muestra en el lugar de una pantalla que se rompió al dibujarse, o de la app entera cuando no se puede dibujar, en cualquier dirección y con la sesión iniciada o no: el Attention icon, una sola oración y Reload, que vuelve a cargar por completo la misma dirección; salvo en Home y en las direcciones públicas, suma debajo Go to Home, que abre Home con una carga completa. Ninguna de las dos acciones conserva lo tipeado. Nunca muestra texto técnico y el mensaje en sí no registra nada: la rotura de una pantalla, con una Session, se reporta aparte (Front report). No es el Offline notice ni el mensaje de una acción que no terminó (docs/product/crash-message.md). _In the app_: Something went wrong.
_Avoid_: error page, error boundary, crash report, Offline notice, Error record, pantalla de error

**Front report**:
Lo que el front dice de una falla suya: tipo de error, plantilla de la ruta, release y frames, comprobado antes de que se registre nada; no es el Error record, porque sus frames nunca se guardan. Lo recibe `POST /error-reports`, con Session y dentro de un límite. El front lo manda, una sola vez por falla y solo con una Session, cuando nadie atrapó un error, cuando se rompe una pantalla al dibujarse, cuando recibe una respuesta que no sabe manejar, cuando se lanza un error dentro de una consulta o de un guardado, o cuando una pantalla atrapa uno inesperado al guardar o borrar un gasto, crear una categoría, guardar, deshacer o anular una Sale, leer las sugerencias de New sale, guardar o borrar un precio, guardar o apagar el Low-stock threshold, guardar los Catalog attributes, registrar o borrar un Payment, guardar un Customer (nuevo o editado), editar en Settings los Customer types, las Expense categories, los Payment methods o los Withdrawal reasons, cerrar sesión, cambiar la contraseña, renombrar el Business o cambiar su idioma, guardar el Catalog header and footer o la moneda y los decimales, usar Find my chat o Test it en Integrations, crear un link de Invitation para sumarse, guardar los interruptores de Prices, crear un Product en New product, editar su nombre o su Unit, restaurarlo, eliminarlo o archivarlo, guardar o borrar una Stock entry o un Stock withdrawal, publicar el Catalog, o compartir por la hoja de compartir del dispositivo (cerrarla no cuenta), y nunca por una falla que la API ya registró (docs/product/error-records.md). Sign in, la Invitation y el Reset link también reportan lo inesperado que atrapan, pero en el uso normal no tienen Session y entonces no se manda nada. _In the app_: no tiene palabra propia.
_Avoid_: crash report, client error, telemetry, stack trace

**Void effect**:
Lo que pasaría con la plata si se anulara una Sale en este momento: el On-the-spot payment que se borra con ella y el Balance de su Customer sin esa Sale, con su situación. Se calcula al leer el detalle de la Sale y nunca se guarda; una cifra que no se puede dar es null, nunca 0, y los Payments posteriores nunca figuran como borrados (docs/product/void-effect.md). En la API es `void_effect`; _In the app_: no tiene palabra propia; se lee en las líneas del pago y del Balance de la confirmación de Void del detalle de la Sale ("Its payment of {amount} ({method}) is deleted too." y, según la situación, "{customer} will owe you {amount}.", "{customer} will have a credit of {amount}." o "{customer} will owe you nothing.").
_Avoid_: void preview, refund, reversal, Undo, delete impact

**Payment reveal**:
Lo que hace la ficha de un Customer al volver de guardar un Payment o una Sale abiertos desde ella: empieza arriba y muestra entera la fila de ese Payment o de esa Sale en la cuenta, una sola vez y sin quitarle la página a quien vende si ya la tocó. Es la única excepción a volver al lugar donde se estaba, y su regla completa vive en `docs/product/payment-reveal.md`. En la app: no tiene palabra propia.
_Avoid_: highlight, jump, auto-scroll, scroll restoration, note

**Analysis layout**:
Cómo se ubican y se leen las cifras de Analysis: la escala de las barras por día de la semana, las columnas y la segunda línea de las tablas, el lugar del selector de mes y de las marcas, y los títulos de sección. Nunca decide una cifra ni su cálculo, y su regla completa vive en `docs/product/analysis-layout.md`. En la app: no tiene palabra propia.
_Avoid_: dashboard layout, grid, redesign

**Visual bar**:
Las reglas del dueño sobre cómo se tiene que ver y comportar toda pantalla de la app en marcha, en el teléfono y en la computadora, cada una con un nombre estable, qué falla, qué pasa y su test o "review". Una tarea arregla antes de fusionarse las fallas de las pantallas que toca, y solo el dueño da una excepción nueva, con fecha. Su texto completo vive en `DESIGN_STANDARDS.md`, "Visual bar"; en la app no tiene palabra propia.
_Avoid_: polish, pixel-perfect, style guide, UI guidelines, design fidelity, Drawing as guide

**Spanish layout**:
La segunda disposición del texto del Catalog, en español, que recibe un Business con Catalog language `spanish`: los Products agrupados en sativa, híbrida e índica según su Indica share, los que no lo tienen al final y en mayúsculas, el precio y el Bulk price en una sola línea, y sin Aroma. Ofrece los mismos Products, precios y cifras que la disposición de siempre y no hace del español un Selectable language; su regla completa vive en `docs/product/catalog.md`. En la app: todavía no tiene palabra propia.
_Avoid_: translation, es locale, Spanish version, template, Stored language

**Catalog language**:
El idioma en que la app escribe el Catalog de un Business para sus Customers, `english` o `spanish`, en la pantalla, Copy, Share, Test it, Publish y el Pinned catalog: la única elección del Business que lo decide, nunca su Stored language, y que no hace del español un Selectable language. Todo Business arranca con `english`, se guarda solo por la API junto con el Catalog header and footer y ninguna pantalla lo ofrece todavía; un valor guardado desconocido nunca se lee como `english` (docs/product/catalog-language.md). En el código es `CatalogLanguageChoice`, distinto del puerto `CatalogLanguage`, que da el idioma del texto; _In the app_: todavía no tiene palabra propia.
_Avoid_: Stored language, Shown language, Selectable language, locale, translation, Spanish layout

**Product photo**:
La única foto de un Product, que se agrega, se reemplaza, se quita y se comparte desde su página y se ve en miniatura en la lista de Products; se guarda entera y sin metadatos, y nunca se ve desde otro Business. Se comparte junto con el bloque de ese Product en el Catalog, no es uno de los Catalog attributes ni cuenta como Product history, y su regla completa vive en `docs/product/product-photo.md`. _In the app_: Photo.
_Avoid_: image, picture, gallery, thumbnail, Business logo, Screen image

**Product description**:
Texto libre y opcional de un Product, de hasta 500 caracteres y varias líneas, que es uno de sus Catalog attributes, no reemplaza al Aroma y se nombra siempre con las dos palabras en la documentación y en el código. Cuando hay una guardada, se lee entera y tal como está guardada en la última fila de "In the catalog" de la página de su Product, activo o archivado, y cierra su bloque en el Catalog, sin etiqueta; la Spanish layout no la muestra. La guarda, la cambia y la borra `PUT /catalog/products/{product_id}` (sin el campo se conserva, `null` o en blanco se borra, y una más larga se rechaza con `catalog.description_too_long` sin guardar nada), y todavía ninguna pantalla la ofrece; la devuelven `GET /catalog` y `GET /catalog/archived`, y sale en el Business export (docs/product/product-description.md). _In the app_: Description.
_Avoid_: Aroma, Note, detail, "description" a secas (en la documentación y el código)

**Sliding row**:
La fila compartida de las listas del celular que se desliza hacia la izquierda para mostrar sus acciones; cerrada, muestra solo su contenido. Es neutral sobre lo que contiene; la usan las filas de deudor de Customers en el celular, con la acción "Collect", y su regla completa vive en `docs/product/sliding-row.md`. En la app: no tiene palabra propia.
_Avoid_: swipe row, swipeable, carousel, drawer, swipe menu, fila deslizable

**Floating result**:
El aviso que muestra el resultado de un toque (éxito, atención o sin conexión) por encima de la página, uno solo por vez, sin ocupar lugar, sin dejar tapado un botón protegido y sin moverse ni mover la página bajo la mano de quien vende. Nunca lleva una línea permanente, y todavía ninguna pantalla lo monta; en el código es `FloatingResult` y su regla completa vive en `docs/product/floating-result.md`. _In the app_: no tiene palabra propia.
_Avoid_: toast, snackbar, banner, popup, alert, Tappable notice, Offline notice
