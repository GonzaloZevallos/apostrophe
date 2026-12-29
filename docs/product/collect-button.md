## Jobs

**Cuando** estoy cobrando una venta con el cliente adelante y el total todavía está cargando, cambia o falla, **quiero** que los campos que estoy usando y el botón Collect se queden donde están, **para** terminar la venta sin perder el lugar ni tocar lo que no era. (Parte 1 de GH-2178: la sirve el lugar reservado de las filas que están arriba de Collect. Afina el primer trabajo de BRIEF, "una venta se registra desde el teléfono en menos de un minuto"; no es un trabajo nuevo).

**Cuando** aprieto Collect en la computadora con el cliente adelante y la venta no se guarda, **quiero** leer qué pasó justo arriba del botón mientras el botón se queda exactamente donde estaba, **para** decidir si reintento sin tener que buscarlo de nuevo. (Parte 1 de GH-2252: extiende el trabajo anterior a un guardado que falla, por ahora solo en la computadora).

## Qué es

La regla sobre qué puede mover el botón Collect, y los campos que están arriba de él, en la **Collect Sheet** de New sale. Qué muestra cada fila lo define `sale-in-progress.md`; qué dice la etiqueta y cuándo Collect está disponible, `collect-total.md`; este archivo define solo el lugar que ocupan.

El teléfono es el caso principal. La computadora recibe la misma estabilidad y nada más (Phone first). El lugar de los mensajes de un guardado que falla llega primero a la computadora solo por el orden de las partes de GH-2252; las siguientes se ocupan del teléfono.

Antes de esta regla, las filas de arriba de Collect aparecían y desaparecían con el total: en la computadora se movía el botón, y en el teléfono, donde el pie de la Sheet queda fijo, se movían los campos. Que la vendedora esperara a que la pantalla se quedara quieta, o buscara de nuevo el campo, es un supuesto de la entrevista, no verificado; otro no cambiaría lo que se construye. También es un supuesto que perder el lugar sea el daño principal cuando un guardado falla: no hay reportes de clics equivocados ni de ventas duplicadas.

## La regla

Todo lo que está arriba de Collect y aparece o desaparece solo porque el total llega, se va o falla conserva su alto reservado, en cualquier ancho. En la computadora, también lo conserva el mensaje de un guardado que falla.

- Un lugar reservado que está vacío no muestra ningún texto y no anuncia nada a un lector de pantalla.
- El lugar se reserva con el alto de una línea de texto o con el alto real de la oración, nunca con un alto fijo en píxeles.
- Reservar el lugar no cambia ningún texto que lee la vendedora.

### Fila por fila

- **Total:** tiene un solo alto con la marca de carga (mientras los precios cargan o si su lectura falló, solo cuando no hay nada que corregir), con la cifra y sin ninguna de las dos (un problema de alguna línea, es decir sin precio en la fecha, un Product que ya no está o una cantidad rechazada, o un envío rechazado). No lleva una reserva propia: el alto lo da la línea de su etiqueta, que está siempre.
- **Change:** con algo tipeado en Received y una elección que no es "Owes it", la fila ocupa una línea aunque no haya ninguna cifra de Change. La reserva sale de lo tipeado, nunca de si hay cifra. Con Received en blanco (solo espacios cuenta como en blanco) o con "Owes it" no ocupa lugar. Con la cifra a la vista, "Change" va en el borde izquierdo y la cifra en el derecho.
- **"Prices updated for {dd/mm}":** su lugar se reserva mientras la fila Date, shipping and note está abierta, o mientras la fecha es distinta de la que tenía la venta al abrir Collect. Alcanza también cuando la oración ocupa más de una línea, y puede quedar vacío, por ejemplo con la fila abierta en la fecha de apertura. Cerrar la fila en la fecha de apertura lo libera. No es la Re-pricing note del glosario.
- **Marca de carga de la fila Date, shipping and note:** la Collect Sheet no la muestra; la carga se ve en la fila Total. El New sale register conserva la suya y no reserva el lugar del aviso.

### El mensaje de un guardado que falla, en la computadora

Justo arriba de Collect hay un lugar reservado siempre, también vacío y mientras la venta se guarda, para los mensajes de tres fallas: sin conexión, venta no guardada y venta ya guardada.

