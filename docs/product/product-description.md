## Jobs

- **Cuando** uno de mis Products tiene algo que los Customers deberían saber y que ni su nombre, ni su precio, ni los demás Catalog attributes dicen, **quiero** escribirlo una sola vez en ese Product, con mis palabras, desde el celular, y corregirlo o sacarlo cuando deja de ser cierto, **para que** los Customers lo lean en el Catalog antes de preguntar y yo no lo repita mensaje por mensaje.
- **Cuando** abro uno de mis Products, activo o archivado, **quiero** leer entera la descripción que tiene guardada, exactamente como está guardada, **para** saber si sigue valiendo o hay que corregirla antes de que la lea un Customer, o antes de restaurar el Product.

El segundo afina el primero para la página del Product; no es un job nuevo (GH-2302, parte 3).

Quien vende escribe, cambia y borra la Product description desde la página del Product, en el celular y en la computadora, con el mismo formulario. El celular marca la prioridad (**Phone first**); la computadora no tiene pulido dedicado.

Supuesto, no observado: antes de tener el campo, quien vende metía lo que entraba en el Aroma (una línea, hasta 200 caracteres), ponía texto general en el Catalog header and footer o contestaba por mensaje privado. También es un supuesto la necesidad de revisarla en la página del Product.

# Product description

## Qué es

La Product description es un texto libre y opcional de un Product, de hasta 500 caracteres y varias líneas. Es uno de sus Catalog attributes y no reemplaza al Aroma. En la documentación y en el código se nombra siempre con las dos palabras.

En la app se lee "Description": es la etiqueta de su fila en la página del Product y la de su campo en el formulario, donde repetir "Product" no agrega nada.

## Qué se puede hacer hoy

- Quien vende la escribe, la cambia y la borra en el formulario "Edit" de "In the catalog", en la página del Product.
- `PUT /catalog/products/{product_id}` la guarda, la cambia y la borra, con el campo opcional `description`. El formulario manda siempre ese campo.
- Si hay una guardada, se lee entera en la página de su Product, activo o archivado.
- Si hay una guardada, cierra el bloque de su Product en el texto del Catalog.
- `GET /catalog` y `GET /catalog/archived` devuelven siempre, como `description`, la de cada Product, como texto o `null`, y solo a su propio Business. La traen también las respuestas de `PUT /catalog/header-footer` y `PUT /catalog/products/{product_id}`, que devuelven el Catalog.
- El `text` de `GET /catalog` y el texto de un solo Product (product-catalog-text.md) la incluyen además como parte del bloque.
- Sale en el Business export.

## En el formulario "Edit"

Es el formulario de los Catalog attributes de un Product activo (varieties.md). Un Archived product no lo tiene.

**El campo**

- "Description" es un campo de varias líneas, el último del formulario, después de Aroma/flavor.
- Arranca con el texto guardado, o vacío si no hay ninguno.
- No lleva texto de ejemplo, línea de ayuda, "(optional)" ni cuenta de caracteres.
- En la computadora, el formulario se trae a la vista al abrirlo, y al cerrarlo o guardar la página vuelve a donde estaba (varieties.md).

**Al guardar**

- "Save the catalog" manda el texto exactamente como está en el campo; lo normaliza el servidor (La regla del texto). Muestra "Catalog saved", y la página del Product muestra el texto con sus saltos de línea.
- Vaciar el campo, o dejar solo espacio en blanco, y guardar la borra: la fila desaparece de la página.
- Si solo cambió otro atributo, se manda de vuelta el texto con el que se abrió el formulario, así que la guardada queda igual. Si otro User la cambió mientras tanto, vale el último guardado, como en los demás campos.
- Cerrar con una Product description sin guardar pregunta antes de descartar, como con los demás campos.

**Si es demasiado larga**

- El límite lo decide solo el servidor. El campo nunca corta un texto pegado y el botón nunca se bloquea por el largo.
- El rechazo "The description is too long" se muestra bajo el campo. En el celular queda a la vista, arriba del botón fijo, después de cada toque rechazado.
- No se guarda nada de ese pedido, tampoco los demás atributos cambiados en el mismo formulario, y todo lo tipeado sigue ahí.
- Tipear en Description quita ese rechazo, y solo un rechazo que sea de Description. Con el texto en 500 caracteres o menos, se guarda.

