## Jobs

- When one of my Products has something Customers should know that its name, price and the other Catalog attributes don't say, I want to write it once on that Product, in my own words, so Customers read it in the Catalog before they ask and I don't repeat it message by message.

Este job se cumple solo a medias. Una Product description guardada ya llega al texto del Catalog, que es la mitad de la lectura. La mitad de la escritura sigue sin cumplirse: nadie puede cargar una todavía, así que quien vende no puede usarla.

Supuesto, no observado: hoy quien vende mete lo que entra en el Aroma (una línea, hasta 200 caracteres), pone texto general en el Catalog header and footer o contesta por mensaje privado.

# Product description

## Qué es

La Product description es un texto libre y opcional de un Product, de hasta 500 caracteres y varias líneas. Es uno de sus Catalog attributes y no reemplaza al Aroma. Se nombra siempre con las dos palabras.

En la app todavía no tiene palabra propia.

## Qué se puede hacer hoy

- Ninguna ruta ni pantalla la acepta: nadie puede cargar una todavía.
- Si hay una guardada, cierra el bloque de su Product en el texto del Catalog.
- `GET /catalog` y `GET /catalog/archived` devuelven siempre, como `description`, la de cada Product, como texto o `null`, y solo a su propio Business. La traen también las respuestas de `PUT /catalog/header-footer` y `PUT /catalog/products/{product_id}`, que devuelven el Catalog.
- El `text` de `GET /catalog` y el texto de un solo Product (product-catalog-text.md) la incluyen además como parte del bloque.
- Sale en el Business export.

## La regla del texto

- Los saltos de línea CRLF y CR se convierten en LF.
- Se recorta el espacio en blanco del principio y del final. Los saltos de línea y las líneas en blanco de adentro se conservan.
- Un texto en blanco cuenta como que no hay ninguna.
- Admite hasta 500 caracteres, contados como code points, con los saltos de línea y los emoji incluidos. Uno más largo se rechaza con `catalog.description_too_long`, sin repetir el texto. Como ninguna ruta la acepta, ese rechazo todavía no le llega a nadie.
- No es la regla del Aroma, que colapsa todos los espacios en blanco en uno solo.

## Su lugar en el Catalog

- Es lo último del bloque de su Product, después de la línea de Bulk price cuando la hay, sin viñeta, etiqueta ni línea en blanco antes.
- Los `**` pasan tal como están escritos.
- Sin Product description no se agrega nada: el texto es el mismo de siempre, byte por byte.
- Nunca hace entrar un Product al Catalog: uno oculto, archivado, sin precio o sin Stock queda afuera igual.
- La Spanish layout no la muestra, y su texto es el mismo con una y sin ella.
- El texto de un solo Product la lleva igual que su bloque en el Catalog, también para un Hidden product (product-catalog-text.md).

Dos consecuencias:

- Si con ella el Catalog queda demasiado largo para Telegram, el Pinned catalog queda Out of date. La app nunca acorta una Product description.
- Un `**` sin pareja puede correr la negrita del texto que viene después (catalog.md, Marcadores de negrita).

## Cómo se guarda

- Vive en la columna `description` de la tabla `catalog_attribute`, junto con los demás Catalog attributes del Product. Es un texto de tamaño declarado 500 que puede quedar vacío (`null`).
- Los Products que ya existían no tienen ninguna.

## Qué la conserva y qué la borra

- Guardar los demás Catalog attributes la deja como estaba, traiga lo que traiga ese guardado. Si el Product todavía no tenía Catalog attributes guardados, queda sin ninguna.
- Archivar y restaurar el Product la conservan.
- Eliminar el Product la borra, junto con sus demás Catalog attributes. Solo se puede eliminar un Product sin Product history.

## Business export

El Business export la lleva exactamente como está guardada, con sus saltos de línea.

## Volver a la versión de guardado anterior

- Mientras haya alguna Product description guardada, volver a la versión anterior se rechaza antes de escribir nada: la fila, la columna y la versión quedan intactas.
- El mensaje del rechazo es fijo y nombra solo `catalog_attribute.description`.
- Si no hay ninguna guardada, se vuelve a las columnas y los valores de antes.

## Privacidad

- Es un dato propio del Business y nunca se ve desde otro, tampoco en el texto de su Catalog.
- Su texto nunca aparece en un mensaje de error ni en una línea de log, tampoco en el rechazo a volver a la versión anterior.
- Una guardada viaja a Telegram con el Catalog, porque es parte de su texto.

## Métricas

Se juzgan con los tests, sin medir el uso, porque nadie puede cargar una todavía.

- Una Product description guardada cierra el bloque de su Product, con sus saltos de línea y sus líneas en blanco: 100% de aprobación con y sin emoji, Indica share, Aroma y Bulk price.
- Quien vende y sus Customers no notan nada: sin ninguna guardada, el texto del Catalog de todo el conjunto de referencia tiene 0 diferencias de bytes. El de la Spanish layout es el mismo con una y sin ella.
- El límite es exacto: 500 caracteres se aceptan y 501 se rechazan, también con emoji y saltos de línea.
- Ninguna Product description guardada se pierde ni cambia sin aviso: guardar los demás Catalog attributes, archivar y restaurar la conservan, y volver a la versión anterior se rechaza mientras haya alguna.
- El Business export la lleva exactamente como está guardada.
- `GET /catalog` y `GET /catalog/archived` devuelven la guardada, o `null` si no hay ninguna: 100% de aprobación.
- Su texto aparece cero veces en mensajes de error, en líneas de log y en el Catalog de otro Business.

## Fuera de alcance

- Cargarla o editarla desde una ruta o una pantalla: una tarea posterior.
- Mostrarla en la Spanish layout.
- Acortarla, o revisar si sus `**` tienen pareja.
