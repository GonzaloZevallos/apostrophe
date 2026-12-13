## Jobs

**Cuando** entregué una venta, o un cliente me pregunta cuánto me debe, **quiero** mandarle las líneas de esa venta, el total, cómo se pagó y cómo está su cuenta, sacados de la venta que ya registré, **para** compartirlo sin volver a tipear ni equivocarme en las cuentas.

**Cuando** registré una venta, o un cliente me pregunta después qué se llevó o cuánto me debe, **quiero** mandarle en un toque el **Sale bill** de esa venta en texto plano y corto (sus líneas, el envío, el total, cómo pagó, lo que todavía debe de esa venta y su **Balance** de ahora), **para** contestarle en nuestro chat sin volver a tipear ni sacar cuentas, y que el cliente vea los mismos números que veo yo. (La historia dice "el chat" y no nombra ningún canal, por **Assume nothing**; está también en `sales.md`).

**Cuando** le comparto un Sale bill a un cliente, o más tarde necesito señalar esa venta exacta en nuestro chat, **quiero** que la venta lleve un número corto propio de mi negocio, **para** que los dos nombremos la misma venta sin confusión, y que el número nunca revele cuántas ventas tiene ningún otro negocio. (El **Sale number**, definido en `sales.md`).

**Cuando** mi negocio cuenta la plata en otra moneda o con centavos, **quiero** elegir yo mismo, desde Settings, el símbolo de la moneda y la cantidad de decimales, **para que** cada pantalla muestre y acepte la plata como la contamos mis clientes y yo, sin que ningún monto que ya registré cambie de valor. (Se define en `money.md`. El texto del Sale bill todavía no lo sirve: conserva su forma fija de pesos enteros, ver "La plata" y el hueco conocido.)

**Cuando** le comparto una venta a un cliente que la pagó solo en parte, **quiero** que el recibo muestre cuánto de esa venta ya está pagado y cuánto todavía se debe, **para** que el cliente vea cómo está esa venta sin preguntarme y yo nunca saque a mano la parte pagada. (GH-1056: la parte 1 agrega la cifra al Sale bill desde el servidor; el recibo que la muestra llega en partes posteriores de GH-1056.)

