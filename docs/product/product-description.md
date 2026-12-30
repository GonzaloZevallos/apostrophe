## Jobs

- When one of my Products has something Customers should know that its name, price and the other Catalog attributes don't say, I want to write it once on that Product, in my own words, so Customers read it in the Catalog before they ask and I don't repeat it message by message.

Este job se cumple solo a medias. Una Product description se guarda, se cambia y se borra por la API, y la guardada llega al texto del Catalog. Pero ninguna pantalla la ofrece todavía, así que quien vende no puede cargarla desde el teléfono. El job se completa cuando una parte posterior ponga el campo en una pantalla.

Supuesto, no observado: hoy quien vende mete lo que entra en el Aroma (una línea, hasta 200 caracteres), pone texto general en el Catalog header and footer o contesta por mensaje privado.

# Product description

## Qué es

La Product description es un texto libre y opcional de un Product, de hasta 500 caracteres y varias líneas. Es uno de sus Catalog attributes y no reemplaza al Aroma. Se nombra siempre con las dos palabras.

En la app todavía no tiene palabra propia.

## Qué se puede hacer hoy

- `PUT /catalog/products/{product_id}` la guarda, la cambia y la borra, con el campo opcional `description`. Ninguna pantalla la ofrece todavía, y el formulario actual no manda el campo.
- Si hay una guardada, cierra el bloque de su Product en el texto del Catalog.
- `GET /catalog` y `GET /catalog/archived` devuelven siempre, como `description`, la de cada Product, como texto o `null`, y solo a su propio Business. La traen también las respuestas de `PUT /catalog/header-footer` y `PUT /catalog/products/{product_id}`, que devuelven el Catalog.
- El `text` de `GET /catalog` y el texto de un solo Product (product-catalog-text.md) la incluyen además como parte del bloque.
- Sale en el Business export.

## Cómo se guarda por la API

| Lo que trae `PUT /catalog/products/{product_id}` | Resultado |
|---|---|
| Sin el campo `description` | Se conserva la guardada; un Product sin ninguna sigue sin ninguna |
| `null` o un texto en blanco | Se borra |
| Hasta 500 code points después de aplicar la regla del texto | Se guarda ya normalizada; los `**` pasan tal como están |
| Más de 500 | 422 `catalog.description_too_long`; no se guarda nada del pedido, tampoco los demás Catalog attributes |
| Un Product de otro Business | 404, el mismo que para uno que no existe; su Product description no cambia |
| Un Archived product | Se rechaza como siempre, sea cual sea el largo enviado; su Product description no cambia |
| Un tipo equivocado o Unicode inválido | 422 `RequestInvalid`, igual para cualquier id de Product; no se guarda nada |

- Que el Product exista y que no esté archivado se comprueba antes de juzgar el largo y antes de escribir nada. Solo un pedido mal formado se rechaza antes.
- Ningún rechazo repite parte alguna del texto enviado.
- Cualquier User de un Business puede así poner hasta 500 caracteres de texto libre por Product a la vista de quienes leen el canal de Telegram de ese Business. No llega a ningún otro.

## La regla del texto

- Los saltos de línea CRLF y CR se convierten en LF.
- Se recorta el espacio en blanco del principio y del final. Los saltos de línea y las líneas en blanco de adentro se conservan.
- Un texto en blanco cuenta como que no hay ninguna.
- Admite hasta 500 caracteres, contados como code points después de normalizar, con los saltos de línea y los emoji incluidos. Uno más largo se rechaza con `catalog.description_too_long`, sin repetir el texto.
- No es la regla del Aroma, que colapsa todos los espacios en blanco en uno solo.
- `web/src/format/description.vectors.json` tiene los casos que comparten el servidor y el futuro contador del formulario, y los code points que se recortan.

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

## Qué pasa con el Pinned catalog

Lo mantiene al día la Upkeep de siempre (pinned-catalog.md). Con un Pinned catalog ya publicado:

- **Catalog language `english` y el Product en oferta**: guardarla, cambiarla o borrarla hace exactamente una edición en el lugar cada vez, sin enviar ni fijar otro mensaje.
- **El texto publicado no cambia**: se guarda y no hay ninguna edición. Es el caso de un Hidden product, uno sin Stock, uno sin precio hoy o un Business con Catalog language `spanish`.
- **El Catalog pasa el límite de Telegram**: se guarda, no hay edición y el Pinned catalog queda Out of date con el motivo `too_long`.