- El lugar tiene el alto del más alto de los tres mensajes, así que cuál aparece no mueve el botón. Con el mismo contenido en el formulario, Collect conserva su posición y su tamaño mientras se guarda, después de cada falla, cuando el mensaje se va y durante cada reintento.
- Después de una de esas fallas se ve un solo mensaje, el de la falla actual, separado del botón solo por el espacio normal de la fila. Si es más bajo que el lugar, el espacio que sobra queda arriba del mensaje.
- El mensaje se va al apretar Collect si la venta se manda, al cambiar cómo le pagan o cuando la venta se guarda. Por eso, durante un reintento no hay ninguno; si vuelve a fallar igual, el mismo mensaje vuelve al mismo lugar.
- Cambiar la fecha, el envío, la Note o Received no saca el mensaje, y tampoco un clic en Collect que no manda nada.
- Un mensaje real se anuncia a un lector de pantalla; el lugar en sí no anuncia nada.
- El espacio en blanco que queda arriba de Collect cuando no hay mensaje, o arriba de un mensaje más bajo, es un costo aceptado. También lo es que el diálogo sea más alto: con la fila de la fecha abierta a 1280x900, puede hacer falta desplazarse una vez para llegar a Collect.
- Que el Payment method elegido ya no esté disponible no es una de las tres fallas: su mensaje va debajo de How they pay, y el lugar reservado queda vacío. Con la Session vencida, este lugar tampoco muestra nada.

## Lo que sí puede mover

- **Lo que la vendedora tiene que arreglar:** una línea sin precio, una cantidad inválida o un Shipping charged inválido. Su explicación puede correr los campos. Aun así, Collect conserva su posición y su tamaño en el teléfono, y su ancho y su alto en la computadora.
- **Un Payment method que ya no está disponible:** su mensaje aparece debajo de How they pay sin un lugar reservado, así que en la computadora puede correr Collect.
- **Lo que la vendedora hace ella misma:** abrir o cerrar la fila de la fecha, empezar a tipear Received o borrarlo, o cambiar cómo le pagan ("Owes it" oculta Received y Change). No es un corrimiento causado por el total.
- **Un guardado que falla, solo en el teléfono:** su mensaje todavía no tiene un lugar reservado. Lo resuelven las partes siguientes de GH-2252.

## Límite conocido

El alto de una línea se pide con la unidad `1lh`, que necesita Safari 16.4 o posterior. En un iPhone con una versión anterior la fila Change no reserva su línea, y los campos pueden correrse cuando la cifra llega o se va. El Gate corre solo en Chromium, así que no lo ve.

## Fuera de esta capacidad (por ahora)

- El lugar de los mensajes de un guardado que falla en el teléfono (partes siguientes de GH-2252).
- La etiqueta de Collect y cuándo está disponible, que son de `collect-total.md`.
- El aviso global de sin conexión, que es de `offline-notice.md`.
- Evitar una venta duplicada, que es de `save-key.md`.
- Un texto o un reintento para una lectura de precios fallida.
- El formulario de Stock entry.

## Métricas

El lugar en pantalla se mide en `web/e2e/collectTotalLayout.spec.ts`, con la fila de la fecha abierta, Received tipeado y el total cargando, a la vista y fallido y, en la computadora, también con cada guardado que falla y su reintento. Los tests de componente no ven el lugar: comprueban cuándo se pide la reserva, que esté vacía y que no anuncie nada. Todos corren en el Gate.

- **Teléfono (320 y 390 px):** diferencias en la posición o el tamaño de Collect entre los tres estados: 0. Con el cuerpo de la Sheet arriba de todo, diferencias en el lugar del campo Received, del borde inferior de la fila Change y del borde superior del pie: 0. El botón solo no alcanza como prueba, porque el pie es fijo.
- **Computadora (1280x900):** diferencias en la posición o el tamaño de Collect entre los tres estados: 0. Cambios en el desplazamiento del diálogo: 0.
- **Guardado que falla en la computadora (1280x900):** diferencias en la posición o el tamaño de Collect entre el total cargando, el total a la vista, cada una de las tres fallas, cada reintento mientras se guarda y el mensaje que se va al cambiar de Payment method: 0, descontando solo el desplazamiento único que hace falta para llegar al botón antes del primer clic. Cambios en el desplazamiento del diálogo desde ese momento: 0. Mensajes a la vista después de cada falla: exactamente 1, el que corresponde, a un espacio normal de la fila arriba de Collect. Mensajes a la vista mientras se guarda: 0.
- **Con algo para arreglar (se mide con un Shipping charged rechazado):** diferencias en la posición o el tamaño de Collect en el teléfono: 0; en su ancho o su alto en la computadora: 0.
- **Fila Total:** altos distintos entre sus tres estados: 0.
- **Fila Change:** con la cifra a la vista, "Change" y la cifra quedan a 1 px o menos de los dos bordes de la fila. Lugar ocupado con Received en blanco o con "Owes it": 0 (los tests de componente comprueban que no se pide la reserva o que la fila no está).
- **Lugares reservados vacíos:** textos mostrados o anunciados: 0.
- Textos de la app agregados o cambiados: 0. Altos fijos en píxeles: 0.
- **Sin medir en pantalla:** una línea sin precio, una cantidad inválida, la fila de la fecha cerrada con otra fecha, el aviso cuando ocupa más de una línea y, para un guardado que falla en la computadora, cualquier tamaño de ventana distinto de 1280x900.
- No hay medición de uso en la app; la vara de fondo sigue siendo la venta registrada desde el teléfono en menos de un minuto (sales.md, criterio 1).
