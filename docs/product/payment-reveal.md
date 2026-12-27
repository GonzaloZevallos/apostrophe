## Jobs

**Cuando** registro un Payment desde la ficha de un Customer, aunque me lo haya hecho hace días, **quiero** verlo enseguida en su cuenta, **para** confirmar que quedó con la fecha y el monto correctos sin buscar en el historial. (Parte 2 de GH-1946. Afina el job de BRIEF de registrar lo que paga un cliente y ver bajar su Balance. Un Payment nunca se edita, se elimina y se vuelve a registrar, así que conviene descubrir en el momento una fecha o un monto equivocados.)

# Payment reveal

El **Payment reveal** es lo que hace la ficha de un **Customer** al volver de guardar un **Payment** o una **Sale** que se abrió desde ella: muestra entera, sin que quien vende haga scroll, la fila de ese Payment o de esa Sale en la cuenta. Es la única excepción a la regla de volver al lugar donde se estaba (navigation.md, "Scroll al cambiar de pantalla (GH-480)"; payments.md, "Volver donde estabas").

Antes, la ficha volvía a su posición anterior y la fila de un Payment con fecha vieja podía quedar lejos en una cuenta larga. Supuesto de la entrevista, inferido del comportamiento y no observado: quien vende se quedaba con el aviso "Payment saved" y el Balance nuevo, y para revisar la fila la buscaba a mano.

![La ficha del cliente en el teléfono](../assets/screens/ClienteFicha.webp)

## Criterios de éxito

Rigen igual en el celular y en la computadora.

1. **La fila se ve entera.** Después de guardar desde la ficha, la fila del Payment o de la Sale nuevos se ve entera, sin scroll y sin nada que la tape, por vieja que sea su fecha. Vale mientras se ve el aviso de guardado ("Payment saved" o "Sale to {name} saved") y después de que se va. Las únicas excepciones son un espacio libre más chico que la fila, una fila que no llega y una espera que quien vende canceló.
2. **La página es de quien vende.** Si toca, hace scroll o usa el teclado durante la espera, la app no mueve más la página.
3. **Nada más cambia.** Cualquier otra forma de salir de Record payment o de New sale deja a quien vende donde lo dejaba antes.

## Comportamiento

- **Cuándo pasa**: solo al volver a la ficha después de guardar con éxito un Payment abierto desde esa misma ficha, o una Sale de ese Customer guardada en New sale abierta desde ella (con "New sale to" o con el + de la barra). Cuenta el Customer con el que se guardó la Sale: si en New sale se eligió otro o ninguno, la ficha vuelve como siempre. Vale con fecha de hoy y con fecha anterior, y para un Payment que salda toda la deuda.
- **Empieza arriba**: la ficha va arriba en el acto y espera la fila recién registrada.
- **Si ya se ve entera** con la ficha arriba, la página no se mueve.
- **Si no**, la fila queda centrada en el espacio libre, hasta donde lo permite el largo de la página. El espacio libre es lo que dejan el botón fijo "New sale to", la barra de abajo y cualquier aviso flotante.
- **Si el espacio libre es más chico que la fila**, el borde de arriba de la fila se alinea con el del espacio, dentro del mismo límite.
- **En su lugar definitivo**: la fila se muestra cuando la ficha terminó de cargar el Customer y la cuenta, así que nada la corre después.
- **Cancelar**: un toque, la rueda o una tecla durante la espera la cancelan.
- **Si la fila no llega** en 5 s, o el Payment o la Sale ya no existen, la ficha queda arriba, sin mensaje. Es un resultado aceptado, no una falla que haya que avisar.
- **Una sola vez**: pasa solo en ese regreso. Una visita posterior no lo repite, tampoco si después de guardar se llegó a otra pantalla.
- **En la computadora con dos paneles** se comporta igual, y la lista de Customers puede moverse con la página solo en este regreso.

### Lo que no cambia

- "Close", Escape, el fondo, atrás, descartar, un guardado fallido, un link directo y un guardado abierto desde Customers o Home.
- Un guardado de Record payment que termina después de descartar o de salir no navega ni mueve nada.
- El foco va adonde iba, sin mover la página, también cuando "Record payment" ya no está porque se saldó la deuda.
- No se agrega ningún texto, resaltado ni mensaje. Los avisos de guardado conservan su lugar, su aspecto y sus palabras.

## Restricciones

- `ScrollSync` sigue siendo el único dueño del scroll de la página (ADR-0069). El reveal se decide antes de `decideScroll`.
- La fila se encuentra solo por `data-account-row`, con la clave compartida de `accountRows.ts`, nunca por posición, fecha ni orden.
- Lo recién registrado es solo `{customerId, kind, id}`, vive en memoria y nunca llega a una URL, al estado del historial ni al almacenamiento del navegador.
- El alto de lo que tapa la página se mide en el DOM, nunca se escribe como constante ni token.

## Fuera de esta capacidad

- El orden de la cuenta (newest-first.md).
- Los avisos de guardado ("Payment saved" y "Sale to {name} saved").

## Métricas

- **Fila a la vista (criterio 1)**: en un e2e a ancho de celular, sobre un Customer con historial largo, un Payment de hoy, uno con fecha anterior y uno con fecha anterior que salda toda la deuda dejan su fila entera dentro del viewport, con 0 scrolls de quien vende y 0 superposiciones con "New sale to", la barra o el aviso, mientras el aviso se ve y después. El último caso corre con la lectura del Customer demorada.
- **Fila de la Sale a la vista (criterio 1)**: en el mismo e2e, una Sale de hoy y una con fecha anterior dejan su fila entera dentro del viewport, con 0 scrolls de quien vende y 0 superposiciones con "New sale to", la barra o el aviso. En la posición que la ficha tenía antes de New sale, esa fila no se ve.
- **Aviso flotante (criterio 1)**: el aviso de la Sale flota, así que el e2e de la Sale prueba que la fila lo esquiva. "Payment saved" se dibuja en el flujo normal. Los tests de `revealTarget` lo prueban además con un aviso abajo y uno arriba.
- **La página es de quien vende (criterio 2)**: en los tests de `ScrollSync`, después de un toque, la rueda o una tecla durante la espera hay 0 movimientos de la página.
- **Una sola vez (criterio 3)**: en los tests de `ScrollSync`, llegar a otra pantalla descarta el reveal y una visita posterior a la ficha no lo repite.
- **Lo demás igual (criterio 3)**: en `web/e2e/cobroHoja.spec.ts`, "Close" desde la ficha conserva la posición y los casos de Customers y Home pasan sin cambios. Los tests existentes de `ScrollSync` pasan sin editarse, salvo el scroller falso, que suma `reveal`.
