# Catalog language

## Jobs

- Cuando mis Customers leen un idioma distinto del que uso yo en la app, quiero que mi Business recuerde en qué idioma se escribe su Catalog, para que el Catalog de cada día salga listo para mandar sin que yo reescriba ni traduzca nada.

Por ahora la app solo guarda el idioma. El job todavía no está completo: nadie puede elegirlo y el Catalog no se escribe en él.

## Qué es

El Catalog language es el idioma en que la app va a escribir el Catalog de un Business para sus Customers. Cada Business tiene uno solo, `english` o `spanish`.

Es una elección propia del Business, separada de su Stored language, que es el idioma de la app. No hace del español un Selectable language.

## Cómo se comporta hoy

- Todo Business tiene `english`: los que ya existían lo recibieron con la actualización, y uno nuevo se abre con ese valor sea cual sea su Stored language.
- Guardar el Catalog header and footer sin indicar un Catalog language, o correr un Spreadsheet import, deja el valor guardado como está.
- El Business export lo incluye como `catalog_language`, tal como está guardado y solo para ese Business. Por ahora el Operator es el único que lo ve.
- La API todavía no lo acepta ni lo devuelve, y ninguna pantalla lo ofrece.
- Ningún código lo lee para armar un texto. El Catalog y el Pinned catalog salen igual que antes, y sus líneas fijas siguen el Shown language del Business.

## El valor nunca se supone

- La base de datos rechaza una fila sin Catalog language; no hay un valor por defecto que complete el hueco.
- Un valor distinto de `english` y `spanish` nunca se lee como `english`: el código que lo interprete tiene que fallar. Hoy ningún código lo interpreta, y el Business export lo copia tal como está.

## Volver a la versión anterior

Si el Operator vuelve a la versión anterior, se pierde solo la elección del Catalog language, aunque sea `spanish`, y nada lo frena por eso. Todos los demás registros se conservan, incluidas las Sales y las filas que las referencian.

Para volver más atrás de una revisión que puede negarse, como la `0038`, el Operator tiene que ir de a una revisión por vez.

## Fuera de alcance por ahora

- Elegir el Catalog language, por la API o en una pantalla.
- Escribir el Catalog en el idioma elegido. La disposición en español ya está definida en [Catalog](catalog.md), pero ningún Business puede recibirla.
- Traducir la app o el texto propio de quien vende.

## Métricas

Todavía no hay un uso que medir, porque nadie puede elegir el idioma. Esta parte se juzga con los tests:

- Todos los Businesses, existentes y nuevos, tienen `english` guardado.
- Ningún cambio en el texto del Catalog, el Pinned catalog, el contrato de la API ni los demás datos guardados.
- El Business export muestra el valor guardado, solo para ese Business.
- Ningún registro perdido al volver a la versión anterior, salvo la elección del Catalog language.

Supuesto que nadie observó: quienes tienen Customers que leen español reescriben el texto a mano fuera de la app, o lo mandan mezclado.
