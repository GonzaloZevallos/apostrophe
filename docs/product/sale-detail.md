## Jobs

- Cuando acabo de registrar una Sale, o un Customer me pregunta por una, quiero ver de un vistazo para quién fue, qué se llevó, cuánto dio y si está paga, y mandarle el Sale bill en un toque, para cerrar la conversación sin volver a tipear montos ni sacar de memoria lo que todavía debe. (GH-1116: es el paso de confirmación y entrega del trabajo del Brief "When I hand over an order…"; el Payment state y el Balance del Sale bill lo atan al trabajo de la deuda, pero el detalle no se juzga por ese trabajo).
- Cuando abro una Sale que registré, quiero ver de un vistazo quién la compró, cuándo, si está paga y qué se debe todavía, y exactamente qué Products, cantidades, precios y total tuvo, para poder contestarle al Customer, compartirle la Sale o asignarle el Customer que le faltaba, sin abrir nada más.
- Cuando abro una de mis Sales, muchas veces con el Customer esperando o su chat abierto, quiero ver de un vistazo si está saldada y, si no, cuánto falta de ella y cuánto ya está cubierto, para darle la cifra exacta o cobrarle sin abrir su cuenta ni hacer cuentas. (GH-1279 parte 2. Las situaciones principales son un Customer que pregunta por una Sale pagada en parte y la vendedora que está por cobrar o recordar la deuda. Revisar una Sale vieja buscando un error es secundario, y este cambio no lo ayuda ni lo perjudica).
- Cuando abro una Sale registrada para revisar qué se llevó un Customer (para contestarle, para confirmar antes de compartir el Sale bill o para corregir un error), quiero que la cantidad de cada línea se vea en la Unit propia de su Product ("1,25 kg", "3 u"), para leerla bien sin tener que acordarme de cómo vendo cada Product. (GH-1394, parte de GH-390; es el criterio 4, "Assume nothing", aplicado a una pantalla que la vendedora ya usa en el teléfono).
- Cuando anulo una Sale que cargué por error o que se cayó, quiero que la confirmación me diga qué vuelve al Stock, en la Unit propia de cada Product, para comprobar que estoy anulando la Sale correcta antes de confirmar y confiar en que mi Stock queda bien. (Parte 2 de GH-1596, parte de GH-390. Sirve al trabajo del Brief "stock per variety to stay right" y al criterio 4, "Assume nothing". El trabajo es comprobar la Sale antes de algo que no se puede deshacer, no aprender cantidades: las líneas de arriba ya muestran cada cantidad en su Unit).
- Cuando miro la cuenta de un Customer en el celular, muchas veces con ese Customer preguntándome qué debe, y veo una Sale que no reconozco, quiero abrirla desde su fila y volver adonde estaba, para poder revisar o explicar ese cargo sin perder mi lugar. (Parte 3 de GH-1948. El trabajo es ver qué fue esa Sale; anularla desde la cuenta, o cambiar adónde lleva anularla, no es parte de él. Acá lo sirven la flecha de volver y la Sale que ya no existe; las filas que la abren están en `customers.md`).
- Cuando anulo una Sale que abrí desde la cuenta de un Customer, porque la cargué por error o porque se cayó, quiero volver a la ficha de ese mismo Customer con la Sale ya borrada, para ver en el momento qué me debe ahora y seguir con él. (Parte 2 de GH-2062. Sirve al trabajo del Brief "so I know who owes me what and since when". Vale solo para una Sale abierta desde la cuenta. No hay datos de cuántas veces pasa).
- Cuando anulo una Sale que abrí desde la cuenta de un Customer y sigo con otra cosa antes de que la app responda, casi siempre en el teléfono y con poco tiempo, quiero que me avise, esté donde esté, que se borró, y ver ahí las cifras al día, para seguir sin volver a revisar y confiar en lo que me debe ese Customer y en el Stock que tengo. (Parte 3 de GH-2062. Completa el trabajo anterior y vale solo para una Sale abierta desde la cuenta. No se conoce ningún reclamo ni frecuencia: es un hueco que había dejado la parte 2).
- Cuando estoy por anular una Sale en una pantalla que puede llevar un rato abierta, quiero que la app vuelva a leer la Sale antes de preguntarme, para decidir sobre la Sale tal como está ahora y que nunca me pregunte por una que ya no existe. (GH-2111. La lectura no agrega ningún toque ni ninguna decisión).
- Cuando una Sale que registré no tendría que existir y la anulo o la deshago desde su pantalla, en el teléfono y con poco tiempo, quiero que esa única decisión se lleve hasta el final aunque pase a otra cosa, para seguir trabajando sin esperar y confiar en mis Sales, en lo que me debe cada Customer y en mi Stock. (GH-2166, parte de GH-2136. "Hasta el final" es seguir hasta su respuesta el borrado que ya se mandó; no promete que salga bien).
- Cuando acabo de borrar una Sale desde su propia pantalla, con Void o con Undo, y sigo moviéndome en el teléfono mientras la app todavía se pone al día, quiero que todo lugar al que llegue ya trate esa Sale como borrada, para no dudar de que el borrado funcionó ni actuar sobre un Stock o un Balance desactualizado. (GH-2155, parte de GH-2136. El problema principal es la confianza; el toque de más en la pantalla de una Sale que ya no existe es secundario. No se conoce ningún reclamo ni frecuencia: es un hueco que había dejado GH-2166).
- Cuando anulo o deshago una Sale, paso a otra cosa y la vuelvo a abrir antes de que la app haya respondido, quiero que la pantalla espere esa respuesta y después me muestre cómo terminó de verdad, para no confundir nunca mi propia acción con la de otra persona ni con una falla. (GH-2145, parte 3 de GH-2136. Completa los dos trabajos anteriores. Es confianza con una conexión lenta, no velocidad. No se conoce ningún reclamo ni frecuencia: es un límite que habían dejado las partes anteriores).
- Cuando estoy por anular una Sale que se pagó en el momento, entera o en parte, quiero ver qué pago se borra con ella, con su monto y su medio, para decidir si la anulo sabiendo qué registro de plata estoy borrando. (Parte 1 de GH-2133. Vale con o sin Customer).
- Cuando estoy por anular una Sale, porque la cargué por error o porque se cayó, quiero saber qué me va a deber su Customer, o qué le va a quedar a favor, una vez que ya no esté, para confirmar o echarme atrás sin sorpresas. (Parte 2 de GH-2133. Sirve al trabajo del Brief "so I know who owes me what and since when". Una Sale without a customer no tiene Balance, así que para ella nada cambia).

# Detalle de una Sale

![VentaDetalle](../assets/screens/VentaDetalle.webp)

(La imagen se vuelve a tomar después del merge de GH-1201, de GH-1279 parte 2 y de GH-1394. Hasta entonces puede mostrar el detalle de antes, con el chip de pago y sin la unidad en las líneas, y gana el texto).

El detalle de una Sale (`/sales/:id`, `web/src/screens/ventas/VentaDetalle.tsx`) muestra:
- a quién se le vendió y la fecha;
- el Payment state, como bloque de pago;
- cada Sale line, con su cantidad en la Unit de su Product;
- el Shipping charged, cuando lo hay;
- el total;
- la Note.

Desde ahí el Sale bill se comparte con Share, en la fila del título, o se copia con Copy, en su bloque. A una Sale without a customer se le puede asignar un Customer, una sola vez. La asignación va siempre a la Sale en la que se hizo, también si quedó en pausa sin conexión. Su respuesta, buena o mala, se ve solo en la pantalla desde la que se hizo: si quien vende ya se fue, no hay aviso ni cambio de pantalla, tampoco al volver a esa Sale, que muestra cómo quedó. Si mientras tanto esa Sale se está anulando o ya se anuló, su respuesta sigue además la regla de "Una asignación que responde durante o después del borrado". La Sale se anula con Void, siempre a través de su confirmación, que se arma con una lectura nueva de la Sale (ver "La confirmación de Void"). Void y Undo usan un mismo borrado, que termina aunque quien vende se vaya de la pantalla (ver "El borrado compartido").

El detalle no ofrece cobrar. Record payment se abre con "Collect" desde una fila de deudor de Customers o de Home, o desde la ficha del Customer, nunca desde una Sale.

Al detalle se llega, entre otros caminos, desde una fila de Sale de la cuenta de un Customer (parte 3 de GH-1948, ver "Abierta desde la cuenta de un Customer").

GH-1116 rediseñó el detalle en dos partes, según los dibujos `VentaDetalle.dc.html` y `VentaDetalleOscuro.dc.html`. La parte 1 construyó las dos tarjetas y la parte 2 (GH-1201) las conectó a la pantalla. GH-1279 parte 2 reemplazó el chip de pago del detalle por el bloque de pago en texto. GH-1394 agregó la abreviatura de la Unit a la cantidad de cada línea. La parte 2 de GH-1596 hizo que la confirmación de Void escriba lo que vuelve al Stock con una cifra por Unit. GH-2111 hizo que Void vuelva a leer la Sale antes de preguntar. La parte 1 de GH-2133 hizo que la confirmación de Void diga qué pago se borra con la Sale, y la parte 2, cómo queda el Balance del Customer. GH-2166 hizo que Void y Undo compartan un solo borrado. GH-2155 hizo que, después de un borrado que salió bien, toda pantalla de esa Sale lleve a Sales y ninguna primera carga anterior la vuelva a mostrar. GH-2145 hizo que una pantalla de esa Sale espere la respuesta del borrado antes de decir que ya no existe. La parte 2 de GH-2062 hizo que anular una Sale abierta desde la cuenta de un Customer vuelva a su ficha en lugar de ir a Sales, y la parte 3, que quien se fue antes de la respuesta reciba el aviso de que se borró y vea las cifras al día donde esté. Donde `sales.md` todavía describe el detalle de antes, gana esta definición: pasa en "En pantalla: Sale #N" y en "El botón" del Sale bill, que mencionan la fecha dd/mm bajo el título, el total arriba, la línea de resumen, los gramos y el precio "per gram", Assign customer en la fila de acciones y un solo botón Share o Copy, y en "La confirmación" de Void, que no menciona la línea del pago ni la del Balance.

## La pantalla, de arriba hacia abajo

