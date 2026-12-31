## Jobs

**Cuando** estoy cobrando una venta con el cliente adelante y el total todavía está cargando, cambia o falla, **quiero** que los campos que estoy usando y el botón Collect se queden donde están, **para** terminar la venta sin perder el lugar ni tocar lo que no era. (Parte 1 de GH-2178: la sirve el lugar reservado de las filas que están arriba de Collect. Afina el primer trabajo de BRIEF, "una venta se registra desde el teléfono en menos de un minuto"; no es un trabajo nuevo).

**Cuando** aprieto Collect en la computadora con el cliente adelante y la venta no se guarda, **quiero** leer qué pasó justo arriba del botón mientras el botón se queda exactamente donde estaba, **para** decidir si reintento sin tener que buscarlo de nuevo. (Parte 1 de GH-2252: extiende el trabajo anterior a un guardado que falla, en la computadora).

**Cuando** aprieto Collect en el teléfono con el cliente adelante y la app me dice que la venta no se guardó, o que ya estaba guardada, **quiero** leerlo enseguida, también en una venta larga o con el teclado abierto, sin perder Collect ni el campo en el que estoy escribiendo, **para** decidir si reintento, corrijo algo o paro, y no perder la venta ni registrarla dos veces. (Parte 2 de GH-2252: es el lado del teléfono del trabajo anterior y sirve al trabajo de BRIEF de registrar un pedido en pocos toques).

## Qué es

La regla sobre qué puede mover el botón Collect, y los campos que están arriba de él, en la **Collect Sheet** de New sale, y sobre dónde se lee un guardado que falla. Qué muestra cada fila lo define `sale-in-progress.md`; qué dice la etiqueta y cuándo Collect está disponible, `collect-total.md`; este archivo define solo el lugar que ocupan.

El teléfono es el caso principal. La computadora recibe la misma estabilidad y nada más (Phone first).

Antes de esta regla, las filas de arriba de Collect aparecían y desaparecían con el total: en la computadora se movía el botón, y en el teléfono, donde el pie de la Sheet queda fijo, se movían los campos. Los mensajes de un guardado que falla también corrían el contenido del teléfono, y en una venta larga "not saved" podía quedar fuera de la vista. Que la vendedora esperara a que la pantalla se quedara quieta, o buscara de nuevo el campo, es un supuesto de la entrevista, no verificado; otro no cambiaría lo que se construye.

También son supuestos los daños de un guardado que falla: no hay reportes de clics equivocados ni de ventas duplicadas. En el teléfono, el principal es que la vendedora no se entere de cómo terminó el guardado, y entregue el pedido creyendo que quedó registrado o lo registre dos veces; el segundo es perder el lugar cuando el contenido se corre. En la computadora se tomó como principal perder el lugar.

## La regla

Todo lo que está arriba de Collect y aparece o desaparece solo porque el total llega, se va o falla conserva su alto reservado, en cualquier ancho. También lo conserva el mensaje de un guardado que falla, salvo en el teléfono con el teclado abierto, donde el mensaje se muestra arriba de todo en la Sheet y tampoco mueve nada.

- Un lugar reservado que está vacío no muestra ningún texto y no anuncia nada a un lector de pantalla.
- El lugar se reserva con el alto de una línea de texto o con el alto real de la oración o del mensaje, nunca con un alto fijo en píxeles.
- Reservar el lugar no cambia ningún texto que lee la vendedora.

### Fila por fila

- **Total:** tiene un solo alto con la marca de carga (mientras los precios cargan o si su lectura falló, solo cuando no hay nada que corregir), con la cifra y sin ninguna de las dos (un problema de alguna línea, es decir sin precio en la fecha, un Product que ya no está o una cantidad rechazada, o un envío rechazado). No lleva una reserva propia: el alto lo da la línea de su etiqueta, que está siempre.
- **Change:** con algo tipeado en Received y una elección que no es "Owes it", la fila ocupa una línea aunque no haya ninguna cifra de Change. La reserva sale de lo tipeado, nunca de si hay cifra. Con Received en blanco (solo espacios cuenta como en blanco) o con "Owes it" no ocupa lugar. Con la cifra a la vista, "Change" va en el borde izquierdo y la cifra en el derecho.
- **"Prices updated for {dd/mm}":** su lugar se reserva mientras la fila Date, shipping and note está abierta, o mientras la fecha es distinta de la que tenía la venta al abrir Collect. Alcanza también cuando la oración ocupa más de una línea, y puede quedar vacío, por ejemplo con la fila abierta en la fecha de apertura. Cerrar la fila en la fecha de apertura lo libera. No es la Re-pricing note del glosario.
- **Marca de carga de la fila Date, shipping and note:** la Collect Sheet no la muestra; la carga se ve en la fila Total. El New sale register conserva la suya y no reserva el lugar del aviso.

### El mensaje de un guardado que falla

Hay un solo lugar para los mensajes de tres fallas: sin conexión, venta no guardada y venta ya guardada. Está justo arriba de Collect, reservado siempre, también vacío y mientras la venta se guarda. Vale para la computadora y para el teléfono con el teclado cerrado; con el teclado abierto rige la sección siguiente.

