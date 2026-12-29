# Foto de un Product

## Jobs

- Cuando agrego una foto de un Product sacada con mi teléfono, quiero que la app conserve solo la imagen, para que nadie que alguna vez vea o reciba esa foto pueda saber dónde la saqué.

## Estado actual

La app todavía no guarda ninguna foto de un Product y ninguna pantalla la ofrece. Por ahora existe una sola pieza, sin ruta ni pantalla que la use: la que reescribe un JPEG sin sus metadatos (`rewrite_jpeg`, en `app/product_photo/domain/jpeg.py`). Las partes siguientes de GH-2303 (una foto por Product) la van a usar al guardar fotos.

## Qué hace la reescritura

Vale para cualquier Business, venda lo que venda, y quien vende no tiene ninguna configuración, paso ni aviso para esto.

- **Conserva** solo lo que hace falta para mostrar la imagen, según una lista cerrada de partes permitidas del JPEG. Los datos de la imagen quedan iguales byte por byte, y el ancho y el alto son los que declara el archivo.
- **Descarta, sin rechazar el archivo**, los metadatos de aplicación (la ubicación EXIF y la miniatura que traigan adentro incluidas), los comentarios, los bytes de relleno repetidos y todo lo que venga después del primer fin de imagen, aunque sea otro JPEG. También descarta los metadatos y comentarios que estén entre las pasadas de un JPEG progresivo.
- **Rechaza entero** cualquier archivo que no pueda leer por completo: un PNG, un archivo cortado, uno en CMYK, uno con una parte que no está en la lista o con una estructura inválida. También rechaza uno que no empieza con el inicio de imagen y uno con un segundo inicio de imagen antes del primer fin de imagen, porque está dañado o trae otra imagen adentro. El rechazo es siempre `product_photo.not_an_image`, y su mensaje nombra la regla y nunca los datos. Un archivo nunca sale limpiado a medias.

Reescribir un archivo ya reescrito devuelve los mismos bytes.

Si hay que elegir, rechazar una foto es mejor que revelar una ubicación.

## Límites conocidos

- Al descartar los metadatos se pierden también la orientación EXIF, los perfiles de color ICC y el APP14 de Adobe. La reescritura no promete que la foto se vea derecha ni que conserve sus colores: de eso se ocupa la parte que prepara la foto en el dispositivo.
- La imagen no se decodifica. Un JPEG bien formado con datos de imagen dañados pasa, y no se detectan bytes escondidos dentro de datos de imagen o de tablas válidos.

## Métricas

Todavía no hay nada que medir en uso, porque nadie puede llegar a esta pieza. Se juzga con sus tests:

- Ningún archivo aceptado sale con ubicación, comentarios, metadatos entre pasadas ni bytes después del fin de la imagen.
- Los datos de la imagen quedan iguales byte por byte, y se aceptan JPEG comunes, de base y progresivos, con al menos uno hecho por un codificador real.
- Todo archivo que incumple una regla se rechaza con `product_photo.not_an_image`.