Hay una sola disposición para todo ancho: en la computadora se ve la del teléfono, sin pulido dedicado (Phone first). La pantalla llama una sola vez a `useSaleBillShare`, arriba de todo y antes de los estados de error y de carga, con:
- `state`: cargando mientras no hay datos, y también mientras la pantalla deja la Sale después de un borrado que salió bien; si no, listo con `data.bill`;
- `refreshing`: mientras corre una asignación de Customer, o mientras se espera que el detalle leído de nuevo traiga el Customer asignado a esa misma Sale;
- `onCopied`: muestra el aviso "Bill copied".

1. **La fila del título**: un grupo (`role=group`) cuyo nombre es el h1 "Sale #N" (`sales:detail.title` seguido del Sale number). Contiene un botón redondo de solo ícono con el nombre accesible "Share" (`sales:detail.share`, regla del dueño D-8ecb8c1d).
   - Aparece solo donde el dispositivo puede compartir, mientras ningún Share falló en esta apertura y la Sale tiene Sale bill.
   - Queda deshabilitado y ocupado (`aria-busy`) mientras el Sale bill carga o se vuelve a leer.
   - Es el único Share de la pantalla.
   - El detalle no tiene un control de volver propio (ADR-0049): su camino de vuelta es la flecha del marco. Qué dice esa flecha está en "Abierta desde la cuenta de un Customer".
2. **El aviso "Sale saved" con Undo**: igual que antes, justo debajo de la fila del título. Es de su propia Sale: nunca se muestra en otra, aunque quien vende pase a otra Sale mientras el aviso está a la vista. Undo queda deshabilitado y atenuado mientras corre un borrado de esa Sale (ver "El borrado compartido").
3. **`SaleCustomerCard`**. Recibe una sola prop `payment`, `Pick<Sale,'payment_state'|'still_owed'|'paid'|'total'|'payment_method'>`, que le pasa `VentaDetalle.tsx`. Ya no muestra el chip de pago (`SalePaymentChip`), que sigue solo en la tarjeta de la lista de Sales y nunca vuelve al detalle. La tarjeta es una columna (`SaleCustomerCard.css`) y tiene:
   - la fila del Customer (`.sale-customer-card__who`), con el avatar con las iniciales del Customer, o el ícono de persona sin Customer, los dos decorativos;
   - el nombre como texto plano, nunca un link, o "No customer" (`sales:detail.customer.none`);
   - la fecha en el idioma que se muestra (`formatWeekdayDay`), con el día de la semana y el día, sin hora, sin canal y sin año;
   - el bloque de pago, descrito en "El bloque de pago";
   - "Assign customer", solo cuando la Sale no tiene Customer, debajo del texto de pago. Queda deshabilitado mientras el Sale bill se vuelve a leer, es decir, mientras corre una asignación o mientras se espera el Customer asignado, y también mientras corre un borrado de esa Sale (ver "El borrado compartido"). Es un cambio aceptado por el dueño: un estado que el dibujo no muestra. No lleva texto de motivo, responde al toque sin demora (`touch-action: manipulation`, solo dentro de la tarjeta) y nunca hay Collect.
4. **`SaleDetailCard`**, una región con nombre "Detail":
   - una fila (`listitem`) por Sale line, como "{cantidad con su unidad} × Product · precio" (por ejemplo "1,25 kg × Product · $5.000"), con la insignia de la Pricing rule cuando no es list y el total de la línea a la derecha. Mientras las líneas de dos filas de #1280 no lleguen, la línea es una sola fila con ese orden;
   - la cantidad es `formatQuantity(h, unit)` de `web/src/format/quantity.ts` (por ejemplo "1,25 kg ×", "3 u ×", "10 g ×"), con `h` de `hundredthsOfWire(line.quantity)` y la `unit` que trae la Sale line (la Unit actual de su Product, obligatoria en el tipo de la línea), más un espacio sin corte y la "×". Las líneas en gramos también llevan la abreviatura: no hay un caso especial para los gramos, y la abreviatura sale de la clave de copy de cada Unit, nunca de un literal. La unidad va en el mismo texto que la cifra, con el mismo peso, color y Tabular figures (`cifra-n`), nunca como pastilla ni como sufijo atenuado. Es el mismo texto que escribe el Sale bill para esa cantidad y esa Unit. Si la cantidad no se puede leer (`h` nulo, algo que `QuantityOut` no envía), la línea no dibuja ni la cantidad ni la "×" y conserva el resto;
   - la cantidad con su unidad, el precio y el total de la línea no se parten ni se achican: solo se acorta el nombre del Product, con puntos suspensivos. Un nombre corto deja el precio pegado a él. Cuando a un nombre largo le quedan menos de 8 caracteres, la línea pasa a dos filas: la cantidad y el nombre arriba, y abajo el precio, la insignia y el total a la derecha. Que el nombre se corte no coincide con la regla del dueño de que el nombre de un Product nunca se corta (ver "Pendiente");
   - el precio va en el Money format del Business, sin unidad ni "per gram". Al lado de "1,25 kg" puede leerse como el precio de una unidad del Product: es una lectura conocida, no un defecto. Escribir el precio por Unit queda para una parte posterior de GH-390;
   - "Shipping charged", solo cuando es mayor que 0;
   - "Total" en `cifra-xl`. Hasta 340 px de ancho toma el tamaño de `cifra-l`, y por debajo de 300 px el de `cifra-m`, para que a 320 px con el texto al 130 % no ensanche la página. Un Total de nueve dígitos todavía no entra a 320 px: es #1396, una pregunta de diseño para el dueño;
   - la Note como párrafo sin etiqueta, solo cuando no está en blanco.
5. **Los avisos y los errores**: "Customer assigned", "Bill copied", sin conexión y el error de asignar, como antes.
6. **El bloque del Sale bill** (`SaleBillButton`, presentacional, con las props `share` y `hasBill`): un grupo con el nombre "Sharing the bill" (`sales:bill.actionsName`), nunca "Sale bill". Su única acción es Copy, con ícono y texto, y nunca ofrece Share. Detalle en `sale-bill.md`.
7. **La fila de Void**: se ve igual que antes, salvo que se atenúa mientras corre un borrado de esa Sale (ver "El borrado compartido"), la última de la pantalla (ver `sales.md`, Void). La lectura antes de la pregunta y la confirmación se describen en "La confirmación de Void".

Ya no existen en el detalle:
- la línea de resumen (gramos · Customer · cómo se pagó), `summaryLine` y `paymentSummary`;
- la línea de gramos y el precio "per gram";
- la fecha dd/mm bajo el título;
- el bloque del total arriba de las líneas;
- el chip de pago;
- la cantidad de una línea sin su unidad;
- la cifra de gramos de la confirmación de Void, leída de `total_quantity` con `formatGrams` (parte 2 de GH-1596).

## Abierta desde la cuenta de un Customer

Parte 3 de GH-1948. Cada fila de Sale de la cuenta, en la ficha de un Customer, abre este detalle (`customers.md`). Se juzga primero en el celular; la computadora conserva la misma capacidad, sin pulido dedicado.

- **La flecha de volver**: si la Sale se abrió desde la cuenta de un Customer, vuelve a la ficha de ese Customer y lleva su nombre cuando la Sale cargada lo da; mientras no lo da, si está en blanco o si la Sale ya no existe, dice `‹ Sales`, aunque igual vuelve a la ficha. Abierta desde cualquier otro lugar, dice `‹ Sales`. Las flechas de las demás pantallas conservan sus palabras y su destino. La definición completa de la flecha está en [back-arrow.md](back-arrow.md).
- **Volver**, con la flecha o con el gesto del teléfono, es una sola acción: va siempre por el historial y deja a la vendedora en la misma ficha, con sus datos, en la misma posición o en la más cercana posible. La posición la maneja `ScrollSync` (ADR-0069); el detalle no agrega nada para eso.
- **Si la Sale ya no existe**, se ve la pantalla de siempre, con "Back to Sales" sin cambios; si lo descubre el toque en Void, o la respuesta de un borrado en la pantalla que lo empezó, se vuelve a la ficha con el aviso de siempre (ver "Anular una Sale abierta desde la cuenta"). En todos los casos, además, la lista de Sales queda marcada como desactualizada, sin volver a pedirla en el momento, y se descartan los datos guardados de la ficha y de su cuenta. Así, al volver, la ficha se lee de nuevo y nunca muestra la lista vieja con esa Sale; hasta que responde se ve su estado de carga, o el de falla. Hay una excepción: mientras un borrado de esa Sale todavía no respondió, nada de esto pasa, ni cambia la flecha (ver "Volver a una Sale que se está anulando o ya se anuló").
- **Anular** desde el detalle vuelve a la ficha del Customer, un paso atrás en el historial, salvo que quien vende ya se haya ido de la pantalla (ver "Anular una Sale abierta desde la cuenta").
- **Asignar un Customer** que descubre que la Sale ya no existe sigue llevando a Sales: no es una anulación.
- **Avisos flotantes en la ficha**: en el celular, todo aviso flotante, incluido el de sin conexión, queda por encima del botón fijo "New sale to {name}" de la ficha del Customer y no lo tapa.

### Anular una Sale abierta desde la cuenta

Partes 2 y 3 de GH-2062. Antes, anular llevaba a Sales, y para ver qué debía ahora el Customer había que buscarlo de nuevo en Customers. Si la pantalla se abrió desde la cuenta lo decide solo `accountEntry` (ver [back-arrow.md](back-arrow.md)). Una Sale abierta desde cualquier otro lugar se comporta como dice "El borrado compartido".

"La pantalla que lo empezó" y "una pantalla reabierta" son las de "El borrado compartido". En esta tabla, la pantalla reabierta es una abierta desde la cuenta; la reabierta desde la lista de Sales está en "Quien vende se fue antes de la respuesta".

