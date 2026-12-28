## Jobs

- Cuando agrego un Product, quiero decir por qué se vende mientras lo creo, para poder ponerle precio, cargarle stock y venderlo en esa Unit desde el principio, sin tener que corregirlo después.
- Cuando uno de mis Products no se vende por peso, quiero decir por qué se vende, para poder ponerle precio, cargarle stock y venderlo en esa Unit.
- Cuando pongo un precio nuevo en un Product que no vendo por gramo, quiero que el formulario me pida cada valor en la Unit de ese Product, para escribir bien el precio y el Bulk minimum la primera vez, sin tener que descifrar qué quiere decir el formulario.
- Cuando pongo un precio nuevo con Bulk price en un Product que no vendo por gramo y me equivoco en su Bulk minimum, quiero que el formulario me diga qué ingresar según cómo se mide ese Product, para corregirlo y guardar el precio sin adivinar.
- Cuando un cliente me pregunta cuánto cuesta algo, o reviso mis precios en el celular, quiero que cada precio de la lista de Products diga por qué Unit es, en la Unit propia de ese Product, para pasarlo bien sin abrir el Product ni acordarme de cómo lo vendo.
- Cuando abro la página de un Product en el celular para ver a cuánto lo vendo hoy, quiero que el List price diga qué compra ese monto (una unidad, un kilo, un gramo), para pasar o confirmar el precio sin tener que deducir la Unit ni leer una equivocada.
- Cuando reviso cuánto me costó una Stock entry de un Product, o estoy por eliminar uno de sus precios, quiero que el monto nombre la Unit en la que vendo ese Product, para confiar en la cifra y decidir si elimino sin traducirla de gramos en la cabeza.
- Cuando miro el precio de un Product mientras configuro mi Business o registro una Sale, quiero que nunca nombre una Unit en la que ese Product no se vende, para confiar en la cifra y cobrarla sin dudar.
- Cuando leo un precio en la app, venda lo que venda y lo mida como lo mida, quiero que su Unit sea la propia de ese Product, para confiar en el precio y no leer nunca "per gram" ni "x g" al lado de algo que se vende por unidad, por litro o de cualquier otra forma. (Las pantallas ya lo cumplen; lo sostiene en el tiempo la prueba de "La prueba que lo cuida".)

# Unit de un Product

El vendedor elige en qué **Unit** se vende un Product al crearlo, en el formulario "New product", y la ve en la página del Product. Mientras el Product no tenga Product history, la puede cambiar desde el formulario "Edit product". Después queda bloqueada, y la pantalla dice por qué. El formulario "New price" de un Product existente pide, lee y rechaza su Bulk minimum en esa Unit, y la nombra en la ayuda del List price. La lista de Products, el bloque de estado de la página del Product y la línea del precio guardado en el Onboarding escriben el precio de cada Product en su propia Unit, y también la nombran el aviso antes de eliminar un precio y el costo de cada Stock entry en la página del Product. La etiqueta del List price en Today's prices, en la página del Product, también la nombra.

Este archivo define la elección de la Unit en pantalla y al crear un Product por la API, cómo se escribe un precio con su Unit y, en el formulario de precio, las etiquetas, las ayudas, el teclado y los rechazos que dependen de la Unit. Las reglas del servidor sobre cantidades y decimales están en `quantity.md`, y el resto de la página del Product en `varieties.md`. Si otro archivo de `docs/product/` o el glosario todavía dice que ninguna pantalla deja elegir o cambiar la Unit, dice que todo Product está o nace en `gram` o que ninguna ruta de alta deja fijar otra Unit, nombra el lápiz "Edit name", da "Check the grams entered" como único texto del Bulk minimum en el formulario de precio, o da la etiqueta o las ayudas en gramos como las únicas de ese formulario, vale lo que dice este.

## Las siete Units

| Clave | Nombre en pantalla | Abreviatura | Decimales |
|---|---|---|---|
| `unit` | Unit | u | 0 |
| `gram` | Gram | g | 2 |
| `kilogram` | Kilogram | kg | 2 |
| `liter` | Liter | l | 2 |
| `milliliter` | Milliliter | ml | 0 |
| `meter` | Meter | m | 2 |
| `centimeter` | Centimeter | cm | 0 |

Es un conjunto fijo (`UNITS`): el vendedor no agrega ni renombra Units.

