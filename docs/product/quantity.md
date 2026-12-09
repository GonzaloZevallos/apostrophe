# Cantidad

## Jobs

- Cuando construyo o cambio stock, ventas o resultados para un negocio que quizás no venda por gramo, quiero que la API, el front, los fakes de fetch, los e2e y la importación de la planilla hablen de cantidad, así puedo sumar unidades y totales por unidad sin traducir gramos a cantidad en ningún lado y sin cambiar un solo valor. (GH-318, parte 4; sirve a "Assume nothing", criterio 4 del BRIEF.)
- Cuando vendo algo que no se mide por gramo (por pieza, por litro, por metro), quiero que cada Product lleve su propia Unit, así registro ventas, stock y precios en esa Unit y nunca veo gramos que no corresponden a mi negocio. (GH-390; la parte 1 es la base: le da una Unit a cada Product y no cambia nada de lo que el vendedor hace o ve.)
- Cuando la app chequea una cantidad que mandó un vendedor (en una Price entry, una Stock entry o una Sale line), quiero que una cantidad con decimales de más se rechace con un solo código que no nombre gramos, y que todo chequeo de Unit se haga en un solo lugar, así las partes posteriores de Units pueden chequear los decimales de cada Unit sin fijar gramos en el código. El vendedor ve exactamente lo mismo que hoy. (GH-390, continuación de #1336; sirve a "Assume nothing".)
- Cuando registro una Sale line, una Stock entry (de cualquier origen, Opening stock incluido y un Adjustment de cualquier signo) o un Low-stock threshold para un Product, quiero que la app rechace una cantidad con más decimales de los que admite la Unit de ese Product, así mi Stock, mis Lots y mis totales nunca guardan una cantidad que no puedo entregar ni contar. (GH-390, parte 4; sirve a "Assume nothing": la regla sigue la Unit de cada Product.)
- Cuando un cliente lee mi Catalog fijado en Telegram, quiero que cada precio y la línea de Bulk price digan la Unit en que se vende ese Product, para que cualquier Business ofrezca lo que vende en sus propias Units y ningún cliente lea mal un precio. (GH-390, parte 8; se define en catalog.md: acá lo sirve la abreviatura de cada Unit. El formato de una cantidad en la Unit del Product lo entrega #1363.)

## Qué es hoy

En el contrato JSON de stock, ventas y resultados, la cantidad de un producto se llama `quantity`, igual que en el código detrás. El valor sigue siendo el de siempre: Decimal con hasta dos decimales. El paso a centésimos de una unidad (ADR-0056) todavía no está hecho.

Desde la parte 1 de GH-390 cada Product tiene una Unit, y todo Product que nace por la app queda en `gram`: ninguna ruta deja fijar otra Unit todavía. Desde la continuación de #1336 existe el rechazo único por decimales de más y el chequeo de una cantidad contra una Unit (`admits` / `check`). Desde la parte 4 de GH-390 las Sale lines, las Stock entries y el Low-stock threshold se chequean contra la Unit de su Product; los Stock withdrawals todavía no (#1340). La Unit no se muestra en ninguna pantalla de la app, salvo su abreviatura al final de cada precio del texto del Catalog (parte 8 de GH-390; catalog.md); el Bulk minimum todavía se escribe en gramos hasta #1363.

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

## Rechazo por decimales de más

Decisión: [un solo rechazo por decimales de más y un chequeo de Unit solo por admits y check](../adr/20261209-un-solo-rechazo-por-decimales-de-mas-y-un-chequeo-de-unit-solo-por-admits-y-check.md).

- Hay un solo rechazo por decimales de más: `QuantityTooManyDecimals`, una subclase de `InvalidQuantity` en `app/shared/quantity.py`, con el código `quantity.too_many_decimals` y un mensaje fijo que nunca lleva el valor mandado.
- El chequeo de 2 decimales de `Quantity.of` lo lanza.
- Un valor que no es un número (`x`, `NaN`) sigue rechazado por `Quantity.of` con `grams.invalid`. En la API, la validación del pedido lo rechaza antes de llegar a `Quantity.of`, y esa respuesta queda exactamente igual que antes de este cambio.
- Toda cantidad leída con `Quantity.of` responde `quantity.too_many_decimals` ante decimales de más: el Bulk minimum de una Price entry (`products/adapters/router.py`), la Sale line (`sales/adapters/router.py`), y la Stock entry, su edición y la cantidad opcional de `stock/adapters/router.py`.
- El cambio de código es inmediato, sin un período en que la API responda los dos: el único cliente es el front propio, que sale en el mismo cambio.
- Los Stock withdrawals conservan `stock.withdrawal_grams_too_precise` hasta que #1340 lo retire. El código propio de `sales/domain/pricing.py` no cambia.
- El Spreadsheet import no cambia: el rechazo nuevo sigue siendo un `InvalidQuantity`, y a lo sumo el informe del Operator imprime el mensaje fijo nuevo, que nunca aparece en pantalla.
- El front aprende `quantity.too_many_decimals` por `contract.json`, `refusalKeys.json` y `priceFieldRules.ts` (`api/refusals.ts` lo deriva del contrato y `format/parse.ts` nunca lee un código de la API), y muestra exactamente el mismo texto que antes mostraba para el caso de decimales de `grams.invalid`. Ningún texto de pantalla cambia.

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

- Cada Unit da su `step_hundredths`, el paso en centésimos que admiten sus decimales.
- Todo chequeo de una cantidad contra una Unit pasa solo por `Unit.admits(q)` (si la Unit la admite) y `Unit.check(q) -> Quantity`, que devuelve la cantidad o lanza el mismo `QuantityTooManyDecimals`. No hay otro lugar que compare decimales contra una Unit.
- La dirección de los imports es una sola: `app/shared/quantity.py` no importa nada de `app/shared/unit.py`. `unit.py` puede importar de `quantity.py` y, fuera de eso, solo la biblioteca estándar. Lo comprueba un test de arquitectura.
- `QuantityByUnit` agrupa cantidades por Unit: los ítems salen en el orden del enum, los montos en cero se descartan, dos montos de la misma Unit se suman y los de Units distintas nunca se mezclan. Todavía ninguna lectura ni pantalla lo muestra.
- Las abreviaturas no viven en `Unit`: son palabras del Catalog, una clave `catalog.unit_abbr.<unit>` por Unit en la fuente de palabras del Catalog (`CatalogWords.unit_abbr(unit)`), que siguen al Shown language; un idioma al que le falta una toma la del inglés. Nunca se escriben como literal en el código, al crear la app se exige una por cada Unit, y un test de pytest comprueba que el conjunto de claves del inglés es exactamente el conjunto de Units.
- **Formato de una cantidad en el Catalog**: hoy la única cantidad del texto es el Bulk minimum, que arma solo `_quantity(quantity)` del dominio del Catalog: el número, un espacio y una "g" fija (`100 g`, `2,5 g`), sin ceros finales y con coma decimal. Como todo Product está en gram, se lee bien; escribirlo en la Unit del Product es de #1363.
- Lo decide un ADR corto: un solo rechazo por decimales, la dirección de los imports y el chequeo de Unit solo con `admits` / `check`, con una línea que deja `stock.withdrawal_grams_too_precise` para #1340.

## Unit de un Product

- Todo Product tiene una Unit obligatoria. En el dominio, `Product.unit` no tiene valor por defecto.
- Se guarda en la columna `variety.unit`. La migración dejó todos los Products existentes, los archivados incluidos, en `gram`, sin perder ni mover ninguna Sale line, Price entry, Stock entry, línea de Stock withdrawal, Customer-type price, Low-stock threshold ni Catalog attribute. Los nombres de las restricciones y de los índices de `variety` no cambiaron.
- Si sacar el valor por defecto de la columna rompía una foreign key, la columna puede conservarlo como último recurso, y el PR lo dice.
- Cada forma en que nace un Product le pasa `gram` de forma explícita: New product, el Onboarding, el Spreadsheet import y las factories de test. Es un paso transitorio que mantiene el comportamiento de hoy, no un valor por defecto permanente: una parte posterior de GH-390 hace que la Unit sea elección del vendedor.
- `GET /api/products` y `GET /api/products/{id}` devuelven `unit`, y OpenAPI lista las siete claves. La lectura del Catalog (`SqlCatalogVarieties`) toma la Unit de los Products que ya leyó `SqlProducts`, y `CatalogProduct` y `CatalogEntry` llevan `unit`, sin valor por defecto (parte 8 de GH-390). Ninguna otra lectura la lleva todavía: las Sale lines, las Stock entries, los Stock withdrawals y la lista de Archived no cambian.
- La creación no acepta `unit`. Si un cliente lo manda, la ruta lo trata como a cualquier otro campo que no conoce, y el Product nuevo queda en `gram`.
- Todavía no hay una ruta que fije una Unit distinta de `gram` ni un bloqueo de la Unit. Los tests de la parte 4 crean Products en `unit` y en `kilogram` con un helper que existe solo en los tests, que usa el alta propia del adaptador de products para un solo Business y pasa la Unit de forma explícita. La parte posterior de GH-390 que agrega la ruta de la Unit y su bloqueo reemplaza ese helper por la ruta, lo borra y prueba el bloqueo.

## Chequeo contra la Unit del Product

Desde la parte 4 de GH-390, toda cantidad que entra para un Product se chequea contra la Unit de ese Product.

- **Dónde**: en el caso de uso, después de leer la Unit mediante un puerto construido para un solo Business, y siempre con `Unit.check`. En ventas, `VarietyPricing` lleva `unit`, que lee el adaptador `price_book`; en stock, `VarietyCatalog.units(variety_ids) -> dict[int, Unit]` lee las Units en una sola consulta. Un Product que no existe, o que es de otro Business, da el not-found de siempre.
- **Rechazo**: siempre el único 422 `quantity.too_many_decimals`, aunque haya varias cantidades mal; un pedido rechazado no guarda nada.
- **Sales**: se chequea cada Sale line antes de calcular el precio, los Gifts y las líneas con Special price incluidos (un Gift igual entrega y saca su cantidad del Stock; un Special price reemplaza solo el total de la línea). Una línea mal rechaza la Sale entera: no se guarda ninguna Sale, Sale line ni Payment, no sale nada del Stock y no se consume ningún Sale number. La comparación con el Bulk minimum no cambia (#1331, #1348).
- **Stock entries**: se chequea cada alta y cada edición, de cualquier origen (Purchase, Harvest, Opening stock, Adjustment). En una edición cuenta la Unit del Product en el que queda la entrada. Un Adjustment negativo se juzga por su magnitud: −2,5 se rechaza para un Product en `unit` igual que 2,5. La Opening stock de un Business nuevo sigue la misma regla: 2,5 se rechaza para un Product en `unit` y 3 se acepta.
- **Low-stock threshold**: se chequea contra la Unit de su Product. `{"quantity": null}` sigue apagando el umbral y no se chequea.
- **Sin cambios**: un Product en `gram` admite hasta dos decimales como antes, y nada de lo ya registrado se vuelve a chequear ni cambia. Un valor que no es un número responde igual que antes.
- **Pantalla**: no cambia nada. El rechazo se ve como el front ya muestra `quantity.too_many_decimals`; no se agrega ninguna clave de copy. La redacción por Unit llega con la parte que muestra la Unit en pantalla.
- **Hueco conocido**: las líneas de Stock withdrawal todavía no se chequean contra la Unit; hasta #1340, un retiro de 2,5 de un Product en `unit` se acepta.

## Lo que todavía dice grams en el contrato

Cada caso queda para la parte que lo posee. El plan del Tech Lead completa la lista.

| Campo o mensaje | Dónde | Parte dueña |
|---|---|---|
| Mínimo mayorista (bulk minimum) | Price entry, hexágono de precios | La parte que posee los precios (unidades / precios por tipo de cliente) |
| Rechazo del mínimo mayorista | `app/products/domain/product.py` | La misma |
| Campos con grams | Schemas de onboarding | La parte de onboarding que los toque, junto con unidades |
| Nombres de campos con grams | Schemas de catálogo / Telegram | Una parte posterior de GH-390; desde la parte 8 cada precio del texto del Catalog ya lleva la Unit de su Product |
| El lugar `{grams}` de la línea de Bulk price, la "g" fija de `_quantity` y la clave `catalog.price_per_gram_line` | Dominio y palabras del Catalog | #1363 |
| Código `grams.invalid` (solo un valor que no es un número, en `Quantity.of`; los decimales de más ya responden `quantity.too_many_decimals`) | `app/shared/quantity.py` | Una parte posterior de GH-390 |
| `stock.withdrawal_grams_too_precise` | Stock withdrawals | #1340 |

`variety_id` y todo campo de producto en el contrato quedan para la parte Product rename on the wire (ADR-0061).

## Fuera de esta parte

Elegir una Unit por una ruta y bloquearla, mostrar la Unit en una pantalla y la redacción de los decimales para cada Unit, sumas por Unit en alguna lectura, la respuesta de la API a una cantidad que no es un número y el chequeo y el rechazo de los Stock withdrawals (#1340). Todo eso es de partes posteriores de GH-390. La abreviatura de la Unit en los precios del Catalog la entregó la parte 8 (catalog.md); el Bulk minimum en la Unit del Product es de #1363.

## Métricas

- Campos `grams` en los schemas de stock, ventas y resultados, en los tipos del front, en los fakes de fetch y en los e2e: 0 (búsqueda en el repositorio).
- Diff de los tests de API y del test de importación por el cambio de nombres: solo nombres de campos y redacción de `detail`, más los dos casos 422 nuevos del umbral; 0 valores cambiados.
- Importación de la planilla: mismos registros y mismos valores que antes del cambio.
- Products con una Unit distinta de `gram` después de la migración: 0.
- Filas de tablas hijas perdidas o movidas a otro Product (conteos y multisets de `variety_id`, antes y después): 0.
- Creadores de Product que no pasan la Unit de forma explícita: 0 (mypy).
- Rutas que leen una cantidad con `Quantity.of` y responden `grams.invalid` ante decimales de más: 0 (tests de TestClient en Price entry, Stock entry y Sale line).
- Respuestas de la API a una cantidad que no es un número (`x`, `NaN`) en Price entry, Stock entry y Sale line distintas de las de antes del cambio: 0.
- Códigos de rechazo por decimales de más fuera de los Stock withdrawals: 1 (`quantity.too_many_decimals`).
- Imports de `quantity.py` a `unit.py`: 0 (test de arquitectura).
- Chequeos de decimales contra una Unit fuera de `admits` / `check`: 0.
- Rutas que aceptan una cantidad con más decimales de los que admite la Unit de su Product (Sale line, alta y edición de Stock entry, Low-stock threshold, Opening stock de un Business nuevo): 0 (TestClient: 2,5 y −2,5 rechazados para `unit`, 2,5 aceptado para `kilogram`, 3 aceptado como Opening stock de `unit`).
- Filas escritas después de un rechazo (Sale, Sale line, Payment, Stock entry, umbral, Sale number consumido): 0.
- Respuestas distintas de las de antes para Products en `gram`: 0.
- Rutas o schemas fuera de los tests que dejan fijar `unit`: 0.
- Units sin abreviatura en las palabras del Catalog: 0 (test de pytest).
- Gate (pytest, vitest, e2e), test_naming y el test de la migración con los valores del comparador M3: pasan.
- Cambios visibles para el vendedor en las pantallas de la app (texto de pantalla y cifras fuera del Catalog): 0.