## Cómo se guarda en la base

- Vive en la columna `description` de la tabla `catalog_attribute`, junto con los demás Catalog attributes del Product. Es un texto de tamaño declarado 500 que puede quedar vacío (`null`).
- Los Products que ya existían no tienen ninguna hasta que se les guarda una.

## Qué la conserva y qué la borra

- Guardar los demás Catalog attributes sin mandar `description` la deja como estaba. Si el Product todavía no tenía Catalog attributes guardados, queda sin ninguna.
- Mandar `description` en `null` o en blanco la borra.
- La Spreadsheet import conserva la guardada (`app/catalog/adapters/import_port.py`).
- Archivar y restaurar el Product la conservan.
- Eliminar el Product la borra, junto con sus demás Catalog attributes. Solo se puede eliminar un Product sin Product history.

## Business export

El Business export la lleva exactamente como está guardada, con sus saltos de línea.

## Volver a la versión de guardado anterior

- Mientras haya alguna Product description guardada, volver a la versión anterior se rechaza antes de escribir nada: la fila, la columna y la versión quedan intactas.
- El mensaje del rechazo es fijo y nombra solo `catalog_attribute.description`.
- Si no hay ninguna guardada, se vuelve a las columnas y los valores de antes.

## Privacidad

- Es un dato propio del Business: nunca se ve ni se cambia desde otro, y tampoco aparece en el texto de su Catalog.
- Su texto nunca aparece en un mensaje de error ni en una línea de log, tampoco en los rechazos de `PUT /catalog/products/{product_id}` ni en el rechazo a volver a la versión anterior.
- Una guardada viaja a Telegram con el Catalog, porque es parte de su texto.

## Métricas

Se juzgan con los tests, a través de la API y sin medir el uso, porque quien vende todavía no puede cargar una desde una pantalla.

- **Llega a los Customers**: una guardada, cambiada o borrada por la API se ve así en el Catalog. Con Telegram simulado, cada uno de los tres cambios hace exactamente 1 edición en el lugar, 0 mensajes nuevos y 0 fijados nuevos; cuando el texto publicado no cambia, 0 ediciones; y si el Catalog pasa el límite, 0 ediciones y Out of date con `too_long`.
- **Nada cambia sin querer**: un pedido sin el campo conserva la guardada, y `null` o un texto en blanco la borra. 100% de aprobación.
- **Un rechazo es limpio y los Businesses no se mezclan**: después de un texto demasiado largo, un tipo equivocado, Unicode inválido, un Archived product o un Product de otro Business, la guardada es la misma de antes, no se guardó ningún otro Catalog attribute y la respuesta no repite nada del texto. 100% de aprobación.
- Una Product description guardada cierra el bloque de su Product, con sus saltos de línea y sus líneas en blanco: 100% de aprobación con y sin emoji, Indica share, Aroma y Bulk price.
- Sin ninguna guardada, el texto del Catalog de todo el conjunto de referencia tiene 0 diferencias de bytes. El de la Spanish layout es el mismo con una y sin ella.
- El límite es exacto, también por la API: 500 caracteres se aceptan y 501 se rechazan, también con emoji y saltos de línea.
- Ninguna Product description guardada se pierde ni cambia sin aviso: guardar los demás Catalog attributes, archivar y restaurar la conservan, y volver a la versión anterior se rechaza mientras haya alguna.
- El Business export la lleva exactamente como está guardada.
- `GET /catalog` y `GET /catalog/archived` devuelven la guardada, o `null` si no hay ninguna: 100% de aprobación.
- Su texto aparece cero veces en mensajes de error, en líneas de log y en el Catalog de otro Business.

## Fuera de alcance

- Cargarla o editarla desde una pantalla, con su campo y su contador de caracteres: una tarea posterior.
- Mostrarla en la Spanish layout.
- Acortarla, o revisar si sus `**` tienen pareja.
- Rechazar Unicode inválido en el Aroma y en el Catalog header and footer.