## Formulario "New product"

- Tiene dos campos: Name y, debajo, "Sold by", una opción única entre las siete Units, con los mismos textos y el mismo control que "Edit product".
- Al abrirse está marcada "Unit" (decisión del dueño del 2026-12-09). No hay ningún aviso ni confirmación sobre esa elección inicial.
- Guardar manda siempre `name` y la `unit` marcada, y el Product se crea en esa Unit.
- En el teléfono las opciones pasan a otra línea cuando no entran, y cada una tiene un área táctil de al menos 44x44. La computadora tiene el mismo campo.
- Una Unit distinta de "Unit" cuenta como cambio sin guardar, aunque no haya nombre, y salir pregunta primero. Volver a "Unit" sin nombre no deja nada sin guardar. Un nombre escrito cuenta siempre como cambio sin guardar.
- Un guardado rechazado o fallido conserva el nombre y la Unit elegida. Los rechazos del nombre y el error genérico se muestran debajo de Name, y el Offline notice, arriba de "Add the product".
- Un Product recién creado abre su formulario de precio en la Unit elegida, sin pasar por "Edit product".

![El formulario New product en el teléfono](../assets/screens/VariedadNueva.webp)

## La Unit al crear un Product, por cada camino

| Camino | Unit del Product nuevo |
|---|---|
| Formulario "New product" | La marcada en "Sold by"; "Unit" si no se toca |
| `POST /api/products` con `unit` | La que se manda, una de las siete |
| `POST /api/products` sin `unit` | `gram` |
| `POST /api/products` con un valor que no es una de las siete, `null` incluido | Se rechaza y no se crea nada |
| Onboarding | `gram`; no muestra "Sold by" |
| Spreadsheet import | `gram`, porque la planilla está en gramos |

El único valor por defecto de un Product nuevo es el `gram` del pedido de `POST /api/products`. `register_product` exige la Unit, y el Spreadsheet import nombra `Unit.GRAM` por su cuenta.

## Formulario "Edit product"

- Se abre con el lápiz de la página del Product. El lápiz y el formulario se llaman "Edit product", y hay un solo botón para guardar, "Save".
- Tiene dos campos: Name y, debajo, "Sold by", una opción única entre las siete Units, con la actual marcada.
- Las opciones se dibujan con el control segmentado compartido (`SegmentedChoice`). Pasan a otra línea cuando no entran, con 8px de separación y un área táctil de al menos 44x44.
- "Save" manda `name`, y manda `unit` solo si cambió.
- Una Unit elegida y sin guardar cuenta como cambio sin guardar al salir.
- La Unit actual y su bloqueo se leen una sola vez, al abrir el formulario: una lectura posterior no cambia las opciones mientras está abierto.
- Si la Unit que llega falta o no es una de las siete, no se marca ninguna opción. Nunca se supone `gram`. El nombre se puede guardar igual, y elegir cualquier Unit cuenta como un cambio.

### Precios ya guardados

Si la Unit elegida es distinta de la actual y el Product tiene algún Price entry, de cualquier fecha, debajo del campo se lee "Saved prices keep their amounts, now per {abbr}.", con la abreviatura de la Unit elegida. Los montos no se convierten. La línea desaparece si se vuelve a elegir la Unit actual. Con una Unit actual desconocida, la línea aparece al elegir cualquiera.

### Unit bloqueada

Cuando `unit_locked` es verdadero, el Product ya tiene Product history: alguna línea de Sale, algún Stock entry o alguna línea de Stock withdrawal. Entonces no hay opciones: se ve el nombre de la Unit y "Can't change: this Product already has sales, stock or withdrawals.". Si además la Unit es desconocida, se ve solo el motivo. El nombre del Product se puede seguir editando y guardando.

## Rechazos de "Edit product"

Los rechazos de la Unit se muestran debajo de "Sold by":

| Rechazo del servidor | Texto |
|---|---|
| `product.unit_locked` | Cannot change: this product already has sales, stock or withdrawals. |
| `quantity.too_many_decimals` con `field` = `bulk_minimum` | A saved bulk minimum has too many decimals for this unit. Pick another unit. |
| `quantity.too_many_decimals` con `field` = `low_stock_threshold` | Warn when below has too many decimals for this unit. Pick another unit. |
| `quantity.too_many_decimals` sin `field` o con otro | El texto genérico de rechazo |