| Situación | Qué ve quien vende |
|---|---|
| El borrado salió bien, en la pantalla que lo empezó | La ficha, un paso atrás, con "Sale deleted" flotando. Vale aunque la propia lectura de la pantalla hubiera fallado por otro motivo |
| La lectura antes de la pregunta descubre que la Sale ya no existe, o vuelve con otro Sale number | El mismo paso atrás, con el aviso flotante de siempre de que ya no está |
| El borrado descubre que la Sale ya no existía, en la pantalla que lo empezó | El mismo paso atrás, con el aviso flotante de siempre de que ya no está |
| Sin conexión u otra falla, en la lectura o en el borrado, en la pantalla que lo empezó | La pantalla queda, con los avisos de siempre. No se descarta nada y se puede probar de nuevo |
| El borrado sale bien con una pantalla reabierta a la vista | La pantalla de siempre de una Sale que ya no existe, con un solo "Sale deleted" flotando encima. No hay navegación ni un segundo Void |
| El borrado termina de otra forma con una pantalla reabierta a la vista | Lo mismo que en "Cómo termina": una falla no muestra aviso y las acciones vuelven a funcionar; si la Sale ya no existía, se vuelve a leer una sola vez y se ve la pantalla de siempre |
| Una pantalla a la que se llega después de que el borrado salió bien, por ejemplo con el gesto de avanzar | La pantalla de siempre de una Sale que ya no existe, sin otro aviso |
| Una pantalla reabierta cuya propia lectura falló por otro motivo, a la vista cuando el borrado sale bien | Sigue mostrando ese error, con un solo "Sale deleted" flotando encima |
| Una pantalla posterior cuya propia lectura falló por otro motivo | Sigue mostrando ese error, sin otro aviso |
| Quien vende se fue antes de la respuesta | Se queda donde está. Si salió bien, ve un solo "Sale deleted" ahí (ver "Quien vende se fue antes de la respuesta") |

- El paso atrás es exactamente una entrada del historial. Volver otra vez no lleva a la pantalla de la Sale anulada.
- Después del paso atrás, la ficha nunca muestra la fila de esa Sale ni las cifras de antes: sus datos guardados se descartan y se lee de nuevo. Mientras tanto puede verse su estado de carga. Vuelve a la misma posición o a la más cercana posible, como en "Volver".
- El Balance de la ficha es el que anunció la confirmación, si nada más cambió en la cuenta de ese Customer.
- Una pantalla reabierta o posterior puede mostrar el estado de carga mientras su propia lectura está en curso. Si conserva su error y el borrado salió bien, también descarta los datos guardados de la ficha y de su cuenta.
- Esos datos los descarta solo una pantalla de Sale, nunca el borrado por su cuenta.
- Cada confirmación manda un solo borrado, da como máximo un paso atrás y tiene como máximo un aviso, también con dos toques seguidos o con la pantalla reabierta.
- Ningún texto es nuevo, y las oraciones de Undo nunca se usan acá.
- El aviso flotante de que se borró, o de que ya no estaba, dura 2,5 segundos y no tiene botón.
- El mensaje flotante de un borrado (`saleDeletion`) tiene también los resultados sin conexión y falla, que todavía ninguna pantalla muestra: son para borrar una Sale desde su fila de la cuenta, en una tarea posterior. Esos dos duran 5 segundos y un aviso posterior no los reemplaza.

### Quien vende se fue antes de la respuesta

Parte 3 de GH-2062. Vale para un Void mandado desde una Sale abierta desde la cuenta de un Customer, cuando la pantalla que lo empezó ya se cerró y la respuesta llega después.

| Respuesta tardía | Aviso | Pantalla |
|---|---|---|
| Se borró | Un solo "Sale deleted", donde esté quien vende | Ninguna navegación; lo que está a la vista se pone al día |
| La Sale ya no existía | Ninguno | Ninguna navegación; lo que está a la vista se pone al día |
| Sin conexión u otra falla | Ninguno | Ninguna navegación; esa respuesta no vuelve a leer nada |

- **Qué se pone al día**: lo mismo que después de cualquier borrado que salió bien y, además, Home, Analysis y la vista previa de Record payment que estén a la vista, aunque ya hubieran cargado. No se vuelven a leer los formularios de una Sale o de un Customer que se están completando, Settings ni el Onboarding, y esta puesta al día nunca pide la Sale borrada.
- **La ficha del Customer a la vista** queda en pantalla: la fila de esa Sale se va y las cifras cambian en el lugar, sin estado de carga. Hasta que llega la respuesta puede mostrar todavía esa Sale.
- **Record payment abierto**: qué pasa cuando el Balance baja y el monto queda por encima está en [payments.md](payments.md), "La Sheet".
- **Quién decide el aviso**: la pantalla que mandó el borrado, nunca la que está a la vista.
- **Quién decide la navegación**: la pantalla a la vista, según desde dónde se abrió. Si es esa misma Sale reabierta desde la lista de Sales y el borrado salió bien, va a Sales como siempre, y el aviso sigue a la vista ahí. Si se reabrió desde la cuenta, no navega y vale la tabla de "Anular una Sale abierta desde la cuenta".
- **Un solo aviso**: hay como máximo un "Sale deleted" por borrado, en cualquier combinación de pantallas y de momentos, también si la respuesta llega justo cuando quien vende se está yendo. Una pantalla que se abre después, o a la que se vuelve, no lo anuncia de nuevo.
- **Si hay otro aviso que no se puede reemplazar** (uno con botón, o el de un borrado o un Undo que falló), "Sale deleted" espera su turno, según las reglas de siempre de los avisos.
- **Si el borrado salió bien pero falla una de esas lecturas**, la pantalla se comporta como siempre que falla una lectura nueva y puede seguir mostrando las cifras de antes. "Sale deleted" sigue siendo cierto.

## El bloque de pago

El bloque muestra el mismo Payment state y las mismas cifras que el chip de la tarjeta en la lista de Sales, de otra forma, y nunca los vuelve a calcular. Todo sale de `paymentBlockView`, `paymentBlockText` y `paymentBarStyle` en `salePayment.ts`, la única fuente de las oraciones de Payment state del bloque (payment-state.md). Esas funciones nunca llaman a `paymentView` ni a `paymentText` y no usan las claves `sales:card.payment.*`.

La cifra cubierta es el `paid` de la API, tal como llega: lo que el Settlement ya cubrió de esta Sale, primero la deuda más antigua. Nunca es lo que el Customer entregó por esta Sale. El front nunca la calcula ni resta `still_owed` del total.

El orden de lectura de cada variante sale del orden del DOM, nunca de `order` de CSS:

- **Sin pagar**: primero el bloque `.sale-payment-block`, con la cifra de lo que falta en su propio elemento sin cortes de línea (`--deuda`) y después la oración "owed · nothing covered yet" (`--tinta2`). No hay barra. Después, la fila del avatar con el nombre y la fecha.
- **Pagada en parte**: el mismo bloque, con la oración "still owed · {paid} covered" y la cifra cubierta en su propio elemento sin cortes de línea. La oración nunca nombra el medio de pago, porque `paid` es lo que cubrió el Settlement y puede no haber llegado por ese medio (decisión del dueño en GH-1279 parte 2). Después, la barra y, al final, la fila del avatar. La barra es una pista fina de 6 px en `--linea`, `aria-hidden` y sin texto. Su relleno, en `--acento`, es `min(100%, calc(var(--paid) / var(--total) * 100%))`. `--paid` y `--total` se declaran y se fijan solo en `paymentBarStyle`, así que el front no calcula ninguna proporción.
- **Pagada**: primero la fila del avatar. Después, un check decorativo `aria-hidden` en `--tinta2` y la oración "Paid · {method}", o "Paid" cuando no hay Payment method, en `--tinta2`, sin fondo ni pastilla. El nombre del medio va en su propio elemento, el único con `overflow-wrap: anywhere`. El check no es el Attention icon, porque una Sale pagada no pide ninguna acción ni informa ninguna falla.
- **Desconocido**: primero la fila del avatar. Después, el Attention icon y "Payment can't be shown", la misma oración que el chip de la lista (las dos cambian juntas en el barrido de contracciones). No hay cifra ni barra, y nunca un $0. Para revisar la cuenta, la vendedora vuelve atrás, abre Customers y abre la cuenta del Customer: el detalle no tiene un link a la cuenta. Si abrió la Sale desde esa cuenta, volver ya la deja ahí.
- **Sin Customer**: siempre es el caso de pagada. Muestra "No customer", la línea de pagada y, debajo, "Assign customer". No hay Collect.

En pantalla:
- `.sale-payment-block` es `container-type: inline-size` y recibe `--figure-ch` de `figureChOf(format)` (`screens/clientes/figureCh.ts`). Después de dibujarla, nada mide la cifra.
- La cifra usa `font-size: clamp(12px, calc(100cqi / (var(--figure-ch) * 0.6)), 38px)`, `white-space: nowrap`, Tabular figures y peso 600.
- Nunca se parte, nunca lleva puntos suspensivos y nunca baja de 12 px. El peor caso, `ABCD 999.999.999,99` (18 caracteres), ocupa 129,6 px a 12 px. Medido en la build a 246 px CSS (320 px al 130 %): el ancho interno del bloque es 164 px, y en Geist 600 con Tabular figures la cifra más ancha ocupa alrededor de 0,58 de 18 × el tamaño, así que el coeficiente 0,6 se mantiene. Si no entrara, el trabajo se detiene, se informa el ancho y el coeficiente medidos, y decide el dueño. No hay un plan alternativo escrito de antemano.
- Las oraciones del bloque y de la línea de pago van a 14 px, el tamaño del rótulo: a ese tamaño la cifra cubierta `ABCD 999.999.999,99` ocupa unos 146 px y entra en los 164 px del bloque, mientras que a 16 px se saldría.
- Ningún texto lleva fondo ni forma de pastilla.
- Cada regla nueva tiene su entrada en `colorCensus.ts`, que nombra la palabra que lleva su significado. Las entradas del chip siguen.
- Contraste sobre `--superficie`: `--deuda` 5,35 en claro y 7,79 en oscuro, `--tinta2` 6,23 y 6,79, `--acento` 6,46 y 7,75.

La computadora muestra el mismo bloque en el mismo orden, sin pulido dedicado. Solo se comprueba que no se rompa, y el tope de 38 px mantiene la cifra razonable en una columna ancha.

