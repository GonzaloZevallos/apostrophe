## Jobs

**Cuando** un Customer me pregunta por un Product, o se lo quiero ofrecer, **quiero** mandarle su foto junto con su descripción y los precios de hoy directo desde la app, **para** contestarle en el momento sin buscar en mi galería ni escribir un precio de memoria.

**Cuando** un Customer me pregunta por un Product, o estoy por ofrecérselo, **quiero** abrir su página y ver su foto entera junto con los precios de hoy y su Stock, **para** comprobar que es el Product correcto y la foto correcta y contestar con lo que veo, sin buscar en mi galería.

Este está dentro del job de arriba y no lo reemplaza (GH-2329, parte 1): lo sirve la sección "Photo" de la página de un Product, que por ahora solo muestra la foto.

**Cuando** agrego o reemplazo la foto de un Product con cualquier imagen que tengo en mi dispositivo, **quiero** que la app la tome tal como está, **para** tenerla lista para mandarle a un Customer sin achicar ni convertir nada antes.

**Cuando** agrego o reemplazo la foto de un Product, **quiero** que la app la guarde de forma segura como la única foto de ese Product, **para** tenerla lista para mandarle a un Customer y que la que reemplacé desaparezca de verdad.

La situación principal es una sola persona que vende, con el celular, contestando u ofreciendo **un** Product. No es mantener el Catalog, y el **Pinned catalog** no cambia. La miniatura de la lista es secundaria: ayuda a reconocer el Product y a ver cuáles todavía no tienen foto. Vale para cualquier negocio, venda lo que venda (**Assume nothing**).

Supuesto: antes, la foto estaba en la galería del celular o en un chat viejo, y el precio se tipeaba o se copiaba a mano del Catalog.

**Cuando** mi instalación empieza a guardar fotos de Products, **quiero** que cada foto sea solo de mi Business, salga entera en su export y desaparezca con su removal, **para** confiar, cuando pueda agregar fotos, en que ninguna se pierde, queda olvidada o la ve otro Business.

Quien habla es quien vende; el **Operator** corre por su cuenta la actualización, la vuelta a una versión anterior y la **Business removal**.

**Cuando** reemplazo o quito la foto de un Product, o elimino el Product, **quiero** que la foto anterior desaparezca de verdad y que a la actual se llegue solo desde mi Business, **para** confiarle mis fotos a la app desde el primer día en que pueda agregar una.

**Cuando** compruebo si una **Sealed copy** puede traer de vuelta los Businesses, yo, el Operator, **quiero** que el **Restore drill** falle si le falta una foto o tiene una dañada, y la prueba, antes de que alguien pueda agregar una, de que la copia sigue entrando con cada Business en su límite de fotos, **para** no confiar nunca en una copia que perdió las fotos de quien vende y para que las fotos nunca frenen las copias.

# Product photo

La única foto de un **Product**. Se agrega, se reemplaza, se quita y se comparte desde la página del Product, y se ve en miniatura en la lista de Products. No es el **Business logo** ni uno de los **Catalog attributes**. El resto de la página y de la lista se define en [varieties.md](varieties.md).

Criterios de éxito:

