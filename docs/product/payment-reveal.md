## Jobs

**Cuando** registro un Payment desde la ficha de un Customer, sea cual sea su fecha y por larga que sea la historia, **quiero** ver su fila en la cuenta apenas vuelvo, sin buscarla, **para** confirmar que entró con la fecha y el monto correctos y seguir con ese Customer. (GH-1981. Antes, la ficha volvía a su lugar anterior y la fila nueva podía quedar fuera de la vista, incluso la de un Payment de hoy: había que buscarla o confiar en que se había guardado.)

# Payment reveal

Al volver a la ficha de un **Customer** después de guardar un **Payment** abierto desde esa misma ficha, la app muestra entera la fila de ese Payment en la cuenta. En ese único regreso, ver la fila nueva le gana a conservar el lugar; en todos los demás, conservar el lugar sigue ganando ([payments.md](payments.md), "Volver donde estabas"; [navigation.md](navigation.md), "Scroll al cambiar de pantalla (GH-480)").

Criterios de éxito:

1. **La fila se ve sin buscarla**: después de guardar desde la ficha, la fila del Payment nuevo se ve entera, sin scrollear ni tocar nada, sea cual sea su fecha y también cuando salda toda la deuda. Nada fijo ni flotante la tapa, ni mientras se muestra "Payment saved" ni después de que se va.
2. **La app nunca le saca la página a quien vende**: un toque, la rueda, una tecla o cualquier otro scroll durante la espera deja la página donde esa persona la puso.
3. **Lo demás no cambia**: cualquier otra forma de volver se comporta como siempre.

## Comportamiento

### Cuándo pasa

- Solo al volver a la ficha de un Customer después de guardar con éxito un Payment abierto desde esa ficha.
- Pasa una sola vez. El primer cambio de pantalla después del guardado lo consume: si el destino no es la ficha de ese Customer, se descarta, y una visita posterior no muestra ninguna fila. Un cambio de estado en la misma pantalla no lo consume.
- Vale igual en el teléfono y en la computadora, también con dos paneles. En ese regreso, y solo en ese, la lista de Customers de al lado puede moverse con la página.
- **No pasa** con "Close", Escape, el fondo del modal, descartar (aunque el guardado descartado después salga bien), un guardado que falla, un link directo ni un guardado abierto desde Customers o Home.

### Qué hace

- La ficha va arriba de todo enseguida y espera la fila. La espera termina cuando la fila está en la cuenta, las lecturas del Customer y de la cuenta terminaron y el alto de la página se mantiene.
- Si la fila ya se ve entera con la ficha arriba, la página no se mueve.
- Si no, la fila queda centrada en el espacio libre entre lo que está fijo o flota sobre la página, dentro de lo que la página puede scrollear.
- Si el espacio libre es más chico que la fila, la parte de arriba de la fila queda alineada con la parte de arriba de ese espacio, dentro del mismo límite.
- El foco va adonde va siempre, sin mover la página.
- No agrega ningún texto, resaltado ni mensaje, y no cambia el aviso "Payment saved".

### Cuándo se detiene

- Un toque, la rueda o una tecla durante la espera la cancela, y la app no mueve la página después.
- Cualquier otro scroll que deje la página lejos de arriba, como arrastrar la barra de scroll, también la detiene.
- Si la fila no llega en 5 segundos, o el Payment ya no existe, la ficha queda arriba, sin mensaje.
- Termine como termine, el lugar que se recuerda para esa visita es donde la página quedó de verdad.

### Límites aceptados

- Si quien vende mueve la página y la devuelve exactamente arriba antes de que llegue la fila, la fila se muestra igual.
- Si las lecturas tardan más de 5 segundos, la ficha queda arriba.

## Restricciones

- `ScrollSync` sigue siendo el único dueño del scroll de la página (ADR-0069). La decisión de mostrar la fila se toma antes que `decideScroll`.
- La fila se encuentra por el Payment mismo (`data-account-row`, con la clave de `accountRowKey`), nunca por posición, fecha ni orden. Esta definición no depende del orden de la cuenta.
- Los ids del Payment y del Customer viven solo en memoria: nunca en una URL, en el estado del historial ni en el almacenamiento del navegador.
- Los altos de lo que está fijo o flota se miden en la página, nunca se escriben como constante. La fila, el espacio libre y el offset se leen juntos en el momento de mover la página.

## Métricas

- **Fila a la vista (criterio 1)**: `web/e2e/paymentReveal.spec.ts`, con ancho de teléfono y un Customer con una historia larga, guarda un Payment de hoy, uno con fecha anterior y uno con fecha anterior que salda toda la deuda. En los 3 casos la fila, identificada por el id de la respuesta del guardado, está entera en el viewport sin scrollear y sin superponerse con el botón fijo "New sale to", la barra de abajo ni el aviso, mientras el aviso se muestra y después de que se va.
- **Avisos flotantes (criterio 1)**: los tests unitarios de `revealTarget` prueban que la fila esquiva un aviso flotante. "Payment saved" va en el flujo normal de la página, así que el e2e no puede probarlo.
- **La página es de quien vende (criterio 2)**: en `ScrollSync.test.tsx`, un toque, la rueda o una tecla cancela la espera, y una página movida a 300 sin esos eventos queda en 300 cuando llega la fila.
- **Una sola vez (criterio 3)**: en `ScrollSync.test.tsx`, otro destino descarta la entrada y una visita posterior no muestra la fila.
- **Lo demás no cambia (criterio 3)**: los tests existentes de `ScrollSync` siguen pasando; en `web/e2e/cobroHoja.spec.ts`, "Close" desde la ficha y todo regreso a Customers y a Home conservan su offset.

## Fuera de alcance

- Una Sale guardada desde la ficha.
- El orden de la cuenta.
- El aviso "Payment saved".
- Un resaltado o un mensaje sobre la fila nueva.