- El servidor revisa todos los Price entries, también los pasados.
- Un cambio rechazado no guarda nada, tampoco el nombre que iba con él.
- El formulario queda abierto con lo que se escribió y se eligió. El rechazo se va al volver a guardar.
- Si el rechazo es `product.unit_locked`, el Product queda marcado como desactualizado, pero no se vuelve a leer en el momento. El estado bloqueado se ve al abrir el formulario después de que la página lo haya leído de nuevo, por ejemplo al salir de ella y volver.
- Los rechazos del nombre siguen debajo de Name.

## Etiquetas, ayudas y teclado del formulario de precio

El formulario "New price" de un Product existente nombra la Unit de ese Product:

| Texto | `gram` | Otra Unit conocida | Unit que falta o es desconocida |
|---|---|---|---|
| Ayuda del List price | Per gram, in whole pesos | Per {nombre en minúscula}, in whole pesos, p. ej. "Per unit, in whole pesos" o "Per kilo, in whole pesos" | No se muestra |
| Etiqueta del Bulk minimum | Minimum in grams | Minimum in {abreviatura}, p. ej. "Minimum in u" o "Minimum in kg" | Minimum |
| Ayuda del Bulk minimum | From how many grams it applies | From how many {plural} it applies, p. ej. "From how many units it applies" o "From how many kilos it applies" | No se muestra |
| Teclado del Bulk minimum | Decimal | El que corresponde a los decimales de la Unit (`inputModeFor`) | Decimal |

- Una ayuda que no se muestra tampoco se anuncia a la tecnología de asistencia: el campo no apunta a ella. El rechazo del campo se sigue anunciando.
- Mientras el Product carga, no aparece ningún texto en gramos.
- Una Unit que falta o que no es una de las siete nunca se trata como `gram`.
- "List price", "Bulk price", "VIP price" y "Optional · below the list price" no nombran ninguna Unit y son iguales para todas.
- El Onboarding usa los mismos campos siempre en `gram`, con sus textos en gramos.

## Bulk minimum en el formulario de precio

El formulario "New price" de un Product existente lee el Bulk minimum en la Unit de ese Product, la misma que nombran su etiqueta y su ayuda, y muestra el rechazo debajo del campo:

| Rechazo del Bulk minimum | `gram` | Otra Unit conocida | Unit que falta o es desconocida |
|---|---|---|---|
| Decimales de más, o código `quantity.too_many_decimals` del servidor | Check the grams entered | El rechazo compartido de esa Unit, p. ej. "Units take whole numbers only." | Check the minimum entered |
| Demasiado grande: más de 13 dígitos enteros, sin contar los ceros a la izquierda | Check the grams entered | Enter a smaller quantity. | Check the minimum entered |
| Vacío con un Bulk price escrito, cero, negativo o ilegible, o código `grams.invalid` del servidor | Check the grams entered | Enter a quantity above 0. | Check the minimum entered |

- El formulario y el servidor dan el mismo texto para el mismo rechazo. "Demasiado grande" existe solo en el formulario, porque el servidor no tiene ese código.
- Lo escrito se conserva después de cualquier rechazo. Si rechaza el formulario, no se manda nada.
- En otra Unit conocida, una cantidad con decimales de más que además es demasiado grande muestra primero el rechazo de decimales.
- Los textos de otra Unit conocida son los compartidos (`quantityRefusal` y `unitRefusal`), y conservan su punto final. "Check the minimum entered" no lleva punto final.
- Una Unit que falta o que no es una de las siete nunca se trata como `gram`. Su Bulk minimum se lee con hasta dos decimales.
- Con Bulk price desactivado no se dibuja ninguno de los dos campos de Bulk, y no se manda nada sobre ellos.
- Los demás rechazos del precio (decimales del dinero, Price entry inválida, fecha repetida y VIP price) no dependen de la Unit.
- El Onboarding usa siempre `gram`: también rechaza un Bulk minimum de 14 dígitos enteros o más, con su texto de gramos.

![El formulario New price en el teléfono](../assets/screens/PrecioNuevo.webp)

## Cómo se escribe un precio con su Unit

Un precio se escribe con la Unit propia de su Product, nunca con una fija. Los montos son ejemplos: cada uno sigue el Money format del Business.

