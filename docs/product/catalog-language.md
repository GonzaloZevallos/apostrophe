# Catalog language

## Jobs

- Cuando mis Customers leen un idioma distinto del que uso yo en la app, quiero que el Catalog de mi Business se escriba en el de ellos, tanto en lo que mando como en lo que queda fijado, para que el Catalog de cada día salga listo para ellos sin que yo reescriba ni traduzca nada.
- Cuando el idioma en que mi Business usa la app no es el que leen mis Customers, o lo cambio, quiero que el Catalog siga en el idioma elegido para ellos, para que lo que mando y lo que queda fijado nunca cambie por una configuración que es solo sobre cómo trabajamos en la app.

"Se escriba en el de ellos" vale para el texto que escribe la app. El Catalog header and footer, los nombres de los Products y todo lo que tipeó quien vende son datos propios, y la app nunca los traduce.

El primer job todavía no está completo: el Catalog ya se escribe en el idioma elegido, pero ninguna pantalla ofrece la elección, que se guarda y se lee solo por la API. Mostrarla es otra parte de GH-2301.

El segundo es preventivo: hasta #317 el inglés es el único Selectable language, así que hoy nadie tiene el problema.

## Qué es

El Catalog language es el idioma en que la app escribe el Catalog de un Business para sus Customers. Cada Business tiene uno solo, `english` o `spanish`.

Es una elección propia del Business, separada de su Stored language, que es el idioma de la app, y es la única elección del Business que decide el idioma del texto. No hace del español un Selectable language.

## Cómo se comporta hoy

- Todo Business arranca con `english`: los que ya existían lo recibieron con la actualización, y uno nuevo se abre con ese valor sea cual sea su Stored language.
- El Business export lo incluye como `catalog_language`, tal como está guardado y solo para ese Business.
- Ninguna pantalla lo ofrece ni lo muestra.

### Qué texto da cada valor

| Catalog language guardado | Sin Forced language | Con Forced language |
|---|---|---|
| `english`, o ninguna fila guardada | La disposición de siempre, en inglés | La disposición de siempre, en la Forced language |
| `spanish` | La disposición en español, definida en [Catalog](catalog.md) | La misma, sin cambios |
| Cualquier otro valor | Falla | Falla |

- El Stored language no interviene nunca: un Business con `english` recibe el texto en inglés sea cual sea el idioma de su app.
- El valor decide el texto en todos los lugares donde se usa el Catalog: `GET /catalog`, la pantalla del Catalog, Copy, Share, Test it, Publish, el Pinned catalog y el [texto de Catalog de un Product](product-catalog-text.md). Con los mismos datos, todos dan el mismo texto; la única diferencia es cuando no hay nada para ofrecer.
- La Forced language es una herramienta del Operator para juzgar la disposición, no una elección de quien vende. Reemplaza solo el texto con `english`. Con `spanish` no cambia nada: ni el texto ni lo que recibe Telegram cuando no hay nada para ofrecer.
- Con `english` y sin Forced language, el texto es idéntico byte a byte a la referencia en inglés.
- Un Business que ya no existe responde igual que uno sin fila guardada.
- El Catalog header and footer nunca se traduce ni se reescribe. Los valores por defecto de un Business nuevo siguen su Stored language ([Stored language](stored-language.md)).
- Este es el único documento que dice de dónde sale el idioma del texto con `english`. Los demás enlazan acá.

### Cuando cambia el idioma de la app

- El texto del Catalog no cambia.
- Un Pinned catalog al día no recibe ninguna edición.
- Si una edición anterior del Pinned catalog había fallado, el cambio la reintenta exactamente una vez, sin ningún mensaje nuevo.

### Cuando no hay nada para ofrecer, con `spanish`

- `GET /catalog` no trae texto.
- Telegram recibe solo el header y el footer de quien vende. Si los dos están en blanco, recibe "Nothing to offer for now.", en inglés.

### Guardarlo

Solo lo acepta el guardado del Catalog header and footer, `PUT /catalog/header-footer`, en el campo opcional `catalog_language`:

| Lo que llega | Qué pasa |
|---|---|
| `english` o `spanish` | Se guarda y se devuelve |
| Sin el campo, o con null | Se conserva el valor guardado |
| Cualquier otro valor | Se rechaza con el 422 de validación de siempre, sin un código `catalog.*` propio, y no cambia nada, tampoco el header ni el footer |
| Un header o un footer inválido | Se rechaza, y el Catalog language guardado no cambia |

Un Spreadsheet import conserva el valor guardado.

### Qué pasa con el Pinned catalog al guardarlo

Un guardado dispara la Upkeep de siempre ([Pinned catalog](pinned-catalog.md)):

- Si el texto cambia, el Pinned catalog recibe exactamente 1 edición en el lugar, sin ningún mensaje nuevo y sin pedir otro Test send.
- Un solo guardado que cambia el header, el footer y el idioma juntos también hace exactamente 1 edición.
- Si el texto queda idéntico, no hay ninguna edición.

Un Business que ya tenía guardado `spanish` cuando el valor empezó a tener efecto ve el español en la pantalla del Catalog enseguida. Su Pinned catalog cambia con la Upkeep normal: en el próximo cambio que la dispare o, a más tardar, al comenzar el día siguiente. No hay ningún paso especial.

