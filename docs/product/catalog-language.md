# Catalog language

## Jobs

- Cuando mis Customers leen un idioma distinto del que uso yo en la app, quiero que mi Business recuerde en qué idioma se escribe su Catalog, para que el Catalog de cada día salga listo para mandar sin que yo reescriba ni traduzca nada.

Por ahora el idioma se puede guardar y leer solo por la API. El job todavía no está completo: ninguna pantalla lo ofrece y el Catalog no se escribe en él. Las dos cosas son otras partes de GH-2301.

## Qué es

El Catalog language es el idioma en que la app va a escribir el Catalog de un Business para sus Customers. Cada Business tiene uno solo, `english` o `spanish`.

Es una elección propia del Business, separada de su Stored language, que es el idioma de la app. No hace del español un Selectable language.

## Cómo se comporta hoy

- Todo Business arranca con `english`: los que ya existían lo recibieron con la actualización, y uno nuevo se abre con ese valor sea cual sea su Stored language.
- El Business export lo incluye como `catalog_language`, tal como está guardado y solo para ese Business.
- Ninguna pantalla lo ofrece ni lo muestra.
- Ningún código lo lee para armar un texto. El Catalog y el Pinned catalog salen idénticos byte a byte con `english` o con `spanish`, y sus líneas fijas siguen el Shown language del Business.

### Guardarlo

Solo lo acepta el guardado del Catalog header and footer, `PUT /catalog/header-footer`, en el campo opcional `catalog_language`:

| Lo que llega | Qué pasa |
|---|---|
| `english` o `spanish` | Se guarda y se devuelve |
| Sin el campo, o con null | Se conserva el valor guardado |
| Cualquier otro valor | Se rechaza con el 422 de validación de siempre, sin un código `catalog.*` propio, y no cambia nada, tampoco el header ni el footer |
| Un header o un footer inválido | Se rechaza, y el Catalog language guardado no cambia |

Un Spreadsheet import conserva el valor guardado.

### Leerlo

Lo devuelve, como `catalog_language`, toda respuesta de la API que trae el Catalog: `GET /catalog`, `PUT /catalog/header-footer` y `PUT /catalog/products/{product_id}`.

### Los Businesses nunca se mezclan

El Business sale de la Session, nunca de la solicitud. La elección de un Business nunca cambia ni revela la de otro.

## El valor nunca se supone

- La base de datos rechaza una fila sin Catalog language; no hay un valor por defecto que complete el hueco.
- Un valor guardado distinto de `english` y `spanish` nunca se lee como `english`: leer el Catalog por la API falla. Publicar en Telegram no lo lee, así que no se ve afectado, y el Business export lo copia tal como está.

## Volver a la versión anterior

Si el Operator vuelve a la versión anterior a la que empezó a guardar el Catalog language, se pierde solo esa elección, aunque sea `spanish`, y nada lo frena por eso. Todos los demás registros se conservan, incluidas las Sales y las filas que las referencian.

Para volver más atrás de una revisión que puede negarse, como la `0038`, el Operator tiene que ir de a una revisión por vez.

## Fuera de alcance por ahora

- Elegir o mostrar el Catalog language en una pantalla.
- Escribir el Catalog en el idioma elegido. La disposición en español ya está definida en [Catalog](catalog.md), pero ningún Business puede recibirla.
- Traducir la app o el texto propio de quien vende.

## Métricas

Todavía no hay un uso que medir, porque ninguna pantalla ofrece la elección. Se juzga con los tests:

- **La elección se recuerda**: un guardado con `spanish` lo guarda y las tres respuestas lo devuelven; uno posterior sin el campo o con null, o un Spreadsheet import, lo conserva; uno con `english` lo vuelve a cambiar.
- **Nadie ve una diferencia todavía**: el texto del Catalog y el que se publica en Telegram son idénticos byte a byte con los dos valores.
- **Nada queda a medias**: un idioma desconocido, o un header o un footer inválido, no cambia ni el idioma ni el header y el footer.
- **Nada se filtra**: el guardado de un Business nunca cambia el valor de otro.
- **El contrato de la API solo suma**: el campo nuevo de la respuesta no rompe a ningún cliente.
- Todo Business nuevo arranca con `english` guardado, y los que ya existían lo recibieron con la actualización.
- El Business export muestra el valor guardado, solo para ese Business.
- Ningún registro perdido al volver a la versión anterior, salvo la elección del Catalog language.

Supuesto que nadie observó: quienes tienen Customers que leen español reescriben el texto a mano fuera de la app, o lo mandan mezclado.
