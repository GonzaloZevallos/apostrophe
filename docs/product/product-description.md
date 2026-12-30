## Jobs

- When one of my Products has something Customers should know that its name, price and the other Catalog attributes don't say, I want to write it once on that Product, in my own words, so Customers read it in the Catalog before they ask and I don't repeat it message by message.
- When I open one of my Products, live or archived, I want to read the whole description saved on it, exactly as it is saved, so I can tell whether it still holds or needs fixing before a Customer reads it, or before I restore the Product.

El segundo afina el primero para la página del Product; no es un job nuevo (GH-2302, parte 3).

Estos jobs se cumplen solo a medias. Una Product description guardada ya llega al texto del Catalog y se lee en la página de su Product, que es la mitad de la lectura. La mitad de la escritura sigue sin cumplirse: nadie puede cargar una todavía, así que quien vende no puede usarla.

Supuesto, no observado: hoy quien vende mete lo que entra en el Aroma (una línea, hasta 200 caracteres), pone texto general en el Catalog header and footer o contesta por mensaje privado. También es un supuesto la necesidad de revisarla en la página del Product, porque nadie puede guardar una todavía.

# Product description

## Qué es

La Product description es un texto libre y opcional de un Product, de hasta 500 caracteres y varias líneas. Es uno de sus Catalog attributes y no reemplaza al Aroma. En la documentación y en el código se nombra siempre con las dos palabras.

En la app se lee "Description": es la etiqueta de su fila en la página del Product, donde repetir "Product" no agrega nada.

## Qué se puede hacer hoy

- Ninguna ruta ni pantalla la acepta: nadie puede cargar una todavía.
- Si hay una guardada, se lee entera en la página de su Product, activo o archivado.
- Si hay una guardada, cierra el bloque de su Product en el texto del Catalog.
- `GET /catalog` y `GET /catalog/archived` devuelven siempre, como `description`, la de cada Product, como texto o `null`, y solo a su propio Business. La traen también las respuestas de `PUT /catalog/header-footer` y `PUT /catalog/products/{product_id}`, que devuelven el Catalog.
- El `text` de `GET /catalog` y el texto de un solo Product (product-catalog-text.md) la incluyen además como parte del bloque.
- Sale en el Business export.

## En la página del Product

- Es la última fila de "In the catalog", después de Aroma/flavor, de solo lectura, en la página activa y en la archivada (varieties.md). En la archivada, los atributos que nunca se fijaron siguen sin mostrarse y ella es la última fila que se ve.
- Lleva la etiqueta "Description" arriba del texto y ocupa todo el ancho de la sección, con el mismo estilo de etiqueta y valor que las demás filas.
- Muestra el texto entero, tal como está guardado, con sus saltos de línea y sin "see more".
- Es texto plano: un link no se puede tocar y los `**` quedan a la vista. La página muestra lo guardado; no es una vista previa del Catalog.
- Una palabra o un link largo se parte dentro de la sección y nunca hace que la página se desplace de costado, en el celular ni en la computadora.
- Depende solo de que haya una guardada. Se muestra igual en un Product oculto, agotado o sin precio, y con cualquier Catalog language, también `spanish`, cuyo texto del Catalog no la lleva.
- Sin ninguna guardada no hay fila, etiqueta ni "—", a diferencia de los demás atributos de un Product activo, y la página se ve como siempre. Tampoco hay ninguna indicación de cómo agregar una.
- Si falla la lectura de los Catalog attributes, la página se comporta como en cualquier falla de esa lectura (varieties.md) y no dice nada sobre la Product description.

El dueño aceptó esta fila como diferencia con los dibujos `ProductoDetalle`, `VariedadArchivada` y `VariedadArchivadaCompu` (2026-12-30).

Las imágenes muestran las dos páginas sin ninguna Product description guardada, así que la fila no se ve en ellas:

![La página de un Product en el teléfono](../assets/screens/VariedadDetalle.webp)

![La página de un Archived product en el teléfono](../assets/screens/VariedadArchivada.webp)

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
- Su texto nunca va a la consola ni al almacenamiento del navegador.
- Una guardada viaja a Telegram con el Catalog, porque es parte de su texto.

## Métricas

Se juzgan con los tests y los controles, sin medir el uso, porque nadie puede cargar una todavía.

- Una Product description guardada cierra el bloque de su Product, con sus saltos de línea y sus líneas en blanco: 100% de aprobación con y sin emoji, Indica share, Aroma y Bulk price.
- Quien vende y sus Customers no notan nada: sin ninguna guardada, el texto del Catalog de todo el conjunto de referencia tiene 0 diferencias de bytes. El de la Spanish layout es el mismo con una y sin ella.
- El límite es exacto: 500 caracteres se aceptan y 501 se rechazan, también con emoji y saltos de línea.
- Ninguna Product description guardada se pierde ni cambia sin aviso: guardar los demás Catalog attributes, archivar y restaurar la conservan, y volver a la versión anterior se rechaza mientras haya alguna.
- El Business export la lleva exactamente como está guardada.
- `GET /catalog` y `GET /catalog/archived` devuelven la guardada, o `null` si no hay ninguna: 100% de aprobación.
- Su texto aparece cero veces en mensajes de error, en líneas de log, en la consola y el almacenamiento del navegador, y en el Catalog de otro Business.
- **Completa en la página del Product**: un Product activo y uno archivado con una guardada muestran todo el texto, con sus saltos de línea, como última fila de "In the catalog", también si está oculto, agotado o sin precio.
- **Entra en todo ancho**: con 500 caracteres, saltos de línea y un link largo sin espacios, la página nunca se desplaza de costado en un celular de 320 px ni en la computadora, en claro y oscuro. Los tests del navegador (`web/e2e/productPage.spec.ts`) lo comprueban a 320 px y a 1280 px, en la página activa y en la archivada.
- **Nada cambia sin una**: la página de un Product sin Product description se ve exactamente como antes, sin fila, etiqueta ni "—".
- **Mobile check**: recorre la página del Product con ese texto largo, no informa nada nuevo y ninguna lista de infractores crece.

## Fuera de alcance

- Cargarla o editarla desde una ruta o una pantalla, y cualquier indicación de cómo agregar una: una tarea posterior.
- Links que se puedan tocar o negrita con formato en la página del Product.
- Mostrarla en la Spanish layout.
- Acortarla, o revisar si sus `**` tienen pareja.