### Leerlo

Lo devuelve, como `catalog_language`, toda respuesta de la API que trae el Catalog: `GET /catalog`, `PUT /catalog/header-footer` y `PUT /catalog/products/{product_id}`.

### Los Businesses nunca se mezclan

El Business sale de la Session, nunca de la solicitud. La elección de un Business nunca cambia ni revela la de otro. En una misma corrida de comienzo del día, dos Businesses con Catalog languages distintos reciben cada uno su propio texto.

## El valor nunca se supone

- La base de datos rechaza una fila sin Catalog language; no hay un valor por defecto que complete el hueco.
- Un valor guardado distinto de `english` y `spanish` nunca se lee como `english`, tampoco con la Forced language activada: `GET /catalog`, Test it, Publish y la Upkeep fallan. No se hace ninguna llamada a Telegram, y ningún texto del Catalog va a los logs ni a los mensajes de error. El guardado que disparó la Upkeep igual tiene éxito.
- Con ese valor también fallan `GET /pinned-catalog` y su estado, así que el Pinned catalog no se muestra como Out of date. Es una consecuencia aceptada. También falla el texto de Catalog de un Product que entra en el Catalog.
- También falla Find my chat cuando no hay un token tipeado y tiene que usar el guardado; con un token tipeado sigue funcionando. Es otra consecuencia aceptada: ninguna ruta puede guardar un valor así, e Integrations ya no puede cargar su formulario en ese caso, así que solo se llega desde una página que ya estaba abierta o por la API. La falla no guarda nada y deja el campo "Your chat" como estaba.
- El Business export copia ese valor tal como está.

## Volver a la versión anterior

Si el Operator vuelve a la versión anterior a la que empezó a guardar el Catalog language, se pierde solo esa elección, aunque sea `spanish`, y nada lo frena por eso. Todos los demás registros se conservan, incluidas las Sales y las filas que las referencian.

Para volver más atrás de una revisión que puede negarse, como la `0038`, el Operator tiene que ir de a una revisión por vez.

## Fuera de alcance por ahora

- Elegir o mostrar el Catalog language en una pantalla.
- Cambiar la redacción del texto con `english`.
- Una línea en español para cuando no hay nada para ofrecer.
- Traducir la app o el texto propio de quien vende.
- Que Find my chat siga usando el token guardado cuando el Catalog language guardado es desconocido.

## Métricas

Todavía no hay un uso que medir, porque ninguna pantalla ofrece la elección. Se juzga con los tests:

- **Listo para mandar**: con `spanish` y los mismos datos, `GET /catalog`, Test it, Publish y la Upkeep dan el mismo texto en español, sin el Bulk price cuando está desactivado y sin cambios con la Forced language activada. Sin nada para ofrecer, `GET /catalog` no trae texto y Telegram recibe solo el header y el footer, o "Nothing to offer for now." si los dos están en blanco.
- **El idioma de la app no decide**: con `english` y un Stored language distinto del inglés (el `de` de prueba), el texto tiene 0 diferencias de bytes con la referencia en inglés en `GET /catalog`, Test it, Publish y la Upkeep.
- **Cambiar la app no toca el Catalog**: un cambio del idioma de la app hace 0 ediciones con el Pinned catalog al día. Después de una edición fallida la reintenta exactamente 1 vez, con 0 mensajes nuevos.
- **La Forced language reemplaza solo el inglés**: activada, el texto con `english` la usa y el de `spanish` no cambia.
- **Cada valor, su respuesta**: sin fila, con `english`, con `spanish` y con un valor desconocido, cada caso con y sin Forced language, la respuesta es la de la tabla. Un Business que ya no existe responde como uno sin fila.
- **Sin trabajo extra**: un guardado que cambia el texto hace exactamente 1 edición, 0 mensajes nuevos y no pide otro Test send; uno que lo deja idéntico hace 0 ediciones.
- **Nadie más lo nota**: quien usa la app en inglés no ve ninguna diferencia; dos Businesses con idiomas distintos reciben cada uno el suyo en la misma corrida de comienzo del día.
- **Nunca se adivina**: con un valor desconocido, `GET /catalog`, Test it, Publish y la Upkeep fallan, con 0 llamadas a Telegram y ningún texto del Catalog en el log.
- **La elección se recuerda**: un guardado con `spanish` lo guarda y las tres respuestas lo devuelven; uno posterior sin el campo o con null, o un Spreadsheet import, lo conserva; uno con `english` lo vuelve a cambiar.
- **Nada queda a medias**: un idioma desconocido, o un header o un footer inválido, no cambia ni el idioma ni el header y el footer.
- **Nada se filtra**: el guardado de un Business nunca cambia el valor de otro.
- **El contrato de la API solo suma**: el campo nuevo de la respuesta no rompe a ningún cliente.
- Todo Business nuevo arranca con `english` guardado, y los que ya existían lo recibieron con la actualización.
- El Business export muestra el valor guardado, solo para ese Business.
- Ningún registro perdido al volver a la versión anterior, salvo la elección del Catalog language.

Supuesto que nadie observó: quienes tienen Customers que leen español reescriben el texto a mano fuera de la app, o lo mandan mezclado. Una versión reescrita a mano nunca llega al Pinned catalog, porque la Upkeep edita ese mensaje a partir del texto de la app.