El formulario no dice nada sobre la Spanish layout, que no muestra la Product description.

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

## En la página del Product

- Es la última fila de "In the catalog", después de Aroma/flavor, de solo lectura, en la página activa y en la archivada (varieties.md). En la archivada, los atributos que nunca se fijaron siguen sin mostrarse y ella es la última fila que se ve.
- Lleva la etiqueta "Description" arriba del texto y ocupa todo el ancho de la sección, con el mismo estilo de etiqueta y valor que las demás filas.
- Muestra el texto entero, tal como está guardado, con sus saltos de línea y sin "see more".
- Es texto plano: un link no se puede tocar y los `**` quedan a la vista. La página muestra lo guardado; no es una vista previa del Catalog.
- Una palabra o un link largo se parte dentro de la sección y nunca hace que la página se desplace de costado, en el celular ni en la computadora.
- Depende solo de que haya una guardada. Se muestra igual en un Product oculto, agotado o sin precio, y con cualquier Catalog language, también `spanish`, cuyo texto del Catalog no la lleva.
- Sin ninguna guardada no hay fila, etiqueta ni "—", a diferencia de los demás atributos de un Product activo, y la página se ve como siempre. La página no dice cómo agregar una: el campo aparece al abrir "Edit".
- Si falla la lectura de los Catalog attributes, la página se comporta como en cualquier falla de esa lectura (varieties.md) y no dice nada sobre la Product description.

El dueño aceptó esta fila como diferencia con los dibujos `ProductoDetalle`, `VariedadArchivada` y `VariedadArchivadaCompu` (2026-12-30).

Las imágenes muestran las dos páginas sin ninguna Product description guardada, así que la fila no se ve en ellas:

![La página de un Product en el teléfono](../assets/screens/VariedadDetalle.webp)

![La página de un Archived product en el teléfono](../assets/screens/VariedadArchivada.webp)

## La regla del texto

- Los saltos de línea CRLF y CR se convierten en LF.
- Se recorta el espacio en blanco del principio y del final. Los saltos de línea y las líneas en blanco de adentro se conservan.
- Un texto en blanco cuenta como que no hay ninguna.
- Admite hasta 500 caracteres, contados como code points después de normalizar, con los saltos de línea y los emoji incluidos. Uno más largo se rechaza con `catalog.description_too_long`, sin repetir el texto.
- No es la regla del Aroma, que colapsa todos los espacios en blanco en uno solo.
- La aplica solo el servidor: el formulario no recorta, no normaliza ni cuenta.
- `web/src/format/description.vectors.json` tiene los casos de esta regla y los code points que se recortan.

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

- Guardar otro atributo desde el formulario la conserva, porque el formulario manda de vuelta el texto con el que se abrió.
- Por la API, guardar los demás Catalog attributes sin mandar `description` la deja como estaba. Si el Product todavía no tenía Catalog attributes guardados, queda sin ninguna.
- Vaciar el campo del formulario, o mandar `description` en `null` o en blanco, la borra.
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
- Su texto nunca aparece en un mensaje de error ni en una línea de log, tampoco en los rechazos de `PUT /catalog/products/{product_id}`, en el del formulario ni en el rechazo a volver a la versión anterior.
- Su texto nunca va a la consola ni al almacenamiento del navegador, tampoco mientras se tipea.
- Una guardada viaja a Telegram con el Catalog, porque es parte de su texto.

## Métricas

Se juzgan con los tests y los controles, sin medir el uso.