**Cuando** miro una venta ya registrada o le comparto su Sale bill a un cliente, **quiero** que cada cantidad de línea lleve la **Unit** de su producto, escrita igual que en el detalle ("1,25 kg", "2 L", "3 u"), **para que** ni yo ni mi cliente tengamos que adivinar qué se entregó. (GH-390; se define en `quantity.md`. La parte 10 hizo que la API lleve el `unit` de cada línea del `bill`; #1395 lo escribe en el texto.)

**Cuando** le paso a un cliente el Sale bill de una venta (Share o Copy desde el detalle de la venta), **quiero** que la cantidad de cada línea vaya escrita en la Unit en la que se mide ese producto, **para que** el cliente lea la cantidad como se la vendí ("1,25 kg", "3 u") y yo mande el texto tal como sale, sin corregir a mano ninguna cantidad ni su unidad. (#1395, seguimiento de la parte 10 de GH-390.)

El avance principal es que el cliente vea exactamente las cifras que ve la vendedora, para que nadie discuta el monto. La velocidad viene después. Recordarles a los deudores no es un trabajo propio: un Sale bill puede llevar un Balance debido, pero el producto no manda recordatorios, no programa nada y no escribe ningún texto que presione para pagar. Antes de esto la vendedora copiaba las cifras a mano en Telegram o WhatsApp, sobre todo para deudores y pedidos entregados. Los clientes también piden una confirmación de una venta pagada en el momento, así que toda venta tiene Sale bill. El Sale number le da a la venta compartida un nombre que los dos pueden citar, porque "la venta del 12/10 a Ana" falla cuando hay dos ventas ese día o la venta no tiene cliente. Hasta GH-1056 una venta pagada en parte se leía igual que una sin pagar, y la vendedora restaba la parte pagada de cabeza o la explicaba en un mensaje aparte. Hasta #1395 el texto escribía toda cantidad en gramos, cosa que solo le sirve a un negocio que vende por gramo.

# Sale bill

Los hechos de una venta registrada que la vendedora puede compartir con el cliente de esa venta. Se calculan en vivo a partir del **Settlement** cuando se lee el detalle de la venta, y nunca se guardan ni se loguean. El servidor manda solo hechos, en una estructura cerrada y sin texto, y el front arma el texto para compartir (ADR-0053). La venta, sus líneas y su Sale number están definidos en `sales.md`; el Settlement, los pagos y los Balances, en `payments.md`.

Historia:
- La parte 1 de GH-322 entregó los hechos.
- La parte 2 (GH-376) entregó el texto, la entrada de unidad y las acciones Share y Copy en el detalle de la venta.
- GH-519 agregó el Sale number.
- La parte 20 de GH-318 pasó la plata de la app al **Money format** del negocio y dejó el texto del Sale bill afuera, en su forma fija de pesos enteros (`saleBillFixedMoney`).
- Con la parte 24 de GH-318, los **Payment methods** son la lista propia de cada negocio (payment-methods.md), y el Sale bill deja de nombrar el medio.
- GH-1201 (parte 2 de GH-1116) separó las dos acciones: Share es el botón redondo de la fila del título del detalle, y Copy es la única acción del bloque del Sale bill (`sale-detail.md`).
- La parte 1 de GH-1056 agregó lo pagado de una venta pagada en parte (`paid`), solo en los hechos, para el recibo en imagen; el texto y las pantallas no cambiaron.
- La parte 10 de GH-390 hizo que cada línea del `bill` de la API lleve el `unit` de su producto (`quantity.md`).
- #1395 hizo que el texto escriba la cantidad de cada línea con `formatQuantity(h, unit)` y el sufijo del precio unitario mayorista con la abreviatura de la Unit de la línea, y sacó la entrada única de unidad "g" del Copy module.

El texto exacto y sus líneas que pueden faltar están en `sales.md`, "Sale bill (en el detalle de la venta)". Para la cantidad de cada línea y el sufijo del precio unitario mayorista gana esta definición (desde #1395), aunque `sales.md` todavía los escriba con " g". Las acciones son las de esta definición y de `sale-detail.md`, que ganan sobre el "El botón" de `sales.md`.

## Comportamiento

`GET /sales/{sale_id}` responde un campo `bill`, con un Sale bill o null. La lista de ventas no lo trae.

### Cifras en vivo

- El estado de pago, lo que todavía se debe, lo pagado y el Balance se leen cuando se lee el detalle. Salen de la misma única pasada de Settlement (`OwingSales.settlement_of`) que el "still owing" del detalle.
- El Balance es la cuenta entera actual del cliente, nunca el Balance en la fecha de la venta.
- Una venta que se debía la semana pasada y se pagó después hoy se lee "paid".
- Nada en ventas ni en el front vuelve a calcular el Settlement.

### Contenido

- **Nombre del negocio**: siempre el nombre actual del negocio de la sesión, así que un cambio de nombre se ve en la siguiente lectura.
- **Sale number**: el número propio de la venta dentro de su negocio, el mismo que el título del detalle. Es fijo: nunca cambia después de guardar la venta. No es un id.
- **Fecha**: la fecha propia de la venta.
- **Shipping charged**: aparte de las líneas.
- **Total**: el total de la venta, envío incluido.
- **Líneas**: en el orden en que se registraron. Cada línea tiene el nombre del producto, su cantidad (al centésimo, como se registró), la Unit actual de su producto (`unit`, leída al leer la venta y nunca guardada en la línea) y su monto.
  - Una línea con **Bulk price** agrega su precio unitario y la regla "bulk".
  - Una línea de regalo lleva la regla "gift" y un monto de $0, y su `unit` igual que una línea paga.
  - Las líneas de lista, VIP y **Special price** llevan solo el monto, sin regla ni precio unitario.
  - Un producto archivado conserva su nombre tal cual y lleva su `unit` como cualquier otro.
- **Estado de pago**: gana el primer chequeo que encaja.
  1. Total $0 (solo regalos): none.
  2. Pagada en el momento, con cualquier Payment method: paid, sin nombrar el medio. Si el Settlement igual informa algo debido para ella, la venta es inconsistente.
  3. Sin cliente y nada de lo anterior: inconsistente.
  4. Algo todavía debido: owed, con lo que todavía se debe y, si está pagada en parte, lo pagado.
  5. Nada debido (saldada por un pago posterior o un **Credit**): paid.
  6. Una venta de un cliente por encima de $0, no pagada en el momento y ausente del Settlement: inconsistente.
- **Lo que todavía se debe** (`still_owed`): solo cuando el estado es owed; si no, null.
- **Lo pagado** (`paid`): el total menos lo que todavía se debe, es decir lo que el Settlement ya cubrió de esa venta, tal como lo define el **Payment state**. Nunca es lo que el cliente entregó por esa venta, porque un Payment posterior salda primero la deuda más antigua.
  - Lleva un monto exactamente cuando el estado es owed y la venta está pagada en parte (mayor que 0 y menor que el total). Sale de `SalePayment.paid`, en la misma pasada de Settlement que lo que todavía se debe, y `BillPayment` rechaza cualquier otra combinación.
  - Es null en una venta paid (pagada en el momento o saldada después), en una sin pagar (lo que se debe es el total) y en una de total $0 (none).
  - Un **Deposit** (planeado en GH-1063) cuenta como pagado sin ningún caso especial, porque el Settlement arranca esa venta en su total menos el Deposit (ADR 20261125): una venta de $1.000 con un Deposit de $300 y nada más lleva $300 pagado y $700 debido.
  - Siempre está presente en la respuesta, null fuera de una venta pagada en parte, igual que `still_owed`, y en la misma forma de dinero.
- **Balance**:
  - Ninguno cuando la venta no tiene cliente o el Balance es exactamente $0.
  - Si no, con signo. Un Credit es negativo ("In your favor").
  - También aparece en ventas pagadas en el momento y de $0 cuando el cliente debe por otro lado o tiene un Credit.
- **Forma cerrada**: nombre del negocio, Sale number, fecha, Shipping charged, total, líneas (producto, cantidad, Unit, monto, regla, precio unitario), pago (estado, lo que todavía se debe, lo pagado) y Balance. Nada más puede aparecer: tampoco el nombre ni el id de un Payment method.

### Alcance

- Toda venta tiene Sale bill, sea cual sea su antigüedad o su estado.
- Una venta sin cliente lo tiene cuando se pagó en el momento o es una venta de $0 solo de regalos, y nunca lleva Balance.
- Un cliente asignado después la convierte en una venta común de cliente, Balance incluido. Después de asignar, el detalle se vuelve a leer del servidor para traer ese Balance. El Sale number no cambia.
- La venta de otro negocio sigue respondiendo 404.
- No hay configuración propia del Sale bill ni fecha de corte. La plata del texto conserva su forma fija de pesos enteros y todavía no sigue el Money format del negocio (ver "La plata"). Cada cantidad y cada sufijo de precio unitario siguen la Unit de su propia línea (`quantity.md`), así que una venta puede mezclar líneas en Units distintas. El Sale bill dice que la venta está pagada, nunca con qué medio. Informar el medio es un job aparte, de informes por medio.

### Cuando los hechos no coinciden

- En los casos inconsistentes (2, 3 y 6 de arriba), `bill` es null.
- El resto del detalle responde 200 sin cambios, sin error y sin aviso.
- Un Sale bill nunca sale equivocado ni a medias.
- El error nombra solo la regla incumplida, nunca una venta, un cliente, un monto ni un nombre. No se loguea nada.
- En pantalla, para esa venta no aparecen ni el Share de la fila del título ni el bloque con Copy, y el resto del detalle se ve igual.

### El texto y las acciones (en el detalle de la venta)

- **El texto** lo arma el front a partir del último detalle que tiene la pantalla, con `renderSaleBill` (`web/src/sales/saleBill.ts`):
  - el encabezado: el nombre del negocio y, en la línea siguiente, `Sale #N · dd/mm`, sin año;
  - una línea por cada línea de la venta;
  - el envío, solo por encima de $0;
  - el total;
  - la línea de pago: ninguna para none, y para una venta pagada en el momento la misma línea que para paid; lo pagado de una venta pagada en parte no se escribe en el texto (lo usa el recibo en imagen de GH-1056);
  - la línea de Balance: "Your balance" por encima de $0, "In your favor" para un Credit (como su valor absoluto), y ninguna en $0 o sin cliente.

  El detalle está en `sales.md`, salvo la cantidad y el sufijo mayorista, que define esta definición.
- **El Sale number** se lee "Sale #N", sin ceros a la izquierda, sin prefijo y sin separador de miles, y es el mismo que el título del detalle.
- **Las cantidades** se escriben con `formatQuantity(h, unit)` (`web/src/format/quantity.ts`) a partir de los centésimos enteros que da `hundredthsOfWire` y el `unit` de la línea, nunca de un float: la cifra, un espacio no separable (U+00A0) y la abreviatura de la Unit ("1,25 kg", "3 u", "3,5 g"), con el mismo texto que el resto de la app. No hay otro escritor de cantidades y nada quita el espacio no separable. Una cantidad que no se puede leer como centésimos enteros lanza `UnreadableBillQuantity`, un error sin ningún dato, y nunca se escribe una cifra de reemplazo; una respuesta bien formada de la API no lo provoca. Una línea de regalo se lee "{cantidad} · Gift", con la cantidad ya con su Unit ("0,5 kg · Gift").
- **El precio unitario mayorista** de una línea con Bulk price lleva como sufijo la abreviatura de la Unit de esa línea (`UNIT_TEXT[unit].abbr()`), de la misma entrada con clave por Unit que usa `formatQuantity`: "bulk price $ 9.000/kg" en una línea en kilogramos, "/g" en una en gramos. Solo cambia el sufijo, nunca la cifra: el Sale bill no convierte ningún precio.
- **Para un negocio con todos sus productos en gramos** el texto se lee igual que antes de #1395: las mismas cifras y la misma abreviatura en los mismos lugares. La única diferencia es el espacio no separable entre la cifra y "g", que además mantiene la cifra y la unidad en la misma línea cuando el chat corta el texto.
- **La plata** se escribe en la forma fija de pesos enteros que el texto tuvo siempre: "$", un espacio y el monto sin decimales, con punto para los miles (`$ 11.000`). La escribe solo `saleBillFixedMoney`, privada de `saleBill.ts`, que usa el formateador de dinero de la app con "$" y 0 decimales; la línea de regalo lleva su "$ 0" fijo en el Copy module. Nunca usa el formato del **Catalog**. **Hueco conocido**: el texto todavía no sigue el Money format del negocio, así que un negocio con otro símbolo o con decimales recibe igual "$" y pesos enteros en el Sale bill, mientras el detalle de la venta los muestra con su Money format.
- **Las palabras fijas** del texto viven en el **Copy module**, en el grupo `saleBill`, "Sale #N" incluido. Desde #1395 ese grupo ya no tiene una entrada de unidad: cada abreviatura sale de la única entrada con clave de su Unit. Los textos de las acciones en pantalla viven en `sales:detail.share` y en `sales:bill.*`.
- **Los nombres que tipeó la vendedora** (el del negocio y los de los productos) salen exactamente como están guardados; el Sale bill no agrega formato propio.
- **La lógica de los toques** vive en un solo hook, `useSaleBillShare` (`web/src/sales/useSaleBillShare.ts`), que el detalle llama una sola vez. Devuelve:
  - `sharing`: el dispositivo puede compartir y ningún Share falló;
  - `busy`: cargando o volviendo a leer;
  - `onTap`: comparte cuando se puede y, si no, copia;
  - `onCopy`: siempre copia;
  - `failure`.

  Cada toque llama a compartir o copiar de forma sincrónica, sin esperar nada antes (ADR-0002).
- **Share** (el botón redondo de solo ícono de la fila del título, con el nombre accesible "Share"):
  - Aparece solo donde el dispositivo puede compartir, la venta tiene Sale bill y ningún Share falló en esta apertura.
  - Si sale bien no muestra nada, porque que se cierre la hoja es la confirmación. Si se cancela, tampoco.
  - Si falla, el Share de la fila del título desaparece y el bloque muestra "Couldn't share. Tap Copy and paste it into the chat." con el ícono de atención.
- **El bloque** (un grupo con el nombre "Sharing the bill", nunca "Sale bill"):
  - Su única acción es Copy, con su ícono y la palabra. Nunca ofrece Share, ni siquiera donde el dispositivo puede compartir.
  - Va después de las tarjetas y de los avisos, y antes de la fila de Void, nunca dentro del aviso "Sale saved".
  - Si copiar sale bien, muestra el aviso "Bill copied" en el mismo lugar de avisos que usa "Customer assigned".
  - Si copiar falla, muestra "Couldn't copy. Select the text below and copy it by hand." con el ícono de atención y, justo debajo, el Sale bill en un bloque seleccionable con el nombre accesible "Sale bill". Ese bloque aparece solo después de una copia fallida, nunca justo después de un Share fallido.
  - Sin Sale bill, el bloque no se dibuja.
- **Ocupado**: mientras carga el detalle y mientras se vuelve a leer después de Assign customer (hasta que el detalle muestra el cliente), Share y Copy quedan deshabilitados y ocupados (`aria-busy`), y no muestran dígitos ni `$`.
- **Toques repetidos**: un Copy mientras un Share sigue pendiente lo reemplaza, y la respuesta tardía de ese Share ya no cambia nada. Un segundo Copy mientras el primero sigue pendiente no hace nada, igual que un Share con otro toque pendiente. Cuando la página vuelve a estar visible, el toque se libera aunque la hoja de compartir nunca haya respondido. Cada toque borra primero el aviso de falla anterior.
- **Teléfono**: al menos 44 px, solo tokens, y funciona por http plano en la red de casa (ADR-0002). Pasa el **Mobile check** sin ningún infractor nuevo.

### Supuesto sobre el precio mayorista

La cifra del precio unitario mayorista de una línea se toma como el precio de una unidad de la Unit de esa línea, igual que en el resto de la app (el `unit_price` de la línea ya es el precio por una unidad de su Unit). Mientras ninguna pantalla deje elegir una Unit, todo producto está en `gram` y la pregunta no se ve. Si resulta que para un producto que no está en gramos la cifra guardada sigue siendo por gramo, es un defecto del modelo de precios, que se levanta aparte; el Sale bill nunca convierte la cifra.

### Lo que el Sale bill nunca lleva

La nota, el nombre o el id del cliente, el id de la venta (`sale.id`) o de cualquier línea, la marca VIP, ninguna **Pricing rule** que no sea bulk o gift, el costo, el **Pending cost**, el margen, el Payment method, ningún link, ni nada de otro cliente u otro negocio. El Sale number no revela nada de otro negocio. Tampoco una suma de cantidades: si algún día llevara una, se lista por Unit y nunca suma Units distintas.

### Invariantes

1. El estado de pago, lo que todavía se debe, lo pagado y el Balance salen de la única pasada de Settlement, en la misma respuesta que el "still owing" del detalle.
2. La forma del Sale bill es cerrada. El negocio sale solo del negocio actual de la sesión.
3. Si no se puede calcular un Sale bill, queda null y nunca hace fallar el resto del detalle.
4. Ninguna palabra fija del Sale bill es un literal fuera del Copy module. Cada abreviatura de Unit (la de la cantidad y la del sufijo mayorista) sale de la única entrada con clave de su Unit; ningún módulo del Sale bill tiene un literal "g" ni de ninguna otra abreviatura, ni llama a `formatGrams`.
5. Una cantidad del Sale bill se escribe solo con `formatQuantity(h, unit)` de `format/quantity` a partir de centésimos enteros, nunca de un float, y nunca se le quita ni se le cambia el espacio no separable. El guard de fuentes (`saleBillGuard.test.ts`) rechaza en los módulos del Sale bill un `formatQuantity` importado de `format/money`, `hundredthsOfApiGrams` y cualquier referencia a una entrada de unidad del grupo `saleBill`.
6. Los textos esperados del Sale bill se escriben a mano contra esta definición, nunca los genera el renderizador.
7. Nada del Sale bill se guarda, se loguea, ni se escribe en la consola o en el almacenamiento del navegador. La llamada de compartir o copiar corre de forma sincrónica dentro del clic (ADR-0002).
8. El Sale number del Sale bill es siempre el mismo que el del detalle de la misma venta.
9. La plata del texto se escribe solo con `saleBillFixedMoney`, privada de `saleBill.ts`, la única excepción con nombre de los guards de literales de dinero; el único otro "$" del texto es el "$ 0" fijo de la línea de regalo, en el Copy module.
10. En el detalle, Share aparece una sola vez, en la fila del título, y el bloque nunca ofrece Share. `useSaleBillShare` se llama una sola vez por pantalla.
11. `bill.payment.paid` no es null exactamente cuando la venta está pagada en parte, y entonces es igual al `paid` del detalle; ningún módulo del front lo calcula.
12. El `unit` de cada línea del `bill` es la Unit actual de su producto, la misma que lleva esa línea en el detalle de la venta, y nunca se guarda. Es la única fuente de la abreviatura de la cantidad y del sufijo mayorista de esa línea en el texto.

### Fuera de alcance

Recordatorios o textos que presionen para pagar, tomar pedidos o mandar mensajes por un bot, facturas, impuestos y exportaciones contables, nombrar el Payment method, un año en la fecha, una vista previa, un estado de "ya compartido", un recibo de pago, botones por canal, enviar desde la app, convertir cualquier cifra de precio a otra Unit, elegir la Unit de un producto en una pantalla, cualquier otro idioma (#317), la posición del símbolo de moneda, que el texto siga el Money format del negocio (hueco conocido, sin parte asignada todavía) y buscar una venta por su Sale number. El recibo en imagen y compartirlo son de las partes posteriores de GH-1056; mientras tanto ninguna pantalla ni el texto muestran lo pagado.

## Criterios de éxito y métricas

1. **Alcance**: en el teléfono, desde el detalle de una venta registrada, compartir (el Share de la fila del título, sin desplazarse) o copiar (el Copy del bloque) está a un toque, sin tipear (criterio 20 de `sales.md`).
2. **Mismas cifras**: cada cifra del Sale bill es igual a lo que muestran en el mismo momento el detalle de la venta y el Balance del cliente: total, estado de pago, lo que todavía se debe, lo pagado y el Balance (un Credit cuenta). Se mide con:
   - cada fila de la tabla de estados coincidiendo entre el test puro de dominio y el test de API con Settlement real, una venta pagada en el momento con un medio propio incluida (estado paid);
   - una sola lectura de Settlement por pedido de detalle, y ninguna para una venta sin cliente;
   - el juego de referencia `saleBill.cases.json`, con textos escritos a mano, en 0 diferencias.

   Si los hechos no coinciden, no hay Sale bill.
3. **Nada interno**: el test de filtraciones (una venta con nota, un cliente VIP, líneas especiales y VIP, Pending cost y un Payment method propio) encuentra exactamente la forma cerrada y ni la nota, ni el nombre o id del cliente, ni el id de la venta, ni el nombre del medio, ni "vip", "special" o "list". En el texto tampoco aparecen "http", `*`, `_` ni comillas invertidas propias. La venta de otro negocio sigue en 404.
4. **Nada guardado**: nada del Sale bill se guarda ni se loguea. Una inconsistencia forzada responde 200 con `bill` null y todos los demás campos sin cambios.
5. **Contrato cumplido**: un vitest lee los esquemas `SaleBillOut` de `tests/fixtures/openapi_snapshot.json` y verifica que sus nombres de propiedad y sus enums son iguales a las listas de claves del front, el Sale number, el `unit` de cada línea y `paid` incluidos.
6. **Assume nothing**: en los hechos, una venta con una línea en `gram`, una en `kilogram` y una en `unit` lleva el `unit` propio de cada línea en `bill.lines`, también para un producto archivado (TestClient). En el texto, la misma mezcla se lee con la abreviatura de cada línea, sin ninguna "g" en las líneas que no están en gramos.
7. **El mismo número**: el Sale number del Sale bill es igual al del título del detalle de la misma venta (criterio 25 de `sales.md`). El juego de referencia incluye Sale #1 y un número de cuatro cifras sin separador de miles en la línea `Sale #N · dd/mm`. En el test de aislamiento con dos negocios, el Sale bill de cada uno lleva su propia numeración desde 1 y nada que dependa del otro (criterio 26 de `sales.md`).
8. **La plata del texto**: el juego de referencia escribe toda la plata en la forma fija de pesos enteros (`$ 11.000`, `$ 0` en un regalo), con 0 diferencias contra los textos escritos a mano. Que el texto siga el Money format del negocio no se mide todavía: es el hueco conocido de "La plata".
9. **Nunca sin salida**: después de un Share fallido, el Share de la fila del título desaparece y el Copy del bloque copia en un toque; si la copia falla, aparece el bloque seleccionable "Sale bill". Evidencia: `VentaDetalle.bill.test.tsx` y `useSaleBillShare.test.ts`.
10. **Lo pagado, solo en parte** (parte 1 de GH-1056): para una venta pagada en parte, el Sale bill lleva un `paid` mayor que 0 y menor que el total, junto a lo que todavía se debe, igual al `paid` del detalle; para una venta pagada, sin pagar o solo de regalos, `paid` está presente y es null, y su texto compartido no cambia. Se mide con:
    - los tests de dominio del invariante de `BillPayment` (paid, pagada en parte, sin pagar, none), que rechazan `paid` en cualquier otro estado;
    - los tests HTTP con `TestClient`: una venta con un Payment posterior menor que el total tiene `bill.payment.paid` igual al `paid` del detalle, y las ventas pagada, sin pagar y solo de regalos lo tienen en null;
    - el juego de referencia `saleBill.cases.json` en 0 diferencias.
11. **Cada línea en su Unit** (#1395): en un Sale bill con una línea en kilogramos y una en unidades, cada cantidad lleva su propia abreviatura, escrita igual que la escribe `formatQuantity` en el resto de la app ("1,25 kg", "3 u"); una línea de regalo en kilogramos se lee "0,5 kg · Gift"; una línea con Bulk price en kilogramos se lee "/kg" y una en gramos "/g", con la misma cifra de precio. Una cantidad ilegible lanza `UnreadableBillQuantity` y nunca escribe una cifra. Se mide con los tests de Testing Library del texto y con el juego de referencia escrito a mano, en 0 diferencias.
12. **Un negocio en gramos se lee igual** (#1395): para un negocio con todos sus productos en gramos, el texto tiene 0 diferencias con el de antes de #1395 una vez que se reemplaza el espacio no separable entre cifra y "g" por un espacio común. Ninguna otra palabra del texto cambia.
13. **Sin arreglos a mano** (#1395): para cualquier Unit, la vendedora nunca tiene que corregir a mano una cantidad ni su unidad antes de mandar el texto. Se mide con que ningún módulo del Sale bill tenga una abreviatura literal, con que el Copy module ya no tenga una entrada de unidad en el grupo `saleBill` y con las reglas del guard de fuentes del invariante 5, cada una con su autotest de rechazo y de aceptación.
