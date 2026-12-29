# Product description

## Jobs

- When one of my Products has something Customers should know that its name, price and the other Catalog attributes don't say, I want to write it once on that Product, in my own words, so Customers read it in the Catalog before they ask and I don't repeat it message by message.

Este job todavía no se cumple. Por ahora la Product description solo tiene dónde guardarse y sale en el Business export: nadie puede cargar una todavía y el Catalog todavía no la muestra.

Supuesto, no observado: hoy quien vende mete lo que entra en el Aroma (una línea, hasta 200 caracteres), pone texto general en el Catalog header and footer o contesta por mensaje privado.

## Qué es

La Product description es un texto libre y opcional de un Product, de hasta 500 caracteres y varias líneas. Es uno de sus Catalog attributes y no reemplaza al Aroma. Se nombra siempre con las dos palabras.

## Qué se puede hacer hoy

- Ninguna ruta ni pantalla la acepta: nadie puede cargar una todavía.
- Ninguna lectura de la API la devuelve.
- El Catalog todavía no la muestra, y su texto es el mismo de siempre, byte por byte.
- Sale solo en el Business export.

En la app todavía no tiene palabra propia.

## Cómo se guarda

- Vive en la columna `description` de la tabla `catalog_attribute`, junto con los demás Catalog attributes del Product. Es un texto de tamaño declarado 500 que puede quedar vacío (`null`).
- Los 500 caracteres son el tamaño declarado: todavía no hay ninguna regla que rechace un texto más largo.
- Los Products que ya existían no tienen ninguna, y ningún otro valor guardado cambia.

## Qué la conserva y qué la borra

- Guardar los demás Catalog attributes la deja como estaba.
- Archivar y restaurar el Product la conservan.
- Eliminar el Product la borra, junto con sus demás Catalog attributes. Solo se puede eliminar un Product sin Product history.

## Business export

El Business export la lleva exactamente como está guardada, con sus saltos de línea.

## Volver a la versión de guardado anterior

- Mientras haya alguna Product description guardada, volver a la versión anterior se rechaza antes de escribir nada: la fila, la columna y la versión quedan intactas.
- El mensaje del rechazo es fijo y nombra solo `catalog_attribute.description`.
- Si no hay ninguna guardada, se vuelve a las columnas y los valores de antes.

## Privacidad

- Es un dato propio del Business y nunca se ve desde otro.
- Su texto nunca aparece en un mensaje de error ni en una línea de log, tampoco en el rechazo a volver a la versión anterior.
- Por ahora no se manda a Telegram, porque el Catalog no la muestra.

## Métricas

Se juzgan con los tests, sin medir el uso, porque nadie puede cargar una todavía.

- Ninguna Product description guardada se pierde ni cambia sin aviso: guardar los demás Catalog attributes, archivar y restaurar la conservan, y volver a la versión anterior se rechaza mientras haya alguna.
- El Business export la lleva exactamente como está guardada.
- Quien vende y sus Customers no notan nada: el texto de todo Catalog es idéntico byte por byte y ningún otro valor guardado cambia.
- Su texto aparece cero veces en mensajes de error y en líneas de log.