| Lugar | `gram` | `unit` | Unit que falta o es desconocida |
|---|---|---|---|
| Línea de precio de la lista de Products y su nombre accesible; precio en el bloque de estado de la página del Product; línea del precio guardado en el Onboarding | $ 1.000 x g | $ 1.000 x u | $ 1.000 |
| Aviso antes de eliminar un precio | Back to $ 1.000 x g from 12/09 | Back to $ 1.000 x u from 12/09 | Back to $ 1.000 from 12/09 |
| Etiqueta del List price en Today's prices | Price per gram | Price per unit | Price |
| Costo de una Stock entry, solo en "Stock and entries" de la página del Product | $ 5.000 per gram | $ 5.000 per unit | $ 5.000 |

**Todos los lugares de esta tabla la siguen en pantalla.**

- Las otras cinco Units siguen la misma forma con su abreviatura: "x kg", "x l", "x ml", "x m" y "x cm".
- El costo de una Stock entry usa el nombre de la Unit en minúscula: "per kilo", "per liter", "per milliliter", "per meter" y "per centimeter".
- Una Unit que falta o que no es una de las siete deja el monto solo. Nunca se supone `gram`.
- New sale y las filas del historial de precios muestran el monto solo, sin ninguna Unit, para todo Product, también los que se venden en `gram` (en New sale, decisión del dueño del 2026-12-26).
- "See all" y "All entries" conservan su forma con barra ("$ 5.000/u").

En la lista de Products:

- La Unit del precio es la del propio Product (`variety.unit`). La cifra de stock de la misma fila sigue usando la Unit de su fila de la respuesta de Stock, y una Unit desconocida en esa respuesta muestra el error genérico de la lista (`varieties.md`).
- El nombre accesible de la fila es su texto visible, así que dice el mismo precio y la misma Unit que la pantalla.
- Un Product sin precio hoy dice "No price: cannot be sold". La fila no muestra el Bulk price.
- La fila es la misma en las vistas Catalog y Stock del celular, en la lista de la computadora y en la que queda detrás de una Sheet.

En el bloque de estado de la página del Product:

- La Unit del precio es siempre la del Product (`variety.unit`). La cifra de Stock del mismo bloque sigue usando la Unit de su fila de la respuesta de Stock.
- El precio y su Unit no se parten entre líneas.
- La página de un Archived product sigue las mismas reglas.
- Un Product sin precio hoy dice "No price: cannot be sold".

En la tarjeta Today's prices de la página del Product, activa o archivada:

- La etiqueta del List price es "Price per {nombre de la Unit en minúscula}": "Price per unit", "Price per gram", "Price per kilo", "Price per liter", "Price per milliliter", "Price per meter" o "Price per centimeter". Si la Unit falta o no es una de las siete, es exactamente "Price".
- La Unit de la etiqueta es la del propio Product (`variety.unit`), nunca la de su fila de Stock, aunque sean distintas.
- El valor de la fila es el monto solo. La fila del Bulk price no nombra ninguna Unit, y sin precio hoy la tarjeta dice "No price for today.".
- "Price per kilo" se lee en la misma página que "Sold by: Kilogram": la etiqueta usa el nombre en minúscula de la Unit, el mismo de las ayudas del formulario de precio.

En el Onboarding:

- Es la línea que muestra el paso 1 ya hecho (`VarietyDone`), con el Product guardado, su List price de hoy y "Done". El paso está definido en `onboarding.md`.
- La Unit sale de la misma lectura del Product que da el precio, sin ningún pedido nuevo.
- El Onboarding crea en `gram`, así que lo más común es leer "x g". Otra Unit aparece cuando el Product se creó o se cambió fuera del Onboarding.

En el modelo de la fila del Catalog (`catalogRow`, `varieties.md`), que todavía ninguna pantalla usa:

- Recibe la Unit del Product tal como llega y escribe la línea de precio con la misma regla. El nombre accesible se arma con esa línea.
- El Bulk price se suma después y no lleva Unit: "$ 1.000 x u · Bulk $ 800".

En el aviso antes de eliminar un precio:

- La Unit es la del Product. El aviso es el mismo en la página del Product y en su historial completo de precios.
- Nombra la Unit solo cuando vuelve a regir un precio anterior. Los avisos de que no hay precio antes de una fecha y de que el Product queda sin precio no nombran ninguna.

En el costo de una Stock entry de "Stock and entries":

