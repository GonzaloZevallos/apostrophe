## Jobs

- Cuando construyo o cambio stock, ventas o resultados para un negocio que quizás no venda por gramo, quiero que la API, el front, los fakes de fetch, los e2e y la importación de la planilla hablen de cantidad, así puedo sumar unidades y totales por unidad sin traducir gramos a cantidad en ningún lado y sin cambiar un solo valor. (GH-318, parte 4; sirve a "Assume nothing", criterio 4 del BRIEF.)
- Cuando vendo algo que no se mide por gramo (por pieza, por litro, por metro), quiero que cada Product lleve su propia Unit, así registro ventas, stock y precios en esa Unit y nunca veo gramos que no corresponden a mi negocio. (GH-390; la parte 1 es la base: le da una Unit a cada Product y no cambia nada de lo que el vendedor hace o ve.)
- Cuando un cliente lee mi Catalog fijado en Telegram, quiero que cada precio y la línea de Bulk price digan la Unit en que se vende ese Product, para que cualquier Business ofrezca lo que vende en sus propias Units y ningún cliente lea mal un precio. (GH-390, parte 8; se define en catalog.md: acá lo sirve la abreviatura de cada Unit. El formato de una cantidad en la Unit del Product lo entrega #1363.)

# Cantidad

## Qué es hoy

En el contrato JSON de stock, ventas y resultados, la cantidad de un producto se llama `quantity`, igual que en el código detrás. El valor sigue siendo el de siempre: gramos, como Decimal con hasta dos decimales. El paso a centésimos de una unidad (ADR-0056) todavía no está hecho.

Desde la parte 1 de GH-390 cada Product tiene una Unit, y todos están en `gram`. Ninguna pantalla la deja elegir. Desde la parte 8 de GH-390 el Catalog muestra su abreviatura al final de cada precio, el List price y el Bulk price (catalog.md); el Bulk minimum todavía se escribe en gramos hasta #1363.

## Reglas

- En los schemas de stock, ventas y resultados, todo campo que decía "grams" dice "quantity" y conserva el resto del nombre: `grams` → `quantity`, `grams_sold` → `quantity_sold`, `grams_gifted` → `quantity_gifted`, `pending_grams` → `pending_quantity`, `total_grams` → `total_quantity`. Cualquier otro compuesto de esos schemas sigue el mismo patrón. Vale para pedidos y respuestas.
- El tipo compartido `GramsOut` lleva un nombre de cantidad.
- Los nombres viejos se dejan de aceptar en el acto, sin alias. Un pedido que manda `grams` en vez de `quantity` se rechaza porque falta `quantity`, con el mismo status que cualquier campo obligatorio ausente. El trato de los campos de más no cambia.
- Umbral de stock bajo (`PUT /stock/products/{id}/threshold`): `quantity` es obligatorio y puede ser null. `{"quantity": null}` apaga el umbral, como antes `{"grams": null}`. `{"grams": "20"}` y un cuerpo vacío `{}` responden 422, así un pedido con el nombre viejo nunca borra el umbral en silencio. El front apaga el umbral mandando `{"quantity": null}`, nunca un cuerpo vacío.
- Cada respuesta lleva los mismos números que antes bajo los nombres nuevos: nada se reescala, nada se redondea, nada se reinterpreta.
- Todo `detail` de rechazo de stock, ventas y resultados que nombraba gramos ahora nombra la cantidad, en inglés llano (por ejemplo "the quantity must be more than zero"). La condición, el status y el momento del rechazo no cambian. Un `detail` nunca se muestra (Product language) y el front nunca compara su texto.
- El front (tipos, fakes de fetch, e2e) usa los nombres nuevos. El snapshot de OpenAPI los sigue.
- La importación de la planilla cambia solo donde arma o lee esos schemas o puertos, y carga los mismos registros con los mismos valores. Las columnas de la planilla y el informe del operador no cambian.
- Las tablas y columnas guardadas conservan sus nombres. El mapeo de `quantity` a las columnas existentes queda en el adaptador, igual que `variety_id` (ADR-0061).
- El vendedor no ve ningún cambio en las pantallas de la app: el texto de pantalla y todas las cifras se leen igual. Una palabra de pantalla que dice gramos queda así hasta que una parte posterior de GH-390 muestre la Unit. El texto del Catalog sí cambia desde la parte 8 (catalog.md).

## Units

La lista de Units es fija y vive en `app/shared/unit.py` (`Unit`). Cada Unit tiene sus decimales y su abreviatura en el Catalog:

| Clave | Decimales | Abreviatura (inglés) |
|---|---|---|
| unit | 0 | u |
| gram | 2 | g |
| kilogram | 2 | kg |
| liter | 2 | l |
| milliliter | 0 | ml |
| meter | 2 | m |
| centimeter | 0 | cm |

- `Unit` solo guarda la lista y los decimales de cada una. El chequeo de una cantidad contra la Unit, la agrupación por Unit y el rechazo por decimales son de una parte posterior de GH-390; todavía no existen en el código y ninguna ruta valida una cantidad contra una Unit.
- `app/shared/unit.py` importa solo la biblioteca estándar. Dos cantidades de Units distintas nunca se suman.
- Las abreviaturas no viven en `Unit`: son palabras del Catalog, una clave `catalog.unit_abbr.<unit>` por Unit en la fuente de palabras del Catalog (`CatalogWords.unit_abbr(unit)`), que siguen al Shown language; un idioma al que le falta una toma la del inglés. Nunca se escriben como literal en el código, al crear la app se exige una por cada Unit, y un test de pytest comprueba que el conjunto de claves del inglés es exactamente el conjunto de Units.
- **Formato de una cantidad en el Catalog**: hoy la única cantidad del texto es el Bulk minimum, que arma solo `_quantity(quantity)` del dominio del Catalog: el número, un espacio y una "g" fija (`100 g`, `2,5 g`), sin ceros finales y con coma decimal. Como todo Product está en gram, se lee bien; escribirlo en la Unit del Product es de #1363.

## Unit de un Product

- Todo Product tiene una Unit obligatoria. En el dominio, `Product.unit` no tiene valor por defecto.
- Se guarda en la columna `variety.unit`. La migración dejó todos los Products existentes, los archivados incluidos, en `gram`, sin perder ni mover ninguna Sale line, Price entry, Stock entry, línea de Stock withdrawal, Customer-type price, Low-stock threshold ni Catalog attribute. Los nombres de las restricciones y de los índices de `variety` no cambiaron.
- Si sacar el valor por defecto de la columna rompía una foreign key, la columna puede conservarlo como último recurso, y el PR lo dice.
- Cada forma en que nace un Product le pasa `gram` de forma explícita: New product, el Onboarding, el Spreadsheet import y las factories de test. Es un paso transitorio que mantiene el comportamiento de hoy, no un valor por defecto permanente: una parte posterior de GH-390 hace que la Unit sea elección del vendedor.
- `GET /api/products` y `GET /api/products/{id}` devuelven `unit`, y OpenAPI lista las siete claves. La lectura del Catalog (`SqlCatalogVarieties`) toma la Unit de los Products que ya leyó `SqlProducts`, y `CatalogProduct` y `CatalogEntry` llevan `unit`, sin valor por defecto (parte 8 de GH-390). Ninguna otra lectura la lleva todavía: las Sale lines, las Stock entries, los Stock withdrawals y la lista de Archived no cambian.
- La creación no acepta `unit`. Si un cliente lo manda, la ruta lo trata como a cualquier otro campo que no conoce, y el Product nuevo queda en `gram`.

## Lo que todavía dice grams en el contrato

Cada caso queda para la parte que lo posee. El plan del Tech Lead completa la lista.

| Campo o mensaje | Dónde | Parte dueña |
|---|---|---|
| Mínimo mayorista (bulk minimum) | Price entry, hexágono de precios | La parte que posee los precios (unidades / precios por tipo de cliente) |
| Rechazo del mínimo mayorista | `app/products/domain/product.py` | La misma |
| Campos con grams | Schemas de onboarding | La parte de onboarding que los toque, junto con unidades |
| Nombres de campos con grams | Schemas de catálogo / Telegram | Una parte posterior de GH-390; desde la parte 8 cada precio del texto del Catalog ya lleva la Unit de su Product |
| El lugar `{grams}` de la línea de Bulk price, la "g" fija de `_quantity` y la clave `catalog.price_per_gram_line` | Dominio y palabras del Catalog | #1363 |
| Código `grams.invalid` (decimales de más y valor que no es un número) | Rutas que reciben una cantidad | Una parte posterior de GH-390 |

`variety_id` y todo campo de producto en el contrato quedan para la parte Product rename on the wire (ADR-0061).

## Fuera de esta parte

Elegir una Unit, mostrarla en una pantalla de la app, validar una cantidad según la Unit del Product en las rutas, el rechazo `quantity.too_many_decimals`, sumas por Unit en alguna lectura y una mejor redacción de los decimales para cada Unit. Todo eso es de partes posteriores de GH-390. La abreviatura de la Unit en los precios del Catalog la entregó la parte 8 (catalog.md); el Bulk minimum en la Unit del Product es de #1363.

## Métricas

- Campos `grams` en los schemas de stock, ventas y resultados, en los tipos del front, en los fakes de fetch y en los e2e: 0 (búsqueda en el repositorio).
- Diff de los tests de API y del test de importación por el cambio de nombres: solo nombres de campos y redacción de `detail`, más los dos casos 422 nuevos del umbral; 0 valores cambiados.
- Importación de la planilla: mismos registros y mismos valores que antes del cambio.
- Products con una Unit distinta de `gram` después de la migración: 0.
- Filas de tablas hijas perdidas o movidas a otro Product (conteos y multisets de `variety_id`, antes y después): 0.
- Creadores de Product que no pasan la Unit de forma explícita: 0 (mypy).
- Units sin abreviatura en las palabras del Catalog: 0 (test de pytest).
- Gate (pytest, vitest, e2e), test_naming y el test de la migración con los valores del comparador M3: pasan.
- Cambios visibles para el vendedor en las pantallas de la app (texto de pantalla y cifras fuera del Catalog): 0.
