# Foto de un Product

## Jobs

- Cuando agrego una foto de un Product sacada con mi teléfono, quiero que la app conserve solo la imagen, para que nadie que alguna vez vea o reciba esa foto pueda saber dónde la saqué.
- Cuando agrego una foto de un Product sacada con mi teléfono, quiero que la app conserve solo la imagen, y una liviana, para que nadie que alguna vez vea o reciba esa foto pueda saber dónde la saqué.

## Estado actual

La app todavía no guarda ninguna foto de un Product y ninguna pantalla la ofrece: quien vende no puede agregar una foto ni nota ningún cambio. Por ahora existen dos piezas, sin ruta ni pantalla que las use:

- la que reescribe un JPEG sin sus metadatos (`rewrite_jpeg`, en `app/product_photo/domain/jpeg.py`);
- la que representa una foto lista para guardar, con sus reglas y sus límites (`ProductPhoto`, en `app/product_photo/domain/photo.py`).

Los límites también están en `web/src/photo/photoLimits.json`, para que el front use los mismos; todavía nada en el front los lee. Las partes siguientes de GH-2303 (una foto por Product) van a usar estas piezas al guardar fotos.

## Qué hace la reescritura

Vale para cualquier Business, venda lo que venda, y quien vende no tiene ninguna configuración, paso ni aviso para esto.

- **Conserva** solo lo que hace falta para mostrar la imagen, según una lista cerrada de partes permitidas del JPEG. Los datos de la imagen quedan iguales byte por byte, y el ancho y el alto son los que declara el archivo.
- **Descarta, sin rechazar el archivo**, los metadatos de aplicación (la ubicación EXIF y la miniatura que traigan adentro incluidas), los comentarios, los bytes de relleno repetidos y todo lo que venga después del primer fin de imagen, aunque sea otro JPEG. También descarta los metadatos y comentarios que estén entre las pasadas de un JPEG progresivo.
- **Rechaza entero** cualquier archivo que no pueda leer por completo: un PNG, un archivo cortado, uno en CMYK, uno con una parte que no está en la lista o con una estructura inválida. También rechaza uno que no empieza con el inicio de imagen y uno con un segundo inicio de imagen antes del primer fin de imagen, porque está dañado o trae otra imagen adentro. El rechazo es siempre `product_photo.not_an_image`, y su mensaje nombra la regla y nunca los datos. Un archivo nunca sale limpiado a medias.

Reescribir un archivo ya reescrito devuelve los mismos bytes.

Si hay que elegir, rechazar una foto es mejor que revelar una ubicación.

## Qué es una foto lista para guardar

Es una foto junto con su miniatura, las dos ya reescritas. No se puede representar una con metadatos ni una que pase un límite.

- Al recibir los dos archivos (`from_upload`), primero se reescriben y después se comprueban.
- Armarla directamente da la misma garantía: se rechaza con `product_photo.not_an_image` todo lo que la reescritura cambiaría y todo lo que no sea exactamente `bytes`.
- Las comprobaciones van en este orden: los dos archivos se pueden leer y ya están reescritos, la miniatura es cuadrada, los límites de lado y los límites de peso.
- Una miniatura que no es cuadrada se rechaza con `product_photo.not_an_image`, aunque además sea demasiado grande (300x200). Una cuadrada de menos de 256 px se acepta.
- Pasar un límite de lado o de peso se rechaza con `product_photo.too_big`. Un valor justo en el límite se acepta.
- El mensaje de un rechazo nombra la regla y nunca los tamaños ni los datos.
- Su `checksum` se calcula siempre a partir de sus propios bytes y nunca se recibe de afuera: es el SHA-256, en hexadecimal y minúsculas, de los bytes de la miniatura seguidos de los de la foto.

## Límites de la foto

| Límite | Valor | ¿Se aplica hoy? |
|---|---|---|
| Lado largo de la foto | 1600 px | Sí |
| Lado de la miniatura | 256 px | Sí |
| Peso de la miniatura | 15.360 bytes | Sí |
| Peso de la foto y la miniatura sumadas | 307.200 bytes | Sí |
| Fotos por Business | 65 | No, solo está declarado |
| Cuerpo del pedido | 460.800 bytes | No, solo está declarado |

"Sí" quiere decir que la regla se cumple al armar una foto lista para guardar, algo que todavía ninguna ruta hace.

Todos se miden sobre los archivos ya reescritos, salvo el del cuerpo del pedido. Por eso se acepta un archivo que pasa un límite de peso solo por lo que la reescritura le saca.

Los códigos `product_photo.limit_reached` (se llegó al máximo de fotos del Business) y `product_photo.not_found` (la foto no existe) ya están definidos, pero todavía nada los usa.

## Límites conocidos

- Al descartar los metadatos se pierden también la orientación EXIF, los perfiles de color ICC y el APP14 de Adobe. La reescritura no promete que la foto se vea derecha ni que conserve sus colores: de eso se ocupa la parte que prepara la foto en el dispositivo.
- La imagen no se decodifica. Un JPEG bien formado con datos de imagen dañados pasa, y no se detectan bytes escondidos dentro de datos de imagen o de tablas válidos.
- Compartir los límites con el front no garantiza que una pantalla prepare fotos que los cumplan: eso se juzga en la parte que construya la pantalla.

## Métricas

Todavía no hay nada que medir en uso, porque nadie puede llegar a estas piezas. Se juzgan con sus tests:

- Ningún archivo aceptado sale con ubicación, comentarios, metadatos entre pasadas ni bytes después del fin de la imagen, tampoco la foto ni la miniatura de una foto lista para guardar.
- Los datos de la imagen quedan iguales byte por byte, y se aceptan JPEG comunes, de base y progresivos, con al menos uno hecho por un codificador real.
- Todo archivo que incumple una regla de la reescritura se rechaza con `product_photo.not_an_image`.
- Ninguna foto ni miniatura que pase un límite de lado o de peso se puede representar: cada uno de esos límites se prueba justo en el valor (se acepta) y uno por encima (`product_photo.too_big`).
- Un archivo que pasa un límite de peso solo antes de reescribirse se acepta.
- Los límites de la app y los de `photoLimits.json` son los mismos: un test falla si cambia un valor o si sobra o falta una clave.