- La Unit es la del propio movimiento, la misma de su cantidad.
- Vale también en la página de un Archived product. Una Stock entry sin costo no muestra esa línea.
- Una respuesta de stock o de movimientos con una Unit desconocida se rechaza antes de dibujar la sección, y la página muestra su error genérico (`varieties.md`). Por eso quien vende nunca ve ahí un costo sin Unit: el monto solo es la regla de `savedCost`, para que nunca se suponga `gram`.

Los textos con Unit de la lista, la etiqueta del List price, el Onboarding, el modelo de la fila, el aviso y el costo los escribe solo `web/src/copy/readers/priceWithUnit.ts`, que recibe los montos y las fechas ya escritos y no importa nada de `api/*` ni de `screens/*`:

| Función | Texto | Claves |
|---|---|---|
| `priceWithUnit(amount, unit, t)` | "monto x Unit" | `products:priceWithUnit` |
| `listPriceLabel(unit, t)` | La etiqueta del List price en Today's prices | `products:todayPrices.listLabel` ("Price per {{name}}"); `products:todayPrices.listLabelNoUnit` ("Price") sin una Unit conocida |
| `returnNotice(amount, date, unit, t)` | El aviso antes de eliminar un precio | `products:returnsTo`; `products:returnsToNoUnit` sin una Unit conocida |
| `savedCost(amount, unit, t)` | El costo de una Stock entry | `products:costPerUnit` |

Las funciones comparten un único chequeo de la Unit (`isUnit`). Ningún otro archivo lee esas claves ni une " x " o "per " a una Unit para un precio; el texto de un costo que se está escribiendo, el de `unitCostPreview.ts`, queda fuera de esta regla.

![Products en el teléfono](../assets/screens/Productos.webp)

### La prueba que lo cuida

La regla está escrita en `DESIGN_STANDARDS.md`, "Visual bar", y la comprueba en el **Gate** `web/src/architecture/fixedPriceUnit.test.ts`. Los textos viejos que fijaban el gramo (`perGram`, `pricePerGram` y `returnsTo` de `COMMON_TEXT`, y `elGramo` de `VARIETIES_TEXT`) ya no existen en el código de producción; quedan solo en el registro de textos originales (`en.baseline.json`) y en su mapeo (`baselineKeys/products.json`).

La prueba falla cuando:

- un texto en inglés del Copy module fija una Unit en un precio, sin importar mayúsculas: " x " seguido de una de las siete abreviaturas como palabra entera, o "per " seguido del nombre de una de las siete Units ("per kilogram" incluido);
- un archivo de producción que no es `priceWithUnit.ts` lee una de las seis claves de la tabla de arriba;
- `priceWithUnit.ts` deja de leer una de las seis claves;
- su única excepción, `PRICE_PER_GRAM_HELP` (la ayuda "Per gram, in whole pesos" del formulario de precio en `gram`), ya no coincide con nada.

Un texto que toma la Unit de un marcador pasa, como `{{amount}} x {{unitAbbr}}` o `Price per {{name}}`. La prueba lee los valores de `web/src/copy/locales/en/*.json` y los textos literales de los archivos de `web/src/copy/` que no son pruebas. No lee comentarios, `en.baseline.json`, los mapeos de `baselineKeys` ni `en-XA`.

## Página del Product

Debajo del nombre y arriba del bloque de estado se lee "Sold by: {unitName}", como texto que no se toca. También se ve en un Product archivado, que no tiene lápiz ni formulario. Si la Unit falta o no es una de las siete, la línea no se dibuja.

![La página de un Product en el teléfono](../assets/screens/VariedadDetalle.webp)

![La página de un Archived product en el teléfono](../assets/screens/VariedadArchivada.webp)

## Después de guardar en "Edit product"

El formulario se cierra y se ve "Product saved". Un cambio de Unit actualiza los datos de Products y los de stock (`invalidateProductUnit` invalida `varieties` y `stock`), para que la página del Product y sus cifras de stock no sigan mostrando la Unit anterior. Guardar solo el nombre actualiza lo mismo que antes.

## Métricas

Criterios de éxito, que se comprueban con las pruebas:

1. En el teléfono, un Product sin Product history se cambia a "Unit", se le pone precio, se le carga stock, se registra una Sale de 3 y en el detalle de la Sale se lee "3 u".
2. Un Product bloqueado muestra su Unit y el motivo, y no ofrece elegir.
3. Un cambio rechazado dice por qué debajo de "Sold by" y conserva lo escrito y lo elegido.
4. En un Product con una Unit conocida distinta de `gram`, nada del formulario de precio ya cargado habla de gramos: la ayuda del List price y la etiqueta, la ayuda y el teclado del Bulk minimum siguen esa Unit.
5. En ese mismo Product, ningún rechazo del Bulk minimum habla de gramos: dice qué ingresar, conserva lo escrito y es el mismo texto venga del formulario o del servidor.
6. En un Product en `gram`, y en el Onboarding, cada etiqueta, ayuda, rechazo y teclado del formulario de precio es como antes. El único cambio de comportamiento es que se rechazan 14 dígitos enteros o más, con el texto de gramos.
7. Una Unit que falta o es desconocida nunca se trata como `gram`: la etiqueta del Bulk minimum es "Minimum", las dos ayudas que nombrarían una Unit no se muestran ni se anuncian, y el rechazo es "Check the minimum entered". Mientras el Product carga, no aparece ningún texto en gramos.
8. La etiqueta, la ayuda y los rechazos del Bulk minimum siguen siempre la misma Unit.
9. Un rechazo del formulario de precio no manda nada, y un Bulk minimum corregido guarda el precio con la cantidad escrita.
10. En el teléfono, a un Product creado en New product con "Unit" marcada se le pone precio, Bulk minimum incluido, sin abrir "Edit product", y nada de ese formulario de precio habla de gramos.
11. En New product se elige cualquiera de las siete Units, "Gram" incluida, cada una con un área táctil de al menos 44x44 en el teléfono, y el Product se crea exactamente en esa Unit.
12. El vendedor nunca pierde la elección sin saberlo: un guardado rechazado o fallido conserva el nombre y la Unit, y salir con una Unit distinta de "Unit" pregunta primero, aunque no haya nombre. Volver a "Unit" sin nombre no deja nada sin guardar.
13. El Onboarding, el Spreadsheet import y un pedido a la API sin `unit` siguen creando en `gram`. Un pedido con una Unit desconocida se rechaza y no crea nada.
14. Desde la lista de Products sola se sabe por qué Unit es cada precio, en cualquiera de las siete. La prueba de `priceWithUnit` cubre u, g, kg, l, ml, m y cm, y el e2e del teléfono crea un Product por unidad con precio y lee en Products el texto exacto con "x u".
15. La lista nunca dice una Unit que el Product no tiene: con `undefined`, `null` o un texto desconocido se ve el monto solo, nunca "x g".
16. En la lista, un Product en `gram` se lee igual que antes, carácter por carácter ("$ 1.000 x g").
17. El nombre accesible de la fila de la lista dice el mismo precio y la misma Unit que se ven.
18. En el Onboarding, la línea del precio guardado se lee en la Unit del Product: "$ 1.000 x u" en `unit`, "$ 1.000 x g" en `gram`, igual que antes, y "$ 1.000" con una Unit que falta o es desconocida. La prueba del paso 1 (`VarietyStep.test.tsx`) cubre los cuatro casos con el texto exacto.
19. New sale muestra el monto solo para todo Product, y el texto fijo `COMMON_TEXT.perGram` ya no existe en el código de producción.
20. `catalogRow` sigue la misma regla en la línea de precio y en el nombre accesible, con y sin Bulk price; su prueba cubre `unit`, `gram`, una Unit desconocida y una que falta.
21. Escribir la Unit de un precio no cambia ningún monto, total, redondeo ni Pricing rule.
22. En las siete Units, el aviso antes de eliminar un precio nombra la Unit del Product con su abreviatura, y el costo de una Stock entry en "Stock and entries" nombra la de su movimiento con su palabra; "g" o "gram" aparece solo en `gram`. Las pruebas de `returnNotice` y `savedCost` cubren las siete y una Unit desconocida, las de `deleteNotice` cubren `unit`, `gram` y una Unit desconocida, las de `VarietyStockSection` cubren `unit` y `gram`, y la de `PriceHistory` lee el aviso con "x u" en la confirmación.
23. En un Product en `gram`, esos dos textos se leen igual que antes, carácter por carácter ("Back to $ 1.000 x g from 12/09" y "$ 5.000 per gram").
24. Con una Unit que falta o es desconocida, `returnNotice`, `deleteNotice` y `savedCost` dan el monto sin Unit ("Back to $ 1.000 from 12/09" y "$ 5.000"), nunca gramos. Se comprueba en las pruebas de esas funciones, no en `VarietyStockSection`, que nunca se dibuja con una Unit desconocida.
25. En Today's prices, la etiqueta del List price nombra la Unit propia del Product en cualquiera de las siete, en la página activa y en la archivada. La prueba de `listPriceLabel` cubre los siete textos.
26. Esa etiqueta nunca dice "Price per gram" en un Product de otra Unit: con `undefined`, `null` o un texto desconocido dice exactamente "Price".
27. La etiqueta sigue al Product y no a su fila de Stock: con el Product en `unit` y la fila de Stock en `gram`, la página activa y la archivada dicen "Price per unit"; con el Product en una Unit desconocida y la fila de Stock en `gram`, la página activa dice "Price".
28. En esa tarjeta, un Product en `gram` se lee igual que antes. Para todo Product, el valor del List price sigue siendo el monto solo, y la fila del Bulk price y "No price for today." no cambian.
29. En la página de un Product, activo o archivado, el precio del bloque de estado dice la Unit del Product aunque la fila de Stock traiga otra, y la cifra de Stock conserva la de su fila.
30. En el bloque de estado, un Product en `gram` se lee "$ 1.000 x g", como antes, y con una Unit que falta o es desconocida se ve el monto solo, nunca "x g".
31. En el bloque de estado, el precio y su Unit quedan en una misma línea.
32. Un texto en inglés del Copy module que fija la Unit de un precio, en cualquiera de las siete, no pasa el Gate. `fixedPriceUnit.test.ts` pasa sobre los archivos reales y falla sobre sus muestras malas; su única excepción es `PRICE_PER_GRAM_HELP`, y falla si esa excepción deja de coincidir con algo.
33. Sacar los textos viejos que fijaban el gramo no cambia ningún texto que ve quien vende, nombres accesibles incluidos, ni ninguna fila de `en.baseline.json`.