- El lugar tiene el alto del más alto de los tres mensajes, así que cuál aparece no mueve el botón. Con el mismo contenido en el formulario, Collect conserva su posición y su tamaño mientras se guarda, después de cada falla, cuando el mensaje se va y durante cada reintento. En el teléfono, tampoco se corren los campos.
- Después de una de esas fallas se ve en el lugar un solo mensaje, el de la falla actual, entero y sin tener que desplazarse en el teléfono, separado del botón solo por el espacio normal de la fila. Si es más bajo que el lugar, el espacio que sobra queda arriba del mensaje.
- El mensaje se va al apretar Collect si la venta se manda, al cambiar cómo le pagan o cuando la venta se guarda. Por eso, durante un reintento no hay ninguno; si vuelve a fallar igual, el mismo mensaje vuelve al mismo lugar.
- Cambiar la fecha, el envío, la Note o Received no saca el mensaje, y tampoco un toque en Collect que no manda nada.
- Un mensaje real se anuncia a un lector de pantalla; el lugar en sí no anuncia nada.
- En el teléfono, un campo que se trae a la vista nunca queda debajo de la fila del título ni del pie, que incluye el lugar reservado.
- El espacio en blanco que queda arriba de Collect cuando no hay mensaje, o arriba de un mensaje más bajo, es un costo aceptado. En la computadora también lo es que el diálogo sea más alto: con la fila de la fecha abierta a 1280x900, puede hacer falta desplazarse una vez para llegar a Collect.
- Que el Payment method elegido ya no esté disponible no es una de las tres fallas: su mensaje va debajo de How they pay, y el lugar reservado queda vacío. Con la Session vencida, este lugar tampoco muestra nada.

### En el teléfono, con el teclado abierto

Decisión del dueño en GH-2252: Collect queda siempre fijo justo arriba del teclado y no se mueve mientras la vendedora escribe, tampoco cuando aparece Change.

- El espacio reservado arriba del botón se va, y Collect queda a su distancia normal del borde visible de abajo.
- El mensaje, si hay uno, se muestra arriba de todo en la Sheet, por encima del contenido y de la fila del título, sin empujar nada. Que aparezca, cambie o se vaya no mueve nada debajo.
- El mensaje puede tapar Close, que sigue funcionando con un toque en su lugar. Es un costo aceptado: excepción que sale de la decisión del dueño en GH-2252 del 2026-12-27 ("Design 1: A").
- "Not saved" y "already saved" conservan su ícono y su color, sobre un fondo sólido del color de la Sheet con una línea fina debajo. El fondo llega a los dos bordes y baja hasta el final de la fila del título, o hasta debajo del texto si el mensaje llega más abajo. El aviso de sin conexión conserva su propio recuadro, sin ese fondo ni esa línea.
- El campo en el que se escribe se ve siempre entero entre la fila del título, o el lugar del mensaje si llega más abajo, y Collect, también a 320x300, con un espacio chico libre debajo de la línea. Ese lugar se respeta aunque no haya ningún mensaje, así que uno que aparece no tapa el campo.
- Los toasts van arriba, salvo el aviso global de sin conexión, y solo mientras no esté abierta la lista de How they pay ni una confirmación. Esa lista se sigue viendo por encima del pie. Un toast comparte el lugar con el mensaje y puede taparlo hasta que se va.
- Al cerrarse el teclado, el espacio vuelve arriba del botón y el mensaje actual se muestra ahí. Que Collect cambie de lugar porque el teclado se abre o se cierra es lo esperado.
- Collect no tiene una barra más compacta. Se admite solo si la medición a 320x300 muestra que el botón y un campo entero no entran, y en GH-2260 entraron: con "not saved" a la vista y el foco en Received, el título termina en 60 px, el mensaje en 51, el campo va de 146 a 202 y el botón empieza en 232. Si alguna vez hace falta, rige solo con el teclado abierto, nunca depende de que haya un mensaje y el botón conserva al menos el alto táctil mínimo.

## Lo que sí puede mover

- **Lo que la vendedora tiene que arreglar:** una línea sin precio, una cantidad inválida o un Shipping charged inválido. Su explicación puede correr los campos. Aun así, Collect conserva su posición y su tamaño en el teléfono, y su ancho y su alto en la computadora.
- **Un Payment method que ya no está disponible:** su mensaje aparece debajo de How they pay sin un lugar reservado, así que en la computadora puede correr Collect.
- **Lo que la vendedora hace ella misma:** abrir o cerrar la fila de la fecha, empezar a tipear Received o borrarlo, o cambiar cómo le pagan ("Owes it" oculta Received y Change). No es un corrimiento causado por el total.
- **El teclado del teléfono:** al abrirse o cerrarse cambia el lugar de Collect y el del mensaje.

## Límites conocidos