- **Se carga desde la página**: desde el formulario "Edit", escribir una, cambiarla, vaciarla y dejar solo espacio en blanco terminan en "Catalog saved", y la página muestra el texto con sus saltos de línea o ninguna fila. 100% de aprobación.
- **No se pierde nada tipeado**: con 501 caracteres, también con emoji y saltos de línea, el rechazo aparece bajo el campo, no se guarda ningún atributo y todo lo tipeado sigue en el formulario; un texto pegado de más de 500 queda entero; tipear en el campo quita el rechazo, y con 500 o menos se guarda. Cerrar con una sin guardar pregunta antes. 100% de aprobación.
- **El rechazo se ve en el celular**: en una ventana de 390x480, con el 422 del servidor real, el rechazo queda entero entre el encabezado fijo y el botón fijo (`web/e2e/varietySheet.spec.ts`).
- **El formulario se ve en la computadora**: en una ventana de 1024x768, con la página desplazada hasta el ícono que lo abre, "Close" y "Save the catalog" quedan a la vista al abrirlo, y al cerrarlo la página vuelve al mismo lugar (`web/e2e/varietySheet.spec.ts`).
- **Llega a los Customers**: una guardada, cambiada o borrada se ve así en el Catalog. Con Telegram simulado, cada uno de los tres cambios hace exactamente 1 edición en el lugar, 0 mensajes nuevos y 0 fijados nuevos; cuando el texto publicado no cambia, 0 ediciones; y si el Catalog pasa el límite, 0 ediciones y Out of date con `too_long`.
- **Nada cambia sin querer**: cambiar solo otro atributo en el formulario manda de vuelta la guardada sin cambios; por la API, un pedido sin el campo la conserva, y `null` o un texto en blanco la borra. 100% de aprobación.
- **Un rechazo es limpio y los Businesses no se mezclan**: después de un texto demasiado largo, un tipo equivocado, Unicode inválido, un Archived product o un Product de otro Business, la guardada es la misma de antes, no se guardó ningún otro Catalog attribute y la respuesta no repite nada del texto. 100% de aprobación.
- Una Product description guardada cierra el bloque de su Product, con sus saltos de línea y sus líneas en blanco: 100% de aprobación con y sin emoji, Indica share, Aroma y Bulk price.
- Sin ninguna guardada, el texto del Catalog de todo el conjunto de referencia tiene 0 diferencias de bytes. El de la Spanish layout es el mismo con una y sin ella.
- El límite es exacto, también por la API: 500 caracteres se aceptan y 501 se rechazan, también con emoji y saltos de línea.
- Ninguna Product description guardada se pierde ni cambia sin aviso: guardar los demás Catalog attributes, archivar y restaurar la conservan, y volver a la versión anterior se rechaza mientras haya alguna.
- El Business export la lleva exactamente como está guardada.
- `GET /catalog` y `GET /catalog/archived` devuelven la guardada, o `null` si no hay ninguna: 100% de aprobación.
- Su texto aparece cero veces en mensajes de error, en líneas de log, en la consola y el almacenamiento del navegador, y en el Catalog de otro Business.
- **Completa en la página del Product**: un Product activo y uno archivado con una guardada muestran todo el texto, con sus saltos de línea, como última fila de "In the catalog", también si está oculto, agotado o sin precio.
- **Entra en todo ancho**: con 500 caracteres, saltos de línea y un link largo sin espacios, la página nunca se desplaza de costado en un celular de 320 px ni en la computadora, en claro y oscuro. Los tests del navegador (`web/e2e/productPage.spec.ts`) lo comprueban a 320 px y a 1280 px, en la página activa y en la archivada.
- **Nada cambia sin una**: la página de un Product sin Product description se ve exactamente como antes, sin fila, etiqueta ni "—".
- **Mobile check**: recorre la página del Product con ese texto largo, no informa nada nuevo y ninguna lista de infractores crece.

## Fuera de alcance

- Una cuenta de caracteres en el formulario.
- Cargarla en New product, en el Onboarding o en un Archived product.
- Una vista previa en el formulario, recuperar un texto sin guardar o un aviso sobre la Spanish layout.
- Una indicación en la página del Product de cómo agregar una.
- Links que se puedan tocar o negrita con formato en la página del Product.
- Mostrarla en la Spanish layout.
- Acortarla, o revisar si sus `**` tienen pareja.
- Rechazar Unicode inválido en el Aroma y en el Catalog header and footer.