## Límites conocidos

- El Onboarding no deja elegir la Unit, y no hay una Unit por defecto que el vendedor pueda configurar.
- Quien vende por peso y no mira "Sold by" al crear obtiene un Product en "Unit". Lo puede corregir en "Edit product" hasta que el Product tenga Product history.
- Ni el aviso "Product saved" ni la fila de un Product recién creado, todavía sin precio, nombran la Unit elegida: se ve en la página del Product y, cuando ya tiene precio, en la línea de precio de la lista.
- Restaurar un Archived product conserva la Unit que tenía, no la que se haya marcado en New product al intentar usar el mismo nombre.
- Un Product creado por unidad y sin precio podría ser retomado por el Onboarding, cuyos campos de precio hablan de gramos; queda para #1760.
- La línea del precio guardado en el Onboarding todavía no lleva la clase `cifra-n`, así que sus dígitos no son Tabular figures, tampoco cuando la Unit falta o es desconocida y la línea es solo el monto. Afecta solo el ancho de los dígitos, y ninguna prueba lo controla.
- `catalogRow`, el modelo de la fila para la futura vista Catalog del celular, ya escribe el precio en la Unit del Product, pero todavía ninguna pantalla lo usa; lo pone en pantalla la parte 2 de GH-846.
- El costo de una Stock entry con un nombre de Unit largo ("per centimeter") y un monto grande no se revisó en pantalla en un teléfono de 320 px de ancho.
- La ayuda del List price dice "in whole pesos" también en un Business que usa decimales; queda para #330.
- El nombre de la Unit es "Kilogram", pero otros textos dicen "kilo" o "kilos", como las ayudas del formulario de precio, el costo de una Stock entry y la etiqueta "Price per kilo" de Today's prices.
- El rechazo por un Bulk minimum guardado no dice qué precio lo causa, y con Bulk price desactivado ese mínimo no se ve en la lista de precios.
- En "Edit product", el Mobile check recorre solo el formulario con la Unit bloqueada. El área táctil de las siete opciones la mide el e2e del teléfono en los dos formularios.
- La prueba de la Unit fija cubre solo los textos en inglés del Copy module y quién lee las seis claves de precio con Unit. No revisa la forma con barra ("$ 5.000/g"), las cantidades ni textos de otras fuentes.
