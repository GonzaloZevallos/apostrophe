## Jobs

**Cuando** estoy cobrando una venta con el cliente adelante y el total todavía está cargando, cambia o falla, **quiero** que los campos que estoy usando y el botón Collect se queden donde están, **para** terminar la venta sin perder el lugar ni tocar lo que no era. (Parte 1 de GH-2178: la sirve el lugar reservado de las filas que están arriba de Collect. Afina el primer trabajo de BRIEF, "una venta se registra desde el teléfono en menos de un minuto"; no es un trabajo nuevo).

## Qué es

La regla sobre qué puede mover el botón Collect, y los campos que están arriba de él, en la **Collect Sheet** de New sale. Qué muestra cada fila lo define `sale-in-progress.md`; qué dice la etiqueta y cuándo Collect está disponible, `collect-total.md`; este archivo define solo el lugar que ocupan.

El teléfono es el caso principal. La computadora recibe la misma estabilidad y nada más (Phone first).

Antes de esta regla, las filas de arriba de Collect aparecían y desaparecían con el total: en la computadora se movía el botón, y en el teléfono, donde el pie de la Sheet queda fijo, se movían los campos. Que la vendedora esperara a que la pantalla se quedara quieta, o buscara de nuevo el campo, es un supuesto de la entrevista, no verificado; otro no cambiaría lo que se construye.

## La regla

Todo lo que está arriba de Collect y aparece o desaparece solo porque el total llega, se va o falla conserva su alto reservado, en cualquier ancho.

- Un lugar reservado que está vacío no muestra ningún texto y no anuncia nada a un lector de pantalla.
- El lugar se reserva con el alto de una línea de texto o con el alto real de la oración, nunca con un alto fijo en píxeles.
- Reservar el lugar no cambia ningún texto que lee la vendedora.

### Fila por fila

- **Total:** tiene un solo alto con la marca de carga (mientras los precios cargan o si su lectura falló, solo cuando no hay nada que corregir), con la cifra y sin ninguna de las dos (un problema de alguna línea, es decir sin precio en la fecha, un Product que ya no está o una cantidad rechazada, o un envío rechazado). No lleva una reserva propia: el alto lo da la línea de su etiqueta, que está siempre.
- **Change:** con algo tipeado en Received y una elección que no es "Owes it", la fila ocupa una línea aunque no haya ninguna cifra de Change. La reserva sale de lo tipeado, nunca de si hay cifra. Con Received en blanco (solo espacios cuenta como en blanco) o con "Owes it" no ocupa lugar. Con la cifra a la vista, "Change" va en el borde izquierdo y la cifra en el derecho.
- **"Prices updated for {dd/mm}":** su lugar se reserva mientras la fila Date, shipping and note está abierta, o mientras la fecha es distinta de la que tenía la venta al abrir Collect. Alcanza también cuando la oración ocupa más de una línea, y puede quedar vacío, por ejemplo con la fila abierta en la fecha de apertura. Cerrar la fila en la fecha de apertura lo libera. No es la Re-pricing note del glosario.
- **Marca de carga de la fila Date, shipping and note:** la Collect Sheet no la muestra; la carga se ve en la fila Total. El New sale register conserva la suya y no reserva el lugar del aviso.

## Lo que sí puede mover

- **Lo que la vendedora tiene que arreglar:** una línea sin precio, una cantidad inválida o un Shipping charged inválido. Su explicación puede correr los campos. Aun así, Collect conserva su posición y su tamaño en el teléfono, y su ancho y su alto en la computadora.
- **Lo que la vendedora hace ella misma:** abrir o cerrar la fila de la fecha, empezar a tipear Received o borrarlo, o cambiar cómo le pagan. No es un corrimiento causado por el total.
- **Un guardado que falla:** su mensaje todavía mueve el botón. El lugar de esos mensajes lo resuelve la parte 2 de GH-2178.

## Límite conocido

El alto de una línea se pide con la unidad `1lh`, que necesita Safari 16.4 o posterior. En un iPhone con una versión anterior la fila Change no reserva su línea, y los campos pueden correrse cuando la cifra llega o se va. El Gate corre solo en Chromium, así que no lo ve.

## Fuera de esta capacidad (por ahora)

- El lugar de los mensajes de un guardado fallido (parte 2 de GH-2178).
- La etiqueta de Collect y cuándo está disponible, que son de `collect-total.md`.
- Un texto o un reintento para una lectura de precios fallida.
- El formulario de Stock entry.

## Métricas

El lugar en pantalla se mide en `web/e2e/collectTotalLayout.spec.ts`, con la fila de la fecha abierta, Received tipeado y el total cargando, a la vista y fallido. Los tests de componente no ven el lugar: comprueban cuándo se pide la reserva, que esté vacía y que no anuncie nada. Todos corren en el Gate.

- **Teléfono (320 y 390 px):** diferencias en la posición o el tamaño de Collect entre los tres estados: 0. Con el cuerpo de la Sheet arriba de todo, diferencias en el lugar del campo Received, del borde inferior de la fila Change y del borde superior del pie: 0. El botón solo no alcanza como prueba, porque el pie es fijo.
- **Computadora (1280x900):** diferencias en la posición o el tamaño de Collect entre los tres estados: 0. Cambios en el desplazamiento del diálogo: 0.
- **Con algo para arreglar (se mide con un Shipping charged rechazado):** diferencias en la posición o el tamaño de Collect en el teléfono: 0; en su ancho o su alto en la computadora: 0.
- **Fila Total:** altos distintos entre sus tres estados: 0.
- **Fila Change:** con la cifra a la vista, "Change" y la cifra quedan a 1 px o menos de los dos bordes de la fila. Lugar ocupado con Received en blanco o con "Owes it": 0 (los tests de componente comprueban que no se pide la reserva o que la fila no está).
- **Lugares reservados vacíos:** textos mostrados o anunciados: 0.
- Textos de la app agregados o cambiados: 0. Altos fijos en píxeles: 0.
- **Sin medir en pantalla:** una línea sin precio, una cantidad inválida, la fila de la fecha cerrada con otra fecha y el aviso cuando ocupa más de una línea.
- No hay medición de uso en la app; la vara de fondo sigue siendo la venta registrada desde el teléfono en menos de un minuto (sales.md, criterio 1).