- El alto de una línea se pide con la unidad `1lh`, que necesita Safari 16.4 o posterior. En un iPhone con una versión anterior la fila Change no reserva su línea, y los campos pueden correrse cuando la cifra llega o se va. El Gate corre solo en Chromium, así que no lo ve.
- El aviso global de sin conexión se comporta como siempre: hasta la parte siguiente de GH-2252 puede verse junto con el mensaje, encima de "not saved" o "already saved", o encima del campo en el que se escribe.
- A 320x300 y con el teclado abierto, Change puede quedar fuera de la vista, debajo de Received, mientras se escribe.
- Con el teclado cerrado, un toast puede tapar por un momento el lugar reservado.
- El lugar libre arriba del campo cuenta con un título de una sola línea. Pantallas de menos de 320 px o con el texto agrandado quedan sin verificar.
- Sin verificar en un teléfono real, no fallado: dónde quedan el mensaje y los toasts en iOS con el teclado abierto (el lugar del mensaje sigue el corrimiento del área visible y el de los toasts no), si el espacio vuelve después de mandar la venta con la tecla del propio teclado, y qué pasa con un teclado lento.

## Fuera de esta capacidad (por ahora)

- Ocultar el aviso global de sin conexión sobre Collect (parte siguiente de GH-2252). El aviso es de `offline-notice.md`.
- La etiqueta de Collect y cuándo está disponible, que son de `collect-total.md`.
- Evitar una venta duplicada, que es de `save-key.md`.
- Un lugar reservado para el mensaje de un Payment method que ya no está disponible.
- Un texto o un reintento para una lectura de precios fallida.
- El formulario de Stock entry.

## Métricas

El lugar en pantalla se mide en `web/e2e/collectTotalLayout.spec.ts`, con la fila de la fecha abierta, Received tipeado y el total cargando, a la vista y fallido, y con cada guardado que falla y su reintento. Los tests de componente no ven el lugar: comprueban cuándo se pide la reserva, que esté vacía y que no anuncie nada. Todos corren en el Gate.

- **Teléfono (320 y 390 px):** diferencias en la posición o el tamaño de Collect entre los tres estados: 0. Con el cuerpo de la Sheet arriba de todo, diferencias en el lugar del campo Received, del borde inferior de la fila Change y del borde superior del pie: 0. El botón solo no alcanza como prueba, porque el pie es fijo.
- **Guardado que falla en el teléfono, con el teclado cerrado (320 y 390 px):** diferencias en la posición o el tamaño de Collect, y en los demás lugares que mide el spec, entre el total cargando, el total a la vista, cada una de las tres fallas y cada reintento mientras se guarda: 0. Mensajes en el lugar reservado después de cada falla: exactamente 1, el que corresponde, a un espacio normal arriba de Collect. No se cuentan los avisos de sin conexión de toda la página.
- **Teclado abierto en el teléfono (320x300):** partes de Received, Shipping charged o Note tapadas por la fila del título, el lugar del mensaje o Collect al enfocarlos, sin mensaje y con cada una de las tres fallas: 0. Cambios en la posición de Collect cuando aparece Change o un mensaje: 0. Después de cada falla, el mensaje está arriba de todo, por encima de la fila del título. Con "not saved", además, la línea queda separada del texto y del campo, y de vuelta a 320x568 y sin foco el lugar y el mensaje están arriba del botón. Close funciona debajo de un mensaje de rechazo. El borde inferior del título, el del mensaje, el lugar del campo y el borde superior del botón quedan adjuntos al resultado del test.
- **Computadora (1280x900):** diferencias en la posición o el tamaño de Collect entre los tres estados: 0. Cambios en el desplazamiento del diálogo: 0.
- **Guardado que falla en la computadora (1280x900):** diferencias en la posición o el tamaño de Collect entre el total cargando, el total a la vista, cada una de las tres fallas, cada reintento mientras se guarda y el mensaje que se va al cambiar de Payment method: 0, descontando solo el desplazamiento único que hace falta para llegar al botón antes del primer clic. Cambios en el desplazamiento del diálogo desde ese momento: 0. Mensajes a la vista después de cada falla: exactamente 1, el que corresponde, a un espacio normal de la fila arriba de Collect. Mensajes a la vista mientras se guarda: 0.
- **Con algo para arreglar (se mide con un Shipping charged rechazado):** diferencias en la posición o el tamaño de Collect en el teléfono: 0; en su ancho o su alto en la computadora: 0.
- **Fila Total:** altos distintos entre sus tres estados: 0.
- **Fila Change:** con la cifra a la vista, "Change" y la cifra quedan a 1 px o menos de los dos bordes de la fila. Lugar ocupado con Received en blanco o con "Owes it": 0 (los tests de componente comprueban que no se pide la reserva o que la fila no está).
- **Lugares reservados vacíos:** textos mostrados o anunciados: 0.
- Textos de la app agregados o cambiados: 0. Altos fijos en píxeles: 0.
- **Sin medir en pantalla:** una línea sin precio, una cantidad inválida, la fila de la fecha cerrada con otra fecha, el aviso cuando ocupa más de una línea, el lugar de los toasts con el teclado abierto y, para un guardado que falla en la computadora, cualquier tamaño de ventana distinto de 1280x900.
- No hay medición de uso en la app; la vara de fondo sigue siendo la venta registrada desde el teléfono en menos de un minuto (sales.md, criterio 1).