Cada variante tiene su WalkState en `web/src/mobile-standard/statesSales.ts`, con `offendersAs: 'VentaDetalle'` y sin entradas de infractores nuevas:
- desde el seed: pagada en parte y la Sale without a customer;
- desde los cuerpos de `ReadStub` de un solo builder tipado (`detailWith`, verificado con `satisfies readonly SaleDetail[]` en `states.test.ts`): sin pagar, pagada con medio, pagada en parte con un medio de 60 caracteres, pagada sin medio, desconocida, y pagada en parte con el Money format `ABCD` con 2 decimales;
- `sale/lines-units-long`: tres líneas, una en kilogramos con un nombre de 60 caracteres, "1.234,5 kg" y montos de nueve dígitos, una en unidades y una en gramos.
- Por decisión del dueño, el Total, lo que falta y lo cubierto de esos cuerpos tienen como máximo siete dígitos, para que el Total de 54 px del detalle entre a 320 px (#1396). Las líneas de `sale/lines-units-long` sí llevan montos de nueve dígitos, y su Total tiene siete. El cuerpo `ABCD` no dibuja ninguna Sale line, porque la fila de línea no entra con un símbolo de cuatro letras y decimales a 246 px.
- Desde la parte 2 de GH-1596, `StubSaleDetail` y sus dos stubs ya no llevan `total_quantity`; `total_quantity_by_unit` sigue obligatorio.

La confirmación de Void con textos largos tiene su propio estado, `VentaConfirmarAnularLargo`, descrito en "La línea del Balance".

`web/e2e/saleDetailFigure.spec.ts`, en el proyecto `mobile`, comprueba a 320, 375, 430 y 246 px, en claro y en oscuro, que cada cifra sin cortes del bloque queda en una sola línea dentro del bloque, con Geist cargada, y que la cifra de lo que falta no baja de 12 px.

## La confirmación de Void

![EstadosConfirmar](../assets/screens/EstadosConfirmar.webp)

(La imagen puede mostrar todavía la pregunta de antes, con la cifra en gramos y sin las líneas del pago y del Balance; gana el texto).

Void nunca anula de un toque: primero vuelve a leer la Sale y, si sigue siendo la misma, abre una confirmación, el `ConfirmDialog` compartido de siempre (ver `sales.md`, Void, criterios 66 a 68, y `confirmation.md`). Desde la parte 2 de GH-1596 la pregunta dice lo que vuelve al Stock en la Unit propia de cada Product, y nunca suma Units distintas (glosario: Stock, Unit). Desde GH-2133, debajo de la pregunta también dice qué pago se borra con la Sale (parte 1) y cómo queda el Balance del Customer (parte 2).

La confirmación se lee en este orden:
1. la pregunta;
2. la línea del pago, cuando corresponde;
3. la línea del Balance, cuando corresponde;
4. "This can't be undone."

La pregunta y sus líneas viven en un solo componente, `web/src/sales/VoidSaleConfirm.tsx`, que una tarea posterior va a usar también en la cuenta del Customer. Recibe la Sale recién leída, qué hacer con cada respuesta y a qué elemento devolver el foco. No hace ningún pedido ni sabe cómo se borra una Sale: la lectura, el borrado y el chequeo de que no haya un borrado en curso son de quien la dibuja; en el detalle, de `useVoidSale` (ver "El borrado compartido").

### La lectura antes de la pregunta (GH-2111)

Cada toque en Void vuelve a pedir la Sale, y la pregunta se arma entera con esa respuesta, nunca con la copia que ya tenía la pantalla. La lectura vive en `web/src/sales/useVoidSale.ts`, con su propia clave de caché (`keys.voidRead`), separada de la del detalle: por eso una lectura que falla nunca reemplaza la pantalla por un error, y tampoco actualiza lo que se ve detrás de la pregunta.

- Un toque hace una sola lectura y abre como máximo una pregunta. Los toques de más mientras lee, con la pregunta abierta o mientras corre un borrado de esa Sale (el de Undo incluido) no hacen nada.
- Mientras lee, el botón se ve igual y lleva solo `aria-busy`. Nunca usa el `disabled` nativo, porque al cerrar la pregunta el foco vuelve a él.
- Ningún dato de la Sale va a un log ni a una dirección.

Cómo puede terminar la lectura:

| Resultado | Qué ve quien vende |
|---|---|
| La Sale se leyó | La pregunta, con las cifras recién leídas |
| La Sale ya no existe, o vuelve con otro Sale number | Ninguna pregunta: va a Sales, o un paso atrás a la ficha del Customer si la Sale se abrió desde su cuenta, con el aviso de siempre de que ya no está y la lista al día. Volver no lleva de nuevo a esa pantalla |
| Sin conexión | Ninguna pregunta: la pantalla queda, con el Offline notice |
| Cualquier otra falla | Ninguna pregunta: la pantalla queda, con el error genérico |
| La Session terminó | Lo de siempre en toda la app, sin aviso ni navegación propios de esta pantalla |

El aviso de la lectura (Offline notice o error genérico) va justo debajo de Void, así que al aparecer nunca mueve el botón; el de un borrado que falla sigue debajo del título.

Una lectura que falla no borra nada. Un toque nuevo saca el aviso anterior, sea de la lectura o de un borrado que falló, y lee de nuevo; el de una asignación de Customer que falló queda. Sin conexión no queda nada en espera, y nada corre solo cuando la conexión vuelve.

**Lo que descarta la pregunta.** Si después de tocar Void quien vende hace otra cosa, la pregunta pendiente o abierta se descarta para siempre:
- tocar Undo, que sigue siendo un solo toque, sin pregunta y sin lectura extra; si Undo falla, la pregunta sigue descartada;
- abrir "Assign customer", aunque se cierre sin elegir a nadie;
- salir de la pantalla.

Una lectura descartada no muestra nada ni lleva a ningún lado, termine como termine, y el próximo toque en Void lee de nuevo. Share y Copy no descartan la pregunta. El borrado de una Sale nunca descarta la lectura de otra.

**Límites aceptados:**
- con una conexión lenta, nada cambia en pantalla entre el toque y la pregunta o el aviso: no hay texto de carga ni spinner. La lectura no tiene un límite de tiempo propio, y salir de la pantalla la descarta;
- las cifras son una foto del momento de la lectura: un cambio posterior, con la pregunta abierta, no la actualiza;
- un aviso que se saca no deja su lugar vacío: al tocar Void después de un borrado que falló, el botón puede subir, y al sacar el aviso de la lectura puede correrse una pantalla desplazada hasta el final. El toque ya quedó registrado;
- la pantalla no se desplaza hasta el aviso: en una Sale larga, el aviso debajo de Void puede quedar fuera de la vista;
- si también falló sin conexión "Assign customer", pueden verse dos Offline notice iguales.

### La pregunta

- La pregunta nunca lee `total_quantity` ni `formatGrams`; ese campo ya no existe en el tipo `SaleDetail` de `web/src/api/sales.ts`. Lee `total_quantity_by_unit`, que sigue obligatorio en el tipo; los fixtures JSON del detalle no cambiaron.
- `stockBackText(value: unknown): string | null`, privada del módulo de `VoidSaleConfirm.tsx` desde la parte 1 de GH-2133, devuelve null salvo que `value` sea una lista en la que cada entrada es un objeto no nulo con una `quantity` de tipo número y una `unit` que es una de las siete claves de Unit. El chequeo de la clave es `isUnit` de `web/src/domain/units.ts`, la única fuente; las siete claves nunca se vuelven a tipear y no se exportó nada nuevo. Nunca lanza un error.
- Cuando el chequeo pasa, devuelve `formatQuantityByUnit(entries)` de `web/src/format/quantity.ts`, sin aserción de tipo: el orden del servidor, unidas con el " · " del propio formateador, nunca sumadas. El formateador salta las entradas en 0 (con [0 kg, 2 g] se lee solo "2 g") y devuelve null ante una cifra que no es un número exacto de centésimos. `formatQuantityByUnit` no cambió, porque lo usa la lista de Sales (#1345).
- Con una cifra legible, la pregunta es `SALES_TEXT.deleteSaleConfirm(money, day, quantity)`: "Delete the sale of $X from dd/mm? {quantity} go back to stock." Por ejemplo "1,5 kg go back to stock.", "5 u go back to stock.", "2 g go back to stock." (con espacio sin corte entre cifra y abreviatura) y, con varias Units, "1,5 kg · 3 u go back to stock.". El tercer parámetro de `deleteSaleConfirm` se llama `quantity`.
- Cuando el resultado es null o vacío, la pregunta es `SALES_TEXT.deleteSaleConfirmNoQuantity(money, day)`: "Delete the sale of $X from dd/mm? Its stock goes back.", sin ninguna cifra. Pasa con una lista vacía, una lista de solo ceros, una cifra ilegible (1.234), una cantidad mandada como texto, el campo faltante, una Unit que no es una de las siete (sola o junto a una legible), una entrada nula o un valor que no es una lista.
- "This can't be undone", "Yes, void" y "No, keep it" no cambian, ni su orden dibujado. "Yes, void" está siempre habilitado: el Stock vuelve se muestre o no la cifra. No es un mapeador que rechaza: la pantalla nunca falla ni muestra un error por la cifra.
- "No, keep it" cierra la confirmación sin tocar la Sale, y el foco vuelve a Void. "Yes, void" la cierra en el momento y manda el borrado (ver "El borrado compartido").
- En el teléfono, una pregunta larga con varias Units se parte dentro de la tarjeta, que crece en alto; el espacio sin corte mantiene cada cifra entera con su abreviatura.
- Lo cubren los tests de Testing Library de `VentaDetalle.test.tsx`, a través de la pantalla con la API falsa en `fetch`, y un guard en `web/src/architecture/quantityImports.test.ts` que lee el código de `VentaDetalle.tsx` y, desde la parte 1 de GH-2133, también el de `VoidSaleConfirm.tsx`; comprueba que encontró los dos y exige que no importen cantidades del módulo de dinero ni contengan `formatGrams` ni `total_quantity`. En los e2e, la confirmación en gramos se busca con la constante `NBSP` de `web/e2e/helpers/text.ts` (`sales.spec.ts`, `payments.spec.ts`).

### La línea del pago (parte 1 de GH-2133)

Anular una Sale borra también su On-the-spot payment. La confirmación lo dice en una línea propia, debajo de la pregunta y antes de la línea del Balance: "Its payment of {monto} ({medio}) is deleted too." (`sales:detail.confirm.paymentDeleted`). Por ejemplo, "Its payment of $ 5.000 (Cash) is deleted too."

- El monto y el medio salen solo de `void_effect.on_the_spot` (`void-effect.md`), en la Sale recién leída, nunca de la copia que ya tenía la pantalla. Es lo que se pagó en el momento, también cuando fue parcial, y nunca el total de la Sale. El front no calcula nada, y el monto va en el Money format del Business.
- Aparece con o sin Customer.
- Una Sale sin On-the-spot payment no tiene la línea, aunque Payments posteriores la hayan cubierto: esos no se borran.
- El pago es legible solo si el monto es un número finito, mayor que 0 y que no se muestra como cero, y el medio es un texto que no está en blanco. Un número mandado como texto no es legible. Todo se comprueba antes de darle formato, porque el formateador de dinero falla ante un valor que no es un número decimal.
- Si el pago no es legible, o `void_effect` falta, se saca solo esa línea: nunca un $0, un renglón vacío ni un error, y "Yes, void" sigue habilitado.
- Las líneas son texto común en el `detail` de `ConfirmDialog`, que acepta un texto o una lista de textos, uno por renglón. Nunca van en `attention`, que lleva ícono.
- Un nombre largo de medio se parte dentro de la confirmación, en el teléfono y en la computadora. En la computadora la regla vale solo para esta confirmación.
- No agrega ningún toque, paso ni decisión.

Antes de esta línea, quien vende tenía que leer el pago en la pantalla y saber por su cuenta que se borraba con la Sale. Es una suposición a partir de las definiciones, no algo observado.

### La línea del Balance (parte 2 de GH-2133)

La confirmación dice cómo queda el Balance del Customer sin la Sale, en una línea propia, después de la línea del pago y antes de "This can't be undone." La oración sale de la situación (`standing`) que manda la API:

| `standing` | Línea | Clave |
|---|---|---|
| `owes` | "{customer} will owe you {monto}." | `sales:detail.confirm.willOwe` |
| `credit` | "{customer} will have a credit of {monto}." | `sales:detail.confirm.willHaveCredit` |
| `settled` | "{customer} will owe you nothing." | `sales:detail.confirm.willOweNothing` |

- La cifra y la situación salen solo de `void_effect.balance_after` (`void-effect.md`), en la Sale recién leída. El front no calcula ninguna de las dos.
- La oración se elige por `standing`, nunca por el signo de la cifra. El monto de un Credit se muestra en positivo, y todo monto va en el Money format del Business.
- Aparece en toda Sale con Customer, también cuando el Balance no cambia: que quede igual también es una respuesta.
- Una Sale without a customer no la tiene, aunque llegue una cifra, y conserva su línea del pago.
- Es texto común en el `detail` de `ConfirmDialog`, como la línea del pago, y nunca va en `attention`.
- Un nombre largo de Customer se parte en renglones, también a 320 px. Ningún nombre ni monto se corta.
- No agrega ningún toque, paso ni decisión.

**Cuándo no hay línea del Balance:**
- la Sale no tiene Customer;
- `void_effect` o `balance_after` falta, es null o no se puede leer; un número mandado como texto no es legible;
- la situación no es una de las tres;
- el nombre del Customer está en blanco o no se puede leer;
- con `owes` o `credit`, el monto no es un número finito o se mostraría como cero; "will owe you nothing" nunca lo reemplaza;
- con `settled`, la cifra no es un número finito, aunque la oración no la muestre.

Todo se comprueba antes de darle formato. Cuando la línea no va, no queda un $0, un renglón vacío ni un error, y "Yes, void" sigue habilitado. Las líneas del pago y del Balance son independientes: que falte una nunca saca la otra.

El Mobile check recorre la confirmación con textos largos en el estado `VentaConfirmarAnularLargo` (`web/src/mobile-standard/statesSales.ts`), sin `offendersAs` ni entradas de infractores: un nombre de Customer de 60 caracteres sin espacios, un medio de 60 caracteres y cifras de nueve dígitos solo en `void_effect`. El total de esa Sale es chico, porque un Total de nueve dígitos en la pantalla de atrás todavía no entra a 320 px (#1396).

Antes de esta línea, quien vende anulaba y después miraba la cuenta del Customer, o abría antes la cuenta y sacaba el resultado de memoria. Es una suposición a partir de cómo funciona el producto, no algo observado.

### Estados

- **Cargando**: por ahora sigue el estado de carga compartido de antes, con el título vacío, `Loading` y el bloque con Copy deshabilitado y ocupado. Nada se puede tocar, y no aparece ningún dígito ni símbolo de moneda. El estado de carga con la forma de la pantalla cargada llega con #1265.
- **Una Sale que ya no existe** y los **errores de carga**: se ven como siempre (accounts.md). Si la Sale desapareció con la pantalla ya abierta, el toque en Void lo descubre (ver "La lectura antes de la pregunta"). Una Sale que quien vende borró desde su propia pantalla lleva a Sales mientras la app conserva sus datos, salvo la abierta desde la cuenta de un Customer, y mientras ese borrado no respondió la Sale sigue a la vista (ver "El borrado compartido"). Lo que cambia al volver cuando la Sale se abrió desde la cuenta está en "Abierta desde la cuenta de un Customer".
- **Unidad cambiada después de la Sale**: la línea muestra la Unit actual del Product, tal como la traen las lecturas de Sales. Es una fricción aceptada.
- **Cifra de Void ilegible**: la confirmación muestra "Its stock goes back." y se puede anular igual.
- **Pago ilegible al anular**: la confirmación no muestra la línea del pago y se puede anular igual.
- **Balance ilegible al anular**: la confirmación no muestra la línea del Balance y se puede anular igual.

### Diferencias con el dibujo aceptadas por el dueño (de #1116, publicadas el 2026-11-27)

1. No hay chip Delivered, porque no existe un estado de entrega.
2. No hay filas de promoción hasta que GH-318 agregue las applied promotions.
3. No hay Edit sale (#561), ni botones por canal, ni recibo en imagen (#1056). Quedan Share y Copy en texto plano.
4. Por ahora, en la computadora se ve la disposición del teléfono.
5. Solo la flecha de volver del marco, y la línea de fecha sin hora ni canal.

También aceptado: Assign customer deshabilitado mientras se vuelve a leer el Sale bill. Share aparece una sola vez.

GH-1279 parte 2 toma el texto del pedido del dueño como el diseño del bloque de pago. Una diferencia con un dibujo aprobado que el dueño leería o haría distinto se registra para que la decida el dueño; ningún rol la absorbe.

### Diferencias con el dibujo que decide el dueño (GH-1279 parte 2)

1. **Orden de la Sale sin pagar**: el dibujo aprobado `VentaDetalleImpagaOscuro` (#1276) pone primero la fila del nombre y la fecha, y la cifra después. La pantalla pone primero la cifra de lo que falta.
2. **Color del check de pagada**: el dibujo aprobado `VentaDetallePagaOscuro` traza el check en `--acento`, y la pantalla lo dibuja en `--tinta2`. El significado lo lleva la oración, no el color.
3. **Sin dibujo**: la pagada en parte y la desconocida no tienen dibujo aprobado. Se construyeron con el mismo estilo más una línea.
4. **Pastilla del dibujo viejo**: el dibujo `VentaDetalle` de master muestra una pastilla para la pagada sin Customer. La pantalla usa una oración, según la regla del dueño de no usar pastillas, igual que el `VentaDetalle` aprobado de #1276.

### Diferencia con el dibujo aceptada por el dueño (GH-1394)

1. **Cantidad con unidad**: el dibujo aprobado `VentaDetalle.dc.html` muestra la cantidad como un número seguido de " ×" ("10 ×") para todos los Products. La pantalla muestra la abreviatura de la Unit en cada línea, gramos incluidos ("10 g ×", "1,25 kg ×", "3 u ×"). Decidido por el dueño el 2026-12-12 (hora de Argentina, Departure #1: accept). El texto escrito gana sobre el dibujo, y `VentaDetalle.webp` se vuelve a tomar más adelante (ver "Pendiente").

### Diferencia con el dibujo aceptada por el dueño (parte 2 de GH-1596)

1. **Confirmación de Void sin cifra**: el dibujo aprobado `EstadosConfirmar` ("Antes de borrar", `docs/product/design-system/pantallas/Estados.dc.html`) siempre muestra la cifra de gramos que vuelven al Stock. Cuando no se puede leer ninguna cantidad, la pantalla dice "Delete the sale of $X from dd/mm? Its stock goes back.", sin cifra, con "Yes, void" habilitado. Decidido por el dueño el 2026-12-16 (Drawing 1: accept).

No son diferencias: una Sale en gramos se lee como en el dibujo ("2 g go back to stock."); escribir cada cifra en su Unit aplica la regla escrita del glosario, que gana sobre el dibujo; y una Sale con varias Units, que el dibujo no muestra, escribe una cifra por Unit unidas con " · ", el separador que la app ya usa para cifras por Unit (lista de Sales, marcas de Analysis). El separador y el orden del servidor son una decisión de PM, no del dueño, que el dueño puede revisar.

### Diferencia con el dibujo aceptada por el dueño (GH-2133)

1. **Líneas del pago y del Balance en la confirmación de Void**: el dibujo aprobado "Antes de borrar" (`Estados.dc.html`) no las muestra. La pantalla las agrega como líneas de texto, sin ícono, énfasis, color ni bloque aparte. Aceptado por el dueño el 2026-12-25.

## El borrado compartido

GH-2166, GH-2155 y GH-2145, las tres partes de GH-2136. "Void", después de "Yes, void", y "Undo", de un toque y sin pregunta, usan un solo borrado, que sigue hasta su respuesta aunque quien vende se vaya de la pantalla. Vive en `web/src/sales/useVoidSale.ts`, con la clave `keys.saleDeletion()`, y es el único camino para borrar una Sale desde su pantalla, siempre con `DELETE /api/sales/{id}`. El Undo del aviso de New sale (`useUndoSale`) tiene el suyo y no cambia.

"Esa Sale" es siempre el mismo id con el mismo Sale number. "La pantalla que lo empezó" es esa misma apertura, todavía a la vista y en la misma entrada del historial. Cualquier otra apertura es una pantalla reabierta, también una página más vieja de esa Sale a la que se llega al volver.

**Abierta desde la cuenta de un Customer** (partes 2 y 3 de GH-2062): el borrado es el mismo, pero la pantalla nunca lleva a Sales por él. Donde esta sección dice que una pantalla va a Sales, para una abierta desde la cuenta vale la tabla de "Anular una Sale abierta desde la cuenta". Si quien vende se fue antes de la respuesta, vale "Quien vende se fue antes de la respuesta".

### Mientras corre

Toda pantalla de esa Sale, también una reabierta, muestra "Void", "Undo" y "Assign customer" atenuados, y ninguno responde. No hay texto nuevo y nada cambia de tamaño ni de lugar.

- "Void" lleva `aria-busy` y `aria-disabled="true"`, nunca el `disabled` nativo: conserva el foco.
- "Undo" y "Assign customer" quedan deshabilitados.
- Share y Copy funcionan. La excepción es la espera de siempre de un Customer recién asignado: si la lectura que tenía que traerlo descubre que la Sale ya no existe, quedan ocupados hasta que el borrado responde.
- Que "Void" también se atenúe es decisión del dueño en GH-2136. Ningún dibujo aprobado muestra este estado.
- "Yes, void" cierra la pregunta en el momento.
- Desde la pantalla de la Sale nunca hay un segundo borrado a la vez, ni con dos toques seguidos, ni con la otra acción, ni desde una pantalla reabierta.
- Si un borrado está corriendo o ya terminó se lee solo de la caché de mutaciones, nunca del estado de la pantalla.
- Si la propia lectura de la pantalla descubre que la Sale ya no existe, la pantalla espera la respuesta del borrado (ver "Volver a una Sale que se está anulando o ya se anuló").

### Cómo termina

La tabla vale para una Sale abierta desde cualquier lugar que no sea la cuenta de un Customer. Para una abierta desde la cuenta, las filas que llevan a Sales las reemplaza "Anular una Sale abierta desde la cuenta", y la fila "Quien vende se fue", "Quien vende se fue antes de la respuesta"; las demás valen igual.

| Situación | Qué ve quien vende |
|---|---|
| Salió bien, en una pantalla de esa Sale que lo vio correr | Sales, en lugar de esa entrada del historial, con un solo aviso: "Sale deleted" después de "Void", "Sale deleted · its stock goes back" después de "Undo" |
| Salió bien, en una pantalla de esa Sale que no lo vio correr, como una página más vieja a la que se vuelve | El estado de carga y después Sales, en lugar de esa entrada del historial, sin ningún aviso y sin pasar por la pantalla de una Sale que ya no existe |
| La Sale ya no existía, en la pantalla que lo empezó | Sales, con el aviso de siempre de que ya no está |
| La Sale ya no existía, en una pantalla reabierta | La pantalla vuelve a leer la Sale por su cuenta, una sola vez, y muestra la pantalla de siempre de una Sale que ya no existe |
| Sin conexión u otra falla, en la pantalla que lo empezó | La pantalla queda, con el Offline notice o el error genérico debajo del título |
| Sin conexión u otra falla, en una pantalla reabierta | La pantalla queda, sin aviso, y las dos acciones vuelven a funcionar |
| Cualquier falla, cuando la propia lectura de la pantalla ya había descubierto que la Sale no existe | Lo de siempre para una Sale que ya no existe |
| La Session terminó | Lo de siempre en toda la app, nada propio de esta pantalla |
| Quien vende se fue | Ninguna navegación ni aviso donde esté. Si salió bien, una lista de Sales a la vista deja de mostrar esa Sale, y volver a una pantalla de esa Sale lleva a Sales, sin aviso |
| Otra Sale con el mismo id y otro Sale number | Se abre normalmente y se puede anular como siempre |

- Cuando sale bien, toda pantalla de esa Sale que no se abrió desde la cuenta muestra el estado de carga hasta irse a Sales. Se va cuando su propia lectura de la Sale deja de estar en curso; una lectura en pausa no la retiene. La que se abrió desde la cuenta y empezó el borrado vuelve a la ficha en el momento, sin esperar esa lectura.
- Si la propia lectura de la pantalla falló por otro motivo que no sea que la Sale ya no existe, sin conexión incluido, la pantalla no se va a Sales y sigue mostrando ese error. Vale también para una página más vieja. La excepción es la pantalla abierta desde la cuenta que empezó el borrado: vuelve a la ficha igual.
- Un borrado que salió bien da como máximo un aviso, aunque más de una pantalla lo haya visto correr.
- Cuando sale bien, las cifras de Customers y de Stock se vuelven a leer, y la Sale borrada no se vuelve a pedir.
- Después de una falla, "Void" y "Assign customer" vuelven a funcionar, y "Undo" también, si su aviso todavía está a la vista.
- El aviso de una falla se muestra solo en su propia Sale. Si quien vende dejó la entrada del historial donde empezó el borrado, la falla no muestra nada, aunque después vuelva.
- Sin conexión, el borrado falla en el momento y no se manda nada cuando la conexión vuelve.
- Salir de la pantalla descarta una lectura pendiente o una pregunta abierta, nunca un borrado ya enviado.
- La computadora se comporta igual, sin trabajo propio.

### Volver a una Sale que se está anulando o ya se anuló

GH-2145. Quien anula o deshace una Sale, se va y la vuelve a abrir antes de que la app responda ve solo lo que es cierto sobre ese borrado. Decirle que la Sale ya no existe antes de la respuesta sería verdad, pero sin la causa: no podría distinguir su propia acción de la de otra persona ni de una falla.

**Mientras el borrado no respondió**, en toda pantalla de esa Sale, también en la que lo empezó:

| Situación | Qué ve quien vende |
|---|---|
| La propia lectura de la pantalla descubre que la Sale ya no existe | La Sale sigue a la vista, sin la pantalla de una Sale que ya no existe y sin aviso. La flecha de volver dice lo mismo, y se conservan los datos guardados de la ficha del Customer y de su cuenta |
| La propia lectura falla sin conexión o por otro motivo | Ese error, como siempre |

**Cuando responde**, vale la tabla de "Cómo termina" o, abierta desde la cuenta, la de "Anular una Sale abierta desde la cuenta". Además:
- la pantalla que lo empezó no vuelve a pedir la Sale cuando la respuesta es que ya no existía: ya lleva a Sales, o a la ficha del Customer, con su aviso;
- una pantalla reabierta cuya propia lectura ya había dicho que la Sale no existe tampoco la vuelve a pedir;
- un borrado que falló antes de volver a abrir la Sale no retiene, no avisa ni vuelve a leer nada en la pantalla nueva.

### Una asignación que responde durante o después del borrado

GH-2145. Una asignación de Customer puede seguir en camino cuando se anula la Sale. Si hay un borrado de esa Sale se mira en el momento en que la asignación responde, con el id y el Sale number de cuando se eligió el Customer.

- **El borrado todavía no respondió**: si la asignación responde que la Sale o el Customer ya no existe, no hay aviso, mensaje de falla ni cambio de pantalla. Cualquier otra respuesta se comporta como siempre, porque el borrado todavía puede fallar.
- **El borrado salió bien**: ninguna respuesta de la asignación, buena o mala, muestra un aviso, deja la pantalla esperando, lleva a otro lado ni vuelve a pedir la Sale borrada. La lista de Sales solo queda marcada como desactualizada.
- **El borrado falló**: la asignación se comporta como siempre.

### Las lecturas que empezaron antes del borrado (GH-2155)

Una pantalla abierta que todavía espera su primera carga cuando el borrado sale bien puede estar por recibir una respuesta de antes, con la Sale borrada o con las cifras viejas. Esa respuesta se descarta y la pantalla vuelve a cargar sola: nunca muestra esa Sale ni esas cifras, y quien vende no tiene que recargar.

- Vale para todo lo que el borrado cambia: la lista de Sales, el Stock, los Customers con su Balance, los Payments, la búsqueda, el Catalog, Home, Analysis y la vista previa de Record payment, que dice cuánto va a seguir debiendo el Customer.
- Home, Analysis y esa vista previa vuelven a cargar solo si todavía esperaban su primera respuesta. Si ya habían cargado, conservan sus cifras (ver "Límites"). La excepción es la respuesta tardía de un Void mandado desde una Sale abierta desde la cuenta: si están a la vista, se vuelven a leer aunque ya hubieran cargado (ver "Quien vende se fue antes de la respuesta").
- La lectura de la propia Sale borrada queda afuera: el borrado no la corta ni la vuelve a pedir.
- La lectura que hace "Void" en otra Sale nunca se corta: su pregunta se abre igual.
- Si la segunda carga falla, la pantalla muestra su propio estado de siempre, sin conexión o de error.

### Límites

Aceptado:
- quien se va y no vuelve no se entera de cómo terminó el borrado, tampoco si falló. Si la Sale se había abierto desde la cuenta de un Customer, se entera solo de que salió bien: después de una falla, o sin conexión, nada le dice que la Sale todavía existe;
- si la respuesta tardía de un Void mandado desde una Sale abierta desde la cuenta llega justo mientras quien vende pasa a otra pantalla más, antes de que esa pantalla se dibuje, "Sale deleted" puede cerrarse sin que se vea. Las cifras se ponen al día igual. Es un límite de los avisos flotantes de toda la app, no solo de este;
- después de una recarga completa antes de la respuesta, tampoco hay aviso de que se borró. No se guarda nada en el dispositivo;
- cuando la app ya no tiene los datos de la Sale, por ejemplo después de una recarga completa, volver a ella muestra la pantalla de siempre de una Sale que ya no existe, también si el borrado todavía no respondió;
- mientras el borrado no respondió, una lectura de la Sale puede dejar un 404 en la consola del navegador;
- si una asignación responde que el Customer elegido ya no existe mientras el borrado no respondió, y después el borrado falla, la Sale queda sin Customer y ningún aviso dice por qué;
- una lectura cuya pantalla se cerró antes de que respondiera el borrado todavía puede terminar y quedar guardada. Ninguna pantalla la está esperando, así que queda fuera de esta regla;
- Home y Analysis, si ya habían cargado antes de que el borrado saliera bien, conservan sus cifras hasta que quien vende sale de la pantalla, y la vista previa de Record payment conserva la suya hasta que se vuelve a pedir. No pasa con la respuesta tardía de un Void mandado desde una Sale abierta desde la cuenta, que las vuelve a leer si están a la vista;
- como Sales ocupa el lugar de la página más vieja en el historial, el siguiente volver puede ir de Sales a Sales y parecer que no pasó nada. No pasa con una página abierta desde la cuenta, que no navega.

El Undo del aviso de New sale (`useUndoSale`) no lo ve la pantalla de la Sale, ni al revés: si se cruzan, pueden salir dos `DELETE`, y el que llega después normalmente encuentra que la Sale ya no existe y lo dice. La Sale se borra una sola vez.

Queda para más adelante:
- si Share o Copy ya había fallado, su aviso, o el texto para copiar a mano, sigue a la vista debajo del estado de carga hasta que la pantalla se va. No tendría que dibujarse ahí.

## Pendiente

- Las Design captures en claro y en oscuro a 320, 375 y 430 px contra `VentaDetalle` y `VentaDetalleOscuro` no llegaron a la revisión. No se compararon la separación entre Copy y Void a 320 px, el relleno del Share redondo ni si la fila del título conserva su alto sin Share. La captura de GH-1279 parte 2 cubre solo la pagada en parte (la ruta `/sales/{owing_sale}`), y la comparación de las cuatro pantallas de VentaDetalle dio ok. Tampoco hubo captura ni recorrido de la app en marcha en GH-1394: la línea con unidad se juzgó leyendo el código, y la línea partida a 320 px con el texto al 130 % la cubren el estado `sale/lines-units-long` y el Mobile check.
- Parte 2 de GH-1596: no hubo recorrido de la app en marcha ni Design capture de `EstadosConfirmar`; la confirmación se juzgó leyendo el código y los tests. Falta mirar en un teléfono a 390 px cómo se parte una pregunta larga con varias Units.
- Parte 3 de GH-1948: no se citó ningún dibujo aprobado de la flecha de volver con un nombre largo, así que esa comparación no está verificada. Un dibujo aprobado que la muestre de otra forma va al dueño.
- GH-2111: las imágenes cubrieron solo la pantalla en reposo, en teléfono y computadora, en claro y en oscuro. La lectura en curso, el aviso debajo de Void, la pregunta y la llegada a Sales se juzgaron leyendo el código y los tests. Falta recorrerlos en la app en marcha, en un teléfono, con una Sale larga y sin conexión.
- Parte 1 de GH-2133: la captura de la confirmación en el teléfono abre una Sale sin On-the-spot payment, así que mostró solo el caso sin la línea del pago. La línea del pago con un nombre de medio de 60 caracteres se miró en la app en marcha, cambiando en el navegador la respuesta de la Sale: a 320 px de ancho el nombre se parte en renglones y a 1280 px entra en uno. Falta mirarla en un teléfono y con una Sale pagada de verdad en el momento.
- GH-2166: no hubo recorrido final de la app en marcha ni capturas nuevas, porque la app de muestra no llegó a estar lista. El borrado compartido se juzgó leyendo el código y los tests. Falta recorrerlo en un teléfono con una conexión lenta: los controles atenuados, irse y volver, la pantalla reabierta, la falla sin conexión y la llegada a Sales con su aviso.
- GH-2155: tampoco hubo recorrido final de la app en marcha ni imágenes en la revisión final, porque la app de muestra no llegó a estar lista; las de una revisión anterior mostraron solo pantallas ya cargadas. La página más vieja que lleva a Sales y las primeras cargas que vuelven a empezar se juzgaron leyendo el código y los tests. Falta recorrerlas en un teléfono con una conexión lenta. Ningún test cubre una segunda carga que falla después de descartar la primera.
- GH-2145: tampoco hubo recorrido final de la app en marcha, porque la app de muestra no llegó a estar lista, y las imágenes de la revisión final mostraron solo pantallas ya cargadas. La Sale que sigue a la vista mientras el borrado no respondió, la pantalla reabierta que vuelve a leer y la asignación que responde tarde se juzgaron leyendo el código y los tests. Falta recorrerlas en un teléfono con una conexión lenta.
- Parte 2 de GH-2133: la captura de la confirmación en el teléfono, en claro, mostró solo la línea del Balance con `credit`, sin la línea del pago. Las oraciones de `owes` y `settled`, las tres líneas juntas y los casos sin línea del Balance se juzgaron leyendo el código y los tests. Falta mirar en un teléfono a 320 px la confirmación con un nombre de Customer y un medio largos, y si hay que desplazar su texto para llegar a la línea del Balance.
- Parte 2 de GH-2062: al cierre de la validación final no hubo recorrido de la app en marcha ni comparación lado a lado, porque la app de muestra no llegó a estar lista; las capturas que se vieron mostraron solo la ficha y el detalle en reposo, en claro. El paso atrás, el aviso flotante y la pantalla de una Sale que ya no existe con su aviso se juzgaron leyendo el código y los tests. Falta mirar la ficha con el aviso, el detalle y esa pantalla con el aviso a 320, 390, 1024, 1280 y 1440 px, en claro y en oscuro, también con un nombre de Customer largo en el botón fijo, con la ficha cargando y con una cuenta vacía.
- Parte 3 de GH-2062: al cierre de la validación final de producto tampoco hubo recorrido de la app en marcha ni comparación lado a lado, porque la app de muestra no llegó a estar lista. La respuesta tardía se juzgó leyendo el código y los tests. Falta mirar a 320, 390, 1024, 1280 y 1440 px, en claro y en oscuro, las pantallas que toca: el aviso sobre el botón fijo de la ficha y sobre Record payment, y Record payment después de que baja el Balance.
- La misma confirmación en la cuenta del Customer llega en partes posteriores del trabajo de Void, que se apoyan en la lectura de GH-2111.
- El nombre del Product en una línea del detalle todavía se corta con puntos suspensivos en un teléfono angosto. El diseño validado de GH-1394 y la decisión del dueño de GH-1345 (Design 1: A) dicen que el nombre pasa completo a otra línea y nunca se corta. El corte ya existía antes de GH-1394; queda para una tarea posterior.
- #1265: el estado de carga con la forma de la pantalla cargada (`sales:detail.loading`), y comprobar que el paso "No customer" de `statesSales.ts` sigue cayendo en la tarjeta de la lista.
- #1264:
  - borrar las reglas `.venta-detalle__*` muertas de `app.css`;
  - borrar los textos viejos `SALES_TEXT.paid`, `leftOwing`, `perGram` y `lines` y, si quedan sin lector, `SALE_BILL_TEXT.share` y `copy`;
  - sacar las dos entradas de las tarjetas de `web/scripts/docs/front-exclude.json` (ya están conectadas);
  - alinear `sales.md` con esta definición.
- #1396: que el Total del detalle entre a 320 px con un monto de nueve dígitos, y que la fila de una Sale line entre con un símbolo de cuatro letras y decimales. Va primero al dueño como pregunta de diseño.
- Las diferencias con el dibujo de GH-1279 parte 2, que decide el dueño.
- Volver a tomar `VentaDetalle.webp` con el bloque de pago y con la unidad en cada línea, y `EstadosConfirmar.webp` con la pregunta por Unit y las líneas del pago y del Balance.
- Escribir el precio de una línea por Unit, en una parte posterior de GH-390 si el dueño lo pide.
- GH-1279 parte 3.
- La confirmación de eliminación de una Stock withdrawal y su cifra siguen en gramos hasta #1376.

## Métricas

- **En un toque**: con un teléfono que puede compartir, desde una Sale abierta, el Sale bill sale hacia el Customer con un toque en el Share de la fila del título, sin desplazarse, desde 320 px de ancho.
- **Orden de lectura**:
  - sin pagar o pagada en parte: Sale #N, cifra de lo que falta, oración, (barra), Customer, líneas, Total;
  - pagada o desconocida: Sale #N, Customer, línea de pago, líneas, Total.
- **Lo que falta, primero**: en una Sale sin pagar o pagada en parte, la cifra de lo que falta es lo primero que se lee de la tarjeta del Customer. No hace falta ninguna cuenta ni abrir la cuenta del Customer.
- **Cubierto y adeudado juntos**: una Sale pagada en parte muestra juntos lo cubierto (el `paid` de la API, tal como llega) y lo que falta. Una Sale pagada no muestra ninguna cifra a cobrar, y una desconocida dice que no se puede mostrar, sin cifra ni barra. Ninguna cifra se inventa, se calcula en el front ni aparece como $0 en lugar de un desconocido.
- **La cifra entra entera**: la cifra de lo que falta se lee completa en una línea, a 12 px o más, a 320, 375 y 430 px, con el texto al 130 %, en claro y en oscuro, con un nombre de Customer de 60 caracteres y con el tamaño que da el Money format más ancho (`ABCD` con 2 decimales, 18 caracteres).
- **Nunca sin salida**: después de un Share fallido, el Share del título desaparece y Copy sigue a un toque. Si Copy falla, aparece el bloque seleccionable "Sale bill".
- Desde el teléfono, el detalle de una Sale se lee completo (Customer, fecha, Payment state, líneas, envío y total) sin scroll horizontal, con nombres de Product de 60 caracteres y montos de hasta siete dígitos en el Total (nueve dígitos, con #1396). Solo se acorta el nombre, y ninguna cifra se corta.
- El Payment state y las cifras que muestra el detalle coinciden siempre con los del Settlement y con los de la tarjeta en la lista de Sales, mostrados de otra forma y nunca recalculados. Cuando no se puede calcular, el detalle lo dice y nunca adivina.
- Toda Sale without a customer muestra "No customer" y la acción "Assign customer", debajo del texto de pago. Ninguna Sale con Customer muestra un link en el nombre ni la acción de asignar.
- **Nada sin unidad** (GH-1394): el 100 % de las líneas del detalle muestra su cantidad con la abreviatura de su Unit, en toda Unit, gramos incluidos (Testing Library: "1,25 kg ×", "3 u ×", "10 g ×").
- **Igual que el Sale bill** (GH-1394): en toda Sale, la cantidad de cada línea se lee igual en el detalle y en el texto del Sale bill; las dos salen de `formatQuantity(h, unit)` (test cruzado con `renderSaleBill`).
- **Sin regresión** (GH-1394): el detalle de un Business en gramos solo cambia por la " g" después de cada cantidad; los tests de `SaleDetailCard` de antes siguen en verde con esa única edición en lo que esperan.
- **Se lee a 320 px** (GH-1394): a 320 px con el texto al 130 %, la cantidad con su unidad nunca se corta ni se achica y nunca provoca scroll horizontal (estado `sale/lines-units-long` del Mobile check, sin infractores nuevos).
- Ninguna cantidad del detalle se muestra sin la abreviatura de su Unit, gramos incluidos, y ningún precio muestra una unidad, "per gram" ni un símbolo de moneda que no sea el del Money format del Business.
- **Una cifra por Unit al anular** (parte 2 de GH-1596): el 100 % de las confirmaciones de Void de una Sale con cantidades legibles escribe una cifra por Unit, en el orden del servidor y unidas con " · ", sin sumar nunca Units distintas (Testing Library: "1,5 kg", unidades, exactamente "2 g go back to stock.", dos Units en orden del servidor y [0 kg, 2 g] que muestra solo "2 g").
- **Ninguna cifra inventada al anular** (parte 2 de GH-1596): en cada caso ilegible (lista vacía, solo ceros, cifra ilegible, cantidad como texto, campo faltante, Unit desconocida) la confirmación dice "Its stock goes back.", sin cifra, con "Yes, void" habilitado y sin error en pantalla.
- **Nada más cambia al anular** (parte 2 de GH-1596): "This can't be undone", "Yes, void", "No, keep it", el borrado y su aviso quedan iguales; en un Business en gramos la pregunta solo cambia por el espacio sin corte entre cifra y "g", y los e2e cambian solo por `NBSP`.
- **De la cuenta a la Sale en un toque** (parte 3 de GH-1948): el 100 % de las filas de Sale de la cuenta (pagada, con deuda y sin nada para pagar) abre su propia Sale; ninguna fila de Payment ni de la tarjeta de atrás es un link (tests de `ClienteFicha`).
- **De vuelta al mismo lugar** (parte 3 de GH-1948): una sola acción de volver deja la misma ficha en la misma posición o en la más cercana posible (un e2e con una cuenta larga, que no controla el lugar exacto de una fila). Después de una Sale que ya no existe, los datos guardados de la ficha quedan descartados (test de `VentaDetalle`).
- **La flecha dice adónde va** (parte 3 de GH-1948): con el nombre, antes del nombre y abierta desde otro lugar, la flecha nunca muestra un "‹" solo ni un nombre en blanco, y las flechas de las demás pantallas conservan sus palabras y su destino (tests de `BackArrow` y de `accountEntry`).
- **Anular deja en la misma ficha** (parte 2 de GH-2062): el 100 % de las anulaciones de una Sale abierta desde la cuenta que salen bien, o que descubren que ya no existía, con quien vende todavía en la pantalla, lo deja en la ficha de ese Customer, exactamente un paso atrás, sin tocar ni buscar nada más. Volver otra vez no lleva a la Sale anulada (tests de `VentaDetalle` y un e2e en el teléfono).
- **La ficha ya dice la verdad** (parte 2 de GH-2062): después de anular y volver a la ficha con ese paso atrás, la ficha nunca muestra la fila de esa Sale ni las cifras de antes. Su Balance es el que anunció la confirmación, si nada más cambió en el medio, y el saldo corrido de la fila más nueva es igual a ese Balance (e2e en el teléfono).
- **Siempre se sabe qué pasó** (parte 2 de GH-2062): para quien esperó en la pantalla, borrada, ya no existía o no se pudo borrar, cada resultado se distingue en la pantalla donde queda. Cada confirmación manda un solo `DELETE`, da como máximo un paso atrás y tiene como máximo un aviso (tests de `useVoidSale` y de `VentaDetalle`).
- **Un aviso y ningún salto** (parte 3 de GH-2062): después de una respuesta tardía que salió bien, quien anuló una Sale abierta desde la cuenta ve exactamente un "Sale deleted" por borrado y se queda donde está, también si la respuesta llega junto con la navegación o con la misma Sale en dos entradas seguidas del historial. La única excepción a quedarse es esa misma Sale reabierta desde la lista de Sales, que va a Sales con el aviso a la vista (tests de `useVoidSale` y de `VentaDetalle`). El aviso puede perderse solo si la respuesta llega durante una segunda navegación (ver "Límites").
- **Cifras al día en el lugar** (parte 3 de GH-2062): cuando la respuesta tardía es que se borró o que ya no existía, y terminaron las lecturas nuevas, la ficha del Customer, Home, Analysis o la vista previa de Record payment a la vista ya no cuentan esa Sale, sin recargar ni salir. En la ficha no se ve ningún estado de carga. No se vuelven a leer los formularios abiertos ni la Sale borrada (tests de `refreshAfterSaleDeletion` y de `VentaDetalle`).
- **El aviso nunca dice de más** (parte 3 de GH-2062): si la respuesta tardía es que la Sale ya no existía, sin conexión u otra falla, no hay aviso; en los dos últimos casos tampoco se vuelve a leer nada (tests de `useVoidSale`).
- **La pregunta es sobre la Sale de ahora** (GH-2111): el 100 % de las preguntas de Void muestra la Sale leída después de ese toque; un toque da una sola lectura y como máximo una pregunta.
- **Nunca por una Sale que ya no está** (GH-2111, corregida en la parte 2 de GH-2062): si la lectura no la encuentra, o vuelve con otro Sale number, no hay pregunta y quien vende llega a Sales, o a la ficha del Customer si la abrió desde su cuenta, con el aviso de siempre.
- **Una falla no borra ni tapa nada** (GH-2111): cuando la lectura falla, nada se borra, la Sale sigue en pantalla con el motivo, un toque nuevo lee de nuevo y nada corre solo al volver la conexión. Una Session terminada sigue el camino de siempre de la app.
- **Ninguna pregunta fuera de lugar** (GH-2111): después de Undo, de abrir "Assign customer" o de salir de la pantalla, la pregunta pendiente no aparece nunca, termine como termine la lectura.
- **El borrado termina y no se lleva a nadie** (GH-2166, corregida en GH-2155 y en las partes 2 y 3 de GH-2062): quien se fue de la pantalla no recibe ninguna navegación de ese borrado donde esté, ni aviso, salvo el único "Sale deleted" de una Sale abierta desde la cuenta. Si salió bien y vuelve a una pantalla de esa Sale, llega a Sales, sin otro aviso, o ve la pantalla de una Sale que ya no existe si esa pantalla se abrió desde la cuenta; si falló, al volver no hay navegación ni aviso. Si salió bien, una lista de Sales a la vista deja de mostrar la Sale, y las cifras de Customers y de Stock se vuelven a leer (tests de `useVoidSale` y de `VentaDetalle.deletion`).
- **Una decisión, un borrado** (GH-2166): cada confirmación manda un solo `DELETE`, también con dos toques seguidos o desde una pantalla reabierta. Después de una falla, las dos acciones vuelven a funcionar.
- **El resultado nunca confunde** (GH-2166): una falla nunca parece un éxito, el aviso de que salió bien aparece una sola vez, y nada se muestra en otra Sale, tampoco en una con el mismo id y otro Sale number. El "Sale deleted" tardío de una Sale abierta desde la cuenta es la excepción: aparece donde esté quien vende.
- **Volver nunca muestra una Sale que borré** (GH-2155, corregida en la parte 2 de GH-2062): mientras la app conserva los datos de la Sale, el 100 % de las páginas más viejas de una Sale borrada desde su pantalla lleva a Sales, sin la pantalla ni el aviso de que ya no existe en el camino, y sin un segundo aviso de borrado (tests de `VentaDetalle.deletion`). Hay dos excepciones: una página abierta desde la cuenta, que muestra la pantalla de una Sale que ya no existe sin navegar, y una página cuya propia lectura falla por otro motivo, que muestra ese error.
- **Ninguna carga anterior la trae de vuelta** (GH-2155): después de un borrado que salió bien, ninguna pantalla abierta que esperaba su primera carga muestra la Sale borrada ni el Stock, el Balance u otra cifra de antes, y carga de nuevo sola (tests de `useVoidSale`, con una lista de Sales, una lectura de Stock, un Customer y su cuenta, la búsqueda, el Catalog, la página de otra Sale, Home, Analysis y la vista previa de Record payment).
- **Nada más queda atrapado** (GH-2155): otra Sale, también una con el mismo id y otro Sale number, se abre y se anula como siempre, y una página más vieja cuya lectura falla por otro motivo sigue mostrando ese error (tests de `useVoidSale`, con la pregunta de Void de otra Sale que se está leyendo cuando el borrado sale bien, y de `VentaDetalle.deletion`).
- **Ninguna falsa alarma** (GH-2145): mientras el borrado no respondió y la app tiene los datos de la Sale, el 100 % de las lecturas que descubren que ya no existe deja la Sale a la vista, sin esa pantalla ni su aviso, con la misma flecha de volver y con los datos guardados del Customer. Sin conexión y cualquier otro error de esa lectura se ven como siempre (tests de `VentaDetalle.deletion`).
- **Un final verdadero sin recargar** (GH-2145): cada fila de "Cómo termina" se cumple sola, con un aviso como máximo por borrado. Si otra persona ya había borrado la Sale, una pantalla reabierta la vuelve a leer una sola vez; la que lo empezó y la que ya sabía que no existe no la vuelven a leer (tests de `useVoidSale` y de `VentaDetalle.deletion`).
- **Nada después del final** (GH-2145): con la asignación y la lectura de la pantalla todavía en camino cuando el borrado sale bien, la respuesta de la asignación, buena o de que ya había un Customer, no da ninguna lectura más de la Sale ni aviso de la asignación, y al irse hay un solo aviso (tests de `VentaDetalle.deletion`).
- **Sin restos de un intento viejo** (GH-2145): después de un borrado que falló, irse y volver a abrir la Sale no retiene, no avisa ni vuelve a leer nada por ese intento (tests de `useVoidSale`).
- **El pago que se borra, a la vista** (parte 1 de GH-2133): el 100 % de las confirmaciones de Void del detalle con un On-the-spot payment legible dice su monto y su medio antes de "Yes, void", con o sin Customer. Un pago parcial muestra lo pagado, nunca el total de la Sale.
- **Ningún pago inventado** (parte 1 de GH-2133): sin On-the-spot payment, o con uno ilegible, no hay línea del pago, $0, renglón vacío ni error, y se puede anular igual. La cifra es siempre la de la lectura nueva, aunque difiera de la que tenía la pantalla.
- **Anular cuesta lo mismo** (GH-2133): ningún toque, paso ni decisión de más; la pregunta, "This can't be undone.", "Yes, void" y "No, keep it" quedan palabra por palabra.
- **El Balance que queda, a la vista** (parte 2 de GH-2133): el 100 % de las confirmaciones de Void del detalle de una Sale con Customer y Balance legible dice cómo queda antes de "Yes, void", también cuando no cambia. El monto y la situación son los de la API, y coinciden con la cuenta del Customer después de anular si nada se registró ni cambió después de la lectura.
- **Ningún Balance inventado** (parte 2 de GH-2133): si el Balance, su situación o el nombre del Customer no se pueden leer, no hay línea del Balance, $0, renglón vacío ni error; la línea del pago no cambia y se puede anular igual. "Will owe you nothing" aparece solo con `settled` y una cifra legible.
- **Se lee entero a 320 px** (parte 2 de GH-2133): con un nombre de Customer y un medio de 60 caracteres y cifras de nueve dígitos en las dos líneas, ningún nombre ni monto de la confirmación se corta (estado `VentaConfirmarAnularLargo` del Mobile check, sin infractores nuevos).