1. **Mandar es rápido.** Con una foto guardada y en un celular que puede compartir archivos, la foto y el bloque de Catalog del Product quedan listos para mandar en el chat elegido en menos de 30 segundos, sin tipear nada. Donde no se pueden compartir archivos, guardar la foto y copiar el texto tampoco exige tipear.
2. **El precio es el correcto.** El texto lleva los precios vigentes en el momento de compartir, los mismos que muestra el Catalog, y nunca el **VIP price**.
3. **Mantenerla al día es rápido.** Agregar o reemplazar la foto lleva menos de un minuto con una conexión normal.
4. **La foto nunca le cuesta nada a quien vende.** No revela dónde se sacó, y una foto que falta, tarda o falla nunca tapa ni frena los precios ni el Stock.
5. **Nada se pierde, queda olvidado ni se cruza.** La foto y su miniatura salen byte por byte en el **Business export** de su Business y se borran con su Business removal, sin tocar ni mostrar las de otro. Otro Business nunca puede leer, reemplazar ni quitar una foto, ni saber que existe. Volver a una versión anterior nunca borra una foto guardada.
6. **Lo que se fue, se fue.** Después de reemplazar o quitar la foto, o de eliminar el Product, la foto anterior y su miniatura no se pueden leer más, con los límites que dice [Almacenamiento y copias](#almacenamiento-y-copias).
7. **Las reglas se cumplen siempre.** Un Business nunca tiene más de 65 fotos, la foto de un **Archived product** no se puede cambiar y un cambio rechazado deja todo como estaba.
8. **Cualquier imagen sirve tal como está.** Se acepta toda imagen fija que el navegador del dispositivo pueda abrir, sin achicarla antes ni ver un límite de tamaño. La foto sale entera, derecha y dentro de los límites, y un archivo que no sirve termina siempre en un mensaje simple, nunca en un error sin atrapar ni en una espera sin fin.
9. **Lo que se guarda vuelve.** Una foto válida y su miniatura, agregadas o reemplazadas, se pueden leer apenas se guardan, en su versión nueva.
10. **La app sabe cuál es la foto actual.** Toda respuesta de la API sobre un Product dice si tiene foto y qué versión es la actual, y nunca dice que no hay foto porque falló la lectura. Saberlo no hace más lenta la lista de Products a medida que crece.
11. **La foto se ve entera en su página, y solo la suya.** Un Product con foto, activo o archivado, la muestra sin recortes entre Today's prices y Prices. Al pasar de un Product a otro nunca se ve la foto ni el mensaje de falla del anterior. El área mide lo mismo mientras carga, cargada y fallida, y en el celular nada se superpone ni se recorta a 320 px ni con el texto al 130 %.

Los tiempos se juzgan en un celular real, no con tests automáticos.

## Estado actual

- La página de un Product, activo o archivado, ya muestra su foto cuando tiene una ([Lo que la sección ya muestra](#lo-que-la-sección-ya-muestra)). Es lo único de esta página que ya se ve en la app: quien vende todavía no puede agregar una foto, así que con el uso normal la sección no aparece.
- El código ya sabe guardar, reemplazar, quitar y leer la foto de un Product para un Business (`SqlProductPhotos`, en `app/product_photo/adapters/sql_product_photos.py`). Las reglas que ya cumple están en [Guardar, quitar y leer](#guardar-quitar-y-leer).
- Por HTTP ya se puede guardar o reemplazar la foto con su miniatura, servirlas y quitarlas ([Las rutas](#las-rutas)). La página de un Product pide la foto; ninguna pantalla llama todavía a las rutas que la guardan, la quitan o sirven su miniatura, así que con el uso normal de la app la tabla `product_photo` sigue vacía.
- La ruta que guarda no prepara la imagen: solo acepta un JPEG y una miniatura cuadrada que ya estén dentro de los límites. Que sirva cualquier imagen del dispositivo (criterio 8) depende de las pantallas que faltan.
- Las respuestas de la API sobre un Product ya llevan `photo_version`, la versión de su foto actual ([La versión en las respuestas de la API](#la-versión-en-las-respuestas-de-la-api)). La lee la página de un Product para decidir si muestra la sección "Photo" y qué versión pide. Como ninguna pantalla guarda fotos todavía, con el uso normal de la app vale `null`.
- Eliminar un Product ya se lleva su foto, si tiene una.
- En el front, la pieza que achica en el dispositivo la imagen elegida (`web/src/photo/reducePhoto.ts`) ya existe, pero ninguna pantalla la usa todavía.
- La tabla admite como máximo una foto por Product dentro de su Business, con su miniatura. El Business export y la Business removal ya la incluyen, y funcionan igual cuando está vacía ([Almacenamiento y copias](#almacenamiento-y-copias)).
- Una foto lista para guardar (`ProductPhoto`, en `app/product_photo/domain/photo.py`) es la foto y su miniatura, las dos ya reescritas sin metadatos por `rewrite_jpeg` (`app/product_photo/domain/jpeg.py`): no se puede representar una con metadatos ni una que pase estos límites. El lado largo de la foto, hasta 1600 px; la miniatura, cuadrada, hasta 256 px de lado y 15.360 bytes; la foto y la miniatura sumadas, hasta 307.200 bytes. Se miden sobre los archivos ya reescritos, y un valor justo en el límite se acepta.
- Lo que no es un JPEG legible, los bytes que la reescritura cambiaría al armar la foto directamente y una miniatura que no es cuadrada se rechazan con `product_photo.not_an_image`; pasar un límite, con `product_photo.too_big`. Su `checksum` se calcula siempre a partir de sus propios bytes: el SHA-256, en hexadecimal y minúsculas, de la miniatura seguida de la foto.
- El máximo de 65 fotos por Business se aplica al guardar, y el de 460.800 bytes para el cuerpo del pedido, mientras la ruta que guarda lo recibe ([El límite del cuerpo del pedido](#el-límite-del-cuerpo-del-pedido)). Los seis límites también están en `web/src/photo/photoLimits.json`, de donde los lee la pieza que achica la imagen.
- Los textos de los dos rechazos ya existen en el **Copy module**, pero todavía ninguna pantalla los muestra: "This file does not work as a photo. Choose another one." (`photoUnreadable`) y "The limit is 65 photos. Remove another product's photo to add one." (`photoLimit`, que recibe el 65 como `count`). Mientras tanto, los tres códigos de rechazo de la ruta que guarda tienen asignado el texto genérico de los rechazos (`refusals:generic`).
- Las fotos se guardan en el mismo archivo que la base de datos, con un presupuesto de 307.200 bytes entre la foto y su miniatura, para 65 fotos por Business y 4 Businesses: [dónde se guardan las fotos y cuánto pueden pesar](../adr/20261229-product-photos-live-in-the-database-file-within-a-fixed-budget.md). Un test comprueba con el código real que la copia diaria entra en su límite con ese presupuesto completo; cuánto pesa y qué no cubre la prueba está en [daily-copy.md](daily-copy.md).
- El Restore drill ya comprueba las fotos de una copia: una que falta o está dañada la hace fallar ([restore-drill.md](restore-drill.md)).

## La foto

- Un Product tiene una como máximo. Se agrega con la cámara o la galería del celular, o con un archivo en la computadora.
- Sirve cualquier imagen fija que el dispositivo pueda abrir. Se achica y se convierte en el dispositivo antes de subirla; quien vende nunca la tiene que achicar ni ve el límite de tamaño.
- Se guarda y se manda entera, sin recortes, y derecha.
- El servidor comprueba el tipo y el tamaño. Una foto guardada pesa como máximo 300 KB y no conserva ningún metadato, tampoco la ubicación.
- Nunca se sirve a otro **Business** ni sin una **Session**, y su dirección no se puede adivinar.
- Un archivo que no se puede leer como imagen no se sube, y la página dice que no sirve como foto y que se elija otro.

### Cómo se achica en el dispositivo

De la imagen elegida salen siempre las dos cosas, la foto y su miniatura en JPEG, o un solo rechazo. Nunca sale una sola de las dos ni una que pase un límite.

- **La foto** conserva sus proporciones, con cada lado redondeado al píxel y de 1 px como mínimo. **La miniatura** es un recorte cuadrado y centrado.
- Las dos salen derechas, según la orientación de la imagen, y con las zonas transparentes en blanco.
- Una imagen chica nunca se agranda, así que su miniatura puede medir menos de 256 px.
- **Si pesa demasiado**, primero baja la calidad, hasta un mínimo, y recién después bajan las dimensiones, hasta que entra. Así la foto queda más chica antes que borrosa o con bloques. La miniatura sigue la misma regla con su propio límite y sigue siendo cuadrada.
- El mínimo de calidad nunca justifica pasar un límite ni rechazar una imagen por pesada. La búsqueda siempre termina; si algo no entrara ni en el tamaño más chico posible, el resultado es el rechazo.
- **De una imagen en movimiento** queda un solo cuadro fijo, el que da el navegador, sin ningún mensaje y sin poder elegirlo.
- **El rechazo es uno solo**: vale para un archivo que el navegador no puede abrir y para cualquier falla posterior, como la de un celular sin memoria suficiente. La salida es la misma, elegir otra imagen.
- Ni el archivo, ni su nombre, su tamaño o su tipo quedan en ningún registro, y no se crea ninguna dirección `blob:` ni `data:`.

## Límite por Business

- Hasta 65 fotos, contando las de los **Archived product**s. El presupuesto de almacenamiento es de 20 MB por Business.
- En el límite, una foto nueva se rechaza con palabras simples que dicen el límite y la salida, que es quitar otra foto. No se ofrece "Try again", y el resto de la página no se ve afectado.
- Para quitar la foto de un Archived product, primero hay que restaurarlo.
- Reemplazar siempre se puede, porque no cambia la cantidad.
- El límite se cumple también cuando llegan dos fotos a la vez.
- No hay ningún medidor de uso. A nadie se le rechaza una foto por lo que guardan otros Businesses.

## Guardar, quitar y leer

- **Guardar** agrega la foto con su miniatura, o reemplaza la que había. Cada guardado le da una versión nueva, aunque la imagen sea idéntica, y la versión anterior no se puede leer más.
- **Quitar** borra la foto y su miniatura.
- **Leer** es por Product y versión, la foto y la miniatura por separado. Una foto de otro Business, desconocida, reemplazada o quitada no devuelve nada. La de un Archived product se puede leer.
- Guardar, quitar o eliminar un Product nunca toca la foto de otro Product ni la de otro Business.

Un cambio rechazado deja todo como estaba. Los motivos se comprueban en este orden:

| Orden | Caso | Al guardar | Al quitar |
|---|---|---|---|
| 1 | El Product no existe o es de otro Business; las dos situaciones responden igual | `UnknownProduct` | `UnknownProduct` |
| 2 | Es un Archived product | `ArchivedProduct` | `ArchivedProduct` |
| 3 | El Business ya tiene 65 fotos y este Product no tiene ninguna | `PhotoLimitReached` | No corresponde |
| 3 | El Product no tiene foto | No corresponde | `PhotoNotFound` |

Ningún mensaje de error lleva un id ni un dato guardado.

### Las rutas

Todas exigen una **Session** y actúan solo sobre el Business del User que la inició. De las cuatro, la página de un Product usa la que sirve la foto; ninguna pantalla llama todavía a las otras tres.

| Ruta | Si sale bien |
|---|---|
| `PUT /api/products/{product_id}/photo` | 200 con `{"version": "..."}`; la foto y su miniatura quedan agregadas, o reemplazan a las que había |
| `DELETE /api/products/{product_id}/photo` | 204; se borran la foto y su miniatura |
| `GET /api/products/{product_id}/photo/{version}` | La foto, `image/jpeg` |
| `GET /api/products/{product_id}/photo/{version}/thumbnail` | La miniatura, `image/jpeg` |

Al guardar, el pedido es un JSON con dos textos en base64, `photo` y `thumbnail`. Solo se guardan los bytes ya reescritos sin metadatos.

Los rechazos al guardar; responde el primero que corresponda, y la foto guardada, si hay una, queda como estaba:

| Orden | Caso | Respuesta |
|---|---|---|
| 1 | El cuerpo del pedido pasa los 460.800 bytes | 413 `product_photo.too_big` |
| 2 | No es JSON, o falta un campo o no es texto | La respuesta de siempre a un pedido mal formado, sin repetir lo que se mandó |
| 3 | El base64 no es válido, no es un JPEG que sirva o la miniatura no es cuadrada | 422 `product_photo.not_an_image` |
| 3 | La imagen pasa uno de sus límites | 413 `product_photo.too_big` |
| 4 | El Product no existe o es de otro Business | 404 `variety.not_found` |
| 5 | Es un Archived product | 404 `variety.archived` |
| 6 | Sería la foto 66 del Business | 409 `product_photo.limit_reached` |

La imagen se comprueba antes que el Product: una que no sirve, mandada a un Product desconocido, se rechaza por la imagen.

Los rechazos al quitar, todos 404 y en este orden:

| Orden | Caso | Código |
|---|---|---|
| 1 | El Product no existe o es de otro Business | `variety.not_found` |
| 2 | Es un Archived product | `variety.archived` |
| 3 | El Product no tiene foto, también al quitarla por segunda vez | `product_photo.not_found` |

- **Al leer hay una sola respuesta para todo lo que no está**: una versión que no es la actual (anterior, quitada, inventada o mal formada), un Product desconocido y uno de otro Business dan el mismo 404 con el mismo cuerpo, `product_photo.not_found`. Así nadie puede saber si otro Business tiene una foto.
- La foto y la miniatura salen byte por byte como se guardaron, también las de un Archived product, y con `no-store`, para que no queden guardadas en el camino.
- El `detail` de cada rechazo de estas rutas es un texto fijo, sin id, versión, tamaño ni ningún dato mandado o guardado. Ni los bytes, ni el base64, ni la versión quedan en ningún registro.
- Quitar nombra al Product y no a una versión: borra la foto que esté en ese momento, aunque otro User la acabe de reemplazar.

### El límite del cuerpo del pedido

- Al guardar, el cuerpo del pedido puede tener hasta 460.800 bytes: con 460.800 pasa y con 460.801 no.
- Se cuentan los bytes que llegan de verdad. Un `Content-Length` falso o ausente no cambia nada.
- La lectura se corta en el tramo que pasa el límite, y no se pide nada más del cuerpo.
- Un pedido sin Session que pasa el límite puede recibir el 413. Sin Session nunca se guarda nada.

### La versión en las respuestas de la API

Toda respuesta de la API que describe un Product lleva `photo_version`, que siempre está presente: la versión de su foto actual, o `null` solo cuando no tiene foto. Sirve para que una pantalla nunca muestre como actual una foto reemplazada o quitada.

| Respuesta | `photo_version` |
|---|---|
| Lista, lista de archivados y un solo Product | La versión actual de cada uno, o `null` |
| Crear | `null`, porque un Product nuevo no tiene foto |
| Editar, archivar y restaurar | La versión actual, que la acción no cambia, o `null` |

- Reemplazar la foto cambia la versión, aunque la imagen sea idéntica. Quitarla la deja en `null`.
- El Business sale de la **Session**. Ninguna respuesta lleva la versión de una foto de otro Business ni deja saber que existe.
- Si la lectura de la versión falla, falla la respuesta entera y queda el **Error record** de siempre. Nunca se convierte en `null`, porque eso diría que la foto ya no está.
- La lista suma una sola consulta, sin importar cuántos Products tenga, y ninguna si está vacía. Ninguna de estas respuestas lee los bytes de la foto ni de la miniatura.

## En la página de un Product

La sección "Photo" va debajo del bloque de estado y de las acciones, después de Today's prices y antes de Prices (decisión del dueño del 2026-12-28 sobre dejarla debajo del estado y las acciones). No se agrega nada arriba: la cabecera, el bloque de estado y las acciones se siguen viendo en el celular sin desplazarse.

### Lo que la sección ya muestra

Por ahora la sección solo muestra la foto (GH-2329, parte 1), igual en la página de un Product activo y en la de un Archived product:

| Caso | Qué se ve |
|---|---|
| Sin foto (`photo_version` en `null`) | No hay sección, ni un lugar reservado para ella |
| La foto está cargando | El título "Photo" y el área, sin ningún texto de carga |
| La foto cargó | La foto entera, sin recortes, centrada sobre un fondo liso |
| La foto no cargó | El **Attention icon** y "The photo did not load." en el área, en lugar de la imagen; el resto de la página no cambia |

- **El área** ocupa todo el ancho de la tarjeta, dentro de su margen interno, y mide 240 px de alto (decisión del dueño), igual mientras carga, cargada y fallida, así que lo que está debajo no salta. En la computadora es la misma, sin pulido dedicado (**Phone first**).
- **La foto** se ajusta al área conservando sus proporciones, hasta tocar dos de sus bordes; una más chica que el área se ve agrandada.
- **Los precios y el Stock** nunca esperan a la foto, y la foto nunca los tapa ni los reemplaza. Se ven siempre en la página, pero no quedan fijos al desplazarse.
- **El nombre accesible** de la imagen es "Photo of {product}".
- **Una falla es de una sola versión de la foto de un solo Product**: no pasa a una versión nueva ni a otro Product. Hasta que exista "Try again", la foto se vuelve a pedir recargando la página.
- La imagen se pide siempre a `/api/products/{id}/photo/{version}`, nunca a una dirección `blob:` ni `data:`.
- No hay ningún control, ni ningún texto que anuncie los que faltan.

### La sección completa

Lo que va a mostrar cuando estén las partes que agregan, reemplazan, quitan y comparten:

| Caso | Qué muestra la sección |
|---|---|
| Sin foto | Cómo agregar una, sin acciones de compartir |
| Con foto, se puede compartir y el dispositivo comparte archivos | La foto entera, Share, Replace y Remove |
| Con foto, se puede compartir y el dispositivo no comparte archivos | La foto entera, "Save photo", "Copy text", Replace y Remove |
| Con foto y sin Current price hoy | La foto entera, una línea que dice que hoy no tiene precio en lugar de las acciones de compartir, Replace y Remove |
| Con foto y precio, pero sin Stock (agotado o sin movimientos) | Lo mismo, con una línea que dice que no hay Stock |
| Sin precio y sin Stock | El motivo del precio |
| Archived product con foto | La foto, sin acciones |
| Archived product sin foto | No hay sección Photo |

No hay una vista ampliada.

![La página de un Product en el teléfono](../assets/screens/VariedadDetalle.webp)

### Reemplazar y quitar

- **Replace** no pide confirmación. La foto anterior queda hasta que la nueva está guardada. Si dos Users la reemplazan, queda la última que se guardó.
- **Remove** pide confirmación y no tiene **Undo**.
- Una foto reemplazada o quitada deja de servirse en el acto, también para quien conservó su dirección. Cuánto sobrevive en las copias lo dice [daily-copy.md](daily-copy.md).

### Final de la vida del Product

- **Archivado**: conserva su foto, de solo lectura y sin compartir; el servidor también rechaza agregarla, reemplazarla o quitarla. Al restaurarlo vuelve como estaba.
- **Eliminado**: la foto se va con él, con la confirmación de siempre. Una foto no es **Product history**: nunca frena la eliminación ni la convierte en un archivado.
- El **Business export** incluye las fotos y la **Business removal** las borra.

## Compartir

- Hace falta un **Current price** hoy y Stock mayor que cero. Con Stock bajo se puede.
- Un **Hidden product** se puede compartir: su texto es el que le daría el Catalog si estuviera visible, y su marca no cambia.
- El texto es solo el bloque de ese Product en el **Catalog** ([catalog.md](catalog.md)): sin **Catalog header and footer**, sin `**`, en el mismo idioma que el Catalog ([catalog-language.md](catalog-language.md)) y sin VIP price.
- Share y "Copy text" comprueban el precio y el Stock en ese momento, no cuando se abrió la página. Si el Product ya no se puede compartir, no se manda ni se copia nada y la línea con el motivo ocupa el lugar de las acciones. Si no se puede obtener el texto actual, tampoco se manda ni se copia nada, y la página lo dice. Nunca se usa un precio viejo.
- Share manda la foto y el texto por la hoja de compartir del celular. Donde no se pueden compartir archivos, van "Save photo" y "Copy text" en su lugar. Es lo que pasa en la red de casa por http, porque el navegador solo comparte archivos en una dirección https; las dos acciones funcionan ahí.
- Nada se copia solo. Cerrar la hoja de compartir sin mandar no es una falla y no muestra ningún error.

Si otro User reemplaza o quita la foto mientras la página está abierta, Share y "Save photo" no envían ni guardan nada. La sección Photo pasa a mostrar la foto actual, o queda vacía con "Add photo", junto con una línea que dice que la foto cambió o se quitó y que no se compartió o no se guardó nada. La línea no agrega controles y desaparece con la siguiente acción en la sección o al salir de la página. "Copy text" no depende de la foto: un reemplazo no lo frena.

Si otro User archiva el Product mientras la página está abierta, ninguna acción de la foto tiene efecto: no se comparte, guarda, copia ni cambia nada. La página pasa a ser la del Archived product y la sección Photo muestra una sola línea, sin controles, que dice que el Product se archivó y qué no se hizo. Esa línea reemplaza a cualquier otra de la sección. Si el Product no tiene foto, la sección queda solo con su título y la línea: es la única excepción a la regla de que un Archived product sin foto no muestra la sección. La línea dura hasta salir de la página o recargarla.

## En la lista de Products

- Una miniatura con recorte centrado en las dos vistas del celular, Catalog y Stock, y en la lista de la computadora.
- Un solo marcador neutro y liso para una foto que no hay, que está cargando o que falló, sin ningún dibujo que sugiera un tipo de producto.
- La fila mide lo mismo con foto, sin foto y mientras carga.
- No agrega ninguna acción: tocar la fila abre el Product. Un lector de pantalla no anuncia la imagen, porque el nombre está al lado.
- No hay miniatura en Archived, Home, New sale ni en los selectores.

![Products en el teléfono](../assets/screens/Productos.webp)

## Carga y fallas

Ninguna de estas situaciones tapa ni frena los precios ni el Stock.

| Situación | Qué pasa |
|---|---|
| Subiendo | El área de la foto muestra que está trabajando y el resto de la página se puede usar |
| La subida falla | La página dice que la foto no está guardada. La foto elegida se conserva mientras se siga en la página, con "Try again". La anterior, si había, sigue siendo la del Product |
| La subida falla por falta de red | Lo mismo, más el **Offline notice** de siempre, sin cambios y sin ninguna acción adentro |
| Se sale antes de que se guarde | La foto elegida se descarta, sin confirmación, porque la página ya dice que no está guardada |
| Una foto guardada no carga | El área de la foto lo dice ("The photo did not load.") y ofrece "Try again", que todavía no existe: por ahora solo está el mensaje. Share y "Save photo" esperan a que cargue; "Copy text", donde se ofrece, Replace y Remove siguen disponibles |

## Almacenamiento y copias

- Dónde se guardan las fotos, el presupuesto por Business y cuántos Businesses entran en el límite de 90 MB de la copia diaria se registran en un ADR.
- **Export y removal**: el Business export lleva la foto y su miniatura en base64 (`photo_base64` y `thumbnail_base64`), iguales byte por byte a lo guardado, y cada una nombra a su Product. La Business removal las borra; las fotos de otro Business quedan como estaban y nada de ellas aparece en el archivo.
- **Borrado de verdad**: en los motores estándar de la instalación (`pysqlite`), el espacio que libera cualquier borrado, no solo el de una foto, se sobrescribe en el archivo de la base (`secure_delete`). Por eso, después de reemplazar o quitar una foto, o de eliminar su Product, los bytes de la foto anterior y de su miniatura ya no están en ese archivo. No alcanza a las copias hechas antes, como una **Sealed copy** o un Business export, y en libSQL no está verificado: ahí la foto anterior tampoco se puede leer desde la app, pero no se comprueba que sus bytes se hayan borrado.
- **Volver a una versión anterior**: mientras haya una foto guardada, sacar la tabla se rechaza, no cambia nada y el mensaje, que solo ve el Operator, no muestra ningún dato guardado. Si el que rechaza es un paso más viejo, la tabla y la versión también quedan como estaban.
- La copia diaria incluye las fotos y el **Restore drill** comprueba que no falte ninguna y que cada una coincida con su checksum. Las dos cosas pasan con cuatro Businesses en su límite, que es la cantidad supuesta para el próximo año.
- Una foto dañada en la base viva no frena la copia diaria: la copia se hace igual, y es el Restore drill el que no pasa sobre ella. No hay ninguna herramienta para repararla ni para saber cuál es; qué hace el Operator está en [restore-drill.md](restore-drill.md).
- La copia va primero: si no entran, baja el peso máximo de cada foto a 250 KB; el límite de 65 fotos por Business no baja, y nunca se deja que la copia falle.

## Lo que no hace

- No guarda varias fotos por Product, ni las ordena ni las edita.
- No deja elegir el recorte de la miniatura ni el cuadro de una imagen en movimiento.
- No achica, convierte, recorta ni endereza imágenes en el servidor: eso pasa en el dispositivo.
- No manda fotos por el bot.
- No comparte el texto solo de un Product sin foto.
- No registra cuántas veces se comparte.

## Métricas

No se registra ningún dato de uso.

- **Products con foto**: proporción de Products sin archivar que tienen una, por Business. La cuenta el Operator cuando la necesita, a partir de los datos registrados; no tiene objetivo y se lee como tendencia.
- **Mandar (criterio 1)**: en un celular real, con Telegram y WhatsApp, antes de publicar Share: menos de 30 segundos y sin perder el texto. Si una de las dos pierde el texto, el criterio no se cumple.
- **Texto correcto (criterio 2)**: tests que comparan el texto compartido con el bloque actual del Catalog, también con un cambio de precio o de Stock después de abrir la página: 100 % igual, con 0 precios viejos y 0 VIP prices.
- **Agregar o reemplazar (criterio 3)**: en un celular real con una conexión normal, menos de 1 minuto.
- **Metadatos (criterio 4)**: fotos guardadas con ubicación u otro metadato: 0. En la ruta que guarda, un test manda un JPEG con metadatos, ubicación incluida, y las dos imágenes vuelven sin ellos.
- **Precios y Stock a la vista (criterio 4)**: tests de cada estado sin foto, lento o fallido: siempre visibles, y la fila de la lista con el mismo alto. En la página de un Product, los tests cubren la foto cargada, lenta y fallida, y el Product sin foto, en uno activo y en uno archivado.
- **Export y removal (criterio 5)**: tests con una foto en cada uno de dos Businesses: 100 % de los bytes iguales en el export, 0 fotos del Business borrado que quedan en la base y 0 fotos del otro borradas o presentes en el archivo.
- **Volver a una versión anterior (criterio 5)**: tests en los dos drivers: 0 fotos perdidas.
- **Aislamiento (criterio 5)**: fotos servidas a otro Business, sin Session o después de quitarlas: 0; fotos leídas, guardadas, reemplazadas o quitadas desde otro Business: 0; fotos guardadas sin Session: 0; respuestas de la API con la versión de una foto de otro Business: 0. En las rutas, el test vale solo si el Business dueño recibe 200 en la misma dirección y, al guardar, si la imagen mandada es válida.
- **Fotos servidas enteras (criterio 5)**: tests en las rutas: 100 % de los bytes de la foto y de la miniatura iguales a los guardados, también los de un Archived product.
- **Fotos anteriores (criterio 6)**: tests en los dos drivers: 0 fotos reemplazadas, quitadas o de un Product eliminado que se puedan leer. En las rutas, el primer pedido a la dirección anterior de cualquiera de las dos imágenes ya responde 404, también justo después de reemplazarla por HTTP.
- **Borrado de verdad (criterio 6)**: tests de que `secure_delete` está activado en los motores `pysqlite`, en archivo y en memoria, y de que en un archivo `pysqlite` quedan 0 marcas de la foto anterior y de su miniatura después de reemplazar o quitar, y 0 de la foto después de eliminar el Product.
- **Límite (criterio 7)**: tests con dos guardados a la vez a partir de 64 fotos: quedan exactamente 65. En la ruta, la foto 66 responde 409 y un reemplazo con 65 sale bien.
- **Rechazos al guardar (criterio 7)**: tests en la ruta de cada rechazo, con su código y en su orden: 0 fotos cambiadas y 0 respuestas con un id, la versión, un tamaño o algo de lo que se mandó.
- **Límite del cuerpo (criterio 7)**: tests justo en el límite, un byte por encima, con un `Content-Length` falso y sin ninguno: 0 pedidos por encima del límite aceptados y 0 tramos pedidos después del que lo pasa.
- **Rechazos al quitar (criterio 7)**: tests en la ruta de cada rechazo: 0 fotos cambiadas y 0 respuestas con un id, la versión o un dato guardado.
- **Eliminar un Product**: eliminaciones frenadas o convertidas en archivado por tener una foto: 0.
- **Cualquier imagen sirve (criterio 8)**: tests con imágenes grandes, chicas, muy altas, rotadas, transparentes y pesadas: 0 resultados fuera de un límite, medidos en bytes, y 0 errores sin atrapar o búsquedas sin fin con un archivo que no sirve.
- **Aspecto de la foto achicada (criterio 8)**: a ojo, con imágenes reales y en un celular real, cuando exista el formulario: derecha, con fondo blanco donde era transparente y limpia al verla en un chat.
- **Guardar y volver a leer (criterio 9)**: tests en la ruta: el 100 % de las fotos y miniaturas válidas se leen en la versión que devolvió el guardado, y una imagen idéntica recibe una versión nueva.
- **Versión actual (criterio 10)**: tests de las siete respuestas de la API sobre un Product: 100 % con la versión actual, y 0 `null` en un Product con foto o por una lectura que falló.
- **Costo de la versión (criterio 10)**: tests que cuentan consultas: exactamente una sobre `product_photo` por lista con Products, el mismo total con uno que con tres, ninguna al crear, y 0 lecturas de los bytes de una foto o de su miniatura.
- **La foto en su página (criterio 11)**: tests de la página de un Product con una foto que ponen los propios tests (`VarietyPage.photo.test.tsx`): la sección está entre Today's prices y Prices en el 100 % de los casos con foto, activos y archivados, y en 0 sin foto; 0 fallas que pasan de un Product a otro o a una versión nueva. En un navegador real (`web/e2e/productPage.spec.ts`), con una foto muy ancha, una muy alta y una que falla: el área mide 240 px de alto y el ancho del contenido de la tarjeta antes y después de la respuesta, Prices no se mueve, y a 320 px, también con el texto al 130 %, la página no se desplaza de costado y el aviso de falla queda dentro del área. El aspecto de la foto se mira a ojo en la página dibujada.
- **Copias**: la copia diaria y el Restore drill pasan con cuatro Businesses en su límite, y una foto que falta o está dañada en la copia hace fallar el Restore drill.
