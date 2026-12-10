# Cantidad

## Jobs

- Cuando construyo o cambio stock, ventas o resultados para un negocio que quizás no venda por gramo, quiero que la API, el front, los fakes de fetch, los e2e y la importación de la planilla hablen de cantidad, así puedo sumar unidades y totales por unidad sin traducir gramos a cantidad en ningún lado y sin cambiar un solo valor. (GH-318, parte 4; sirve a "Assume nothing", criterio 4 del BRIEF.)
- Cuando vendo algo que no se mide por gramo (por pieza, por litro, por metro), quiero que cada Product lleve su propia Unit, así registro ventas, stock y precios en esa Unit y nunca veo gramos que no corresponden a mi negocio. (GH-390; la parte 1 es la base: le da una Unit a cada Product y no cambia nada de lo que el vendedor hace o ve.)
- Cuando la app chequea una cantidad que mandó un vendedor (en una Price entry, una Stock entry o una Sale line), quiero que una cantidad con decimales de más se rechace con un solo código que no nombre gramos, y que todo chequeo de Unit se haga en un solo lugar, así las partes posteriores de Units pueden chequear los decimales de cada Unit sin fijar gramos en el código. El vendedor ve exactamente lo mismo que hoy. (GH-390, continuación de #1336; sirve a "Assume nothing".)
- Cuando registro una Sale line, una Stock entry (de cualquier origen, Opening stock incluido y un Adjustment de cualquier signo) o un Low-stock threshold para un Product, quiero que la app rechace una cantidad con más decimales de los que admite la Unit de ese Product, así mi Stock, mis Lots y mis totales nunca guardan una cantidad que no puedo entregar ni contar. (GH-390, parte 4; sirve a "Assume nothing": la regla sigue la Unit de cada Product.)
- Cuando miro una Sale ya registrada (en su detalle, en su tarjeta de la lista de Sales o en el Sale bill que le comparto al Customer), quiero que cada cantidad de línea lleve la Unit de su Product, escrita igual en todas partes ("1,25 kg", "2 L", "3 u"), así ni yo ni mi Customer tenemos que adivinar qué se entregó. (GH-390, parte 10; sirve a "Assume nothing" sobre lo ya registrado. La cuenta del Customer no muestra líneas ni cantidades, así que no entra.)

## Qué es hoy

En el contrato JSON de stock, ventas y resultados, la cantidad de un producto se llama `quantity`, igual que en el código detrás. El valor sigue siendo el de siempre: Decimal con hasta dos decimales. El paso a centésimos de una unidad (ADR-0056) todavía no está hecho.

Desde la parte 1 de GH-390 cada Product tiene una Unit, y todo Product que nace por la app queda en `gram`: ninguna ruta deja fijar otra Unit todavía. Desde la continuación de #1336 existe el rechazo único por decimales de más y el chequeo de una cantidad contra una Unit (`admits` / `check`). Desde la parte 4 de GH-390 las Sale lines, las Stock entries y el Low-stock threshold se chequean contra la Unit de su Product; los Stock withdrawals todavía no (#1340). Desde la parte 10 de GH-390 la Unit se muestra en la cantidad de cada Sale line en tres superficies: el detalle de la Sale, las tarjetas de la lista de Sales y el texto del Sale bill. Ninguna otra pantalla la muestra todavía.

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
- Fuera de las tres superficies de las Sale lines (más abajo), una palabra de pantalla que dice gramos queda así hasta que una parte posterior de GH-390 muestre la Unit.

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

La lista de Units es fija y vive en `app/shared/unit.py` (`Unit`). Cada Unit tiene sus decimales:

| Clave | Decimales |
|---|---|
| unit | 0 |
| gram | 2 |
| kilogram | 2 |
| liter | 2 |
| milliliter | 0 |
| meter | 2 |
| centimeter | 0 |

- Cada Unit da su `step_hundredths`, el paso en centésimos que admiten sus decimales.
- Todo chequeo de una cantidad contra una Unit pasa solo por `Unit.admits(q)` (si la Unit la admite) y `Unit.check(q) -> Quantity`, que devuelve la cantidad o lanza el mismo `QuantityTooManyDecimals`. No hay otro lugar que compare decimales contra una Unit.
- La dirección de los imports es una sola: `app/shared/quantity.py` no importa nada de `app/shared/unit.py`. `unit.py` puede importar de `quantity.py` y, fuera de eso, solo la biblioteca estándar. Lo comprueba un test de arquitectura.
- `QuantityByUnit` agrupa cantidades por Unit: los ítems salen en el orden del enum, los montos en cero se descartan, dos montos de la misma Unit se suman y los de Units distintas nunca se mezclan. Todavía ninguna lectura ni pantalla lo muestra.
- Lo decide un ADR corto: un solo rechazo por decimales, la dirección de los imports y el chequeo de Unit solo con `admits` / `check`, con una línea que deja `stock.withdrawal_grams_too_precise` para #1340.

## Unit de un Product

- Todo Product tiene una Unit obligatoria. En el dominio, `Product.unit` no tiene valor por defecto.
- Se guarda en la columna `variety.unit`. La migración dejó todos los Products existentes, los archivados incluidos, en `gram`, sin perder ni mover ninguna Sale line, Price entry, Stock entry, línea de Stock withdrawal, Customer-type price, Low-stock threshold ni Catalog attribute. Los nombres de las restricciones y de los índices de `variety` no cambiaron.
- Si sacar el valor por defecto de la columna rompía una foreign key, la columna puede conservarlo como último recurso, y el PR lo dice.
- Cada forma en que nace un Product le pasa `gram` de forma explícita: New product, el Onboarding, el Spreadsheet import y las factories de test. Es un paso transitorio que mantiene el comportamiento de hoy, no un valor por defecto permanente: una parte posterior de GH-390 hace que la Unit sea elección del vendedor.
- `GET /api/products` y `GET /api/products/{id}` devuelven `unit`, y OpenAPI lista las siete claves. Desde la parte 10 de GH-390 también la llevan las Sale lines de las lecturas de Sales que devuelven líneas (más abajo). Las Stock entries, los Stock withdrawals, el Catalog, el Pinned catalog y la lista de Archived todavía no la llevan.
- La creación no acepta `unit`. Si un cliente lo manda, la ruta lo trata como a cualquier otro campo que no conoce, y el Product nuevo queda en `gram`.
- Todavía no hay una ruta que fije una Unit distinta de `gram` ni un bloqueo de la Unit. Los tests de la parte 4 crean Products en `unit` y en `kilogram` con un helper que existe solo en los tests, que usa el alta propia del adaptador de products para un solo Business y pasa la Unit de forma explícita. La parte posterior de GH-390 que agrega la ruta de la Unit y su bloqueo reemplaza ese helper por la ruta, lo borra y prueba el bloqueo.
- Supuesto que hereda esa parte posterior: la Unit de un Product no cambia una vez que tiene Product history. Como una cantidad guardada es un número entero de centésimos sea cual sea la Unit (ADR-0056), cambiarla haría que las Sale lines viejas se lean en la Unit nueva; la parte que deje elegir la Unit decide ese caso.

## Chequeo contra la Unit del Product

Desde la parte 4 de GH-390, toda cantidad que entra para un Product se chequea contra la Unit de ese Product.

- **Dónde**: en el caso de uso, después de leer la Unit mediante un puerto construido para un solo Business, y siempre con `Unit.check`. En ventas, `VarietyPricing` lleva `unit`, que lee el adaptador `price_book`; en stock, `VarietyCatalog.units(variety_ids) -> dict[int, Unit]` lee las Units en una sola consulta. Un Product que no existe, o que es de otro Business, da el not-found de siempre.
- **Rechazo**: siempre el único 422 `quantity.too_many_decimals`, aunque haya varias cantidades mal; un pedido rechazado no guarda nada.
- **Sales**: se chequea cada Sale line antes de calcular el precio, los Gifts y las líneas con Special price incluidos (un Gift igual entrega y saca su cantidad del Stock; un Special price reemplaza solo el total de la línea). Una línea mal rechaza la Sale entera: no se guarda ninguna Sale, Sale line ni Payment, no sale nada del Stock y no se consume ningún Sale number. La comparación con el Bulk minimum no cambia (#1331, #1348).
- **Stock entries**: se chequea cada alta y cada edición, de cualquier origen (Purchase, Harvest, Opening stock, Adjustment). En una edición cuenta la Unit del Product en el que queda la entrada. Un Adjustment negativo se juzga por su magnitud: −2,5 se rechaza para un Product en `unit` igual que 2,5. La Opening stock de un Business nuevo sigue la misma regla: 2,5 se rechaza para un Product en `unit` y 3 se acepta.
- **Low-stock threshold**: se chequea contra la Unit de su Product. `{"quantity": null}` sigue apagando el umbral y no se chequea.
- **Sin cambios**: un Product en `gram` admite hasta dos decimales como antes, y nada de lo ya registrado se vuelve a chequear ni cambia. Un valor que no es un número responde igual que antes.
- **Pantalla**: no cambia nada. El rechazo se ve como el front ya muestra `quantity.too_many_decimals`; no se agrega ninguna clave de copy. La redacción por Unit llega con la parte que muestra la Unit al ingresar una cantidad.
- **Hueco conocido**: las líneas de Stock withdrawal todavía no se chequean contra la Unit; hasta #1340, un retiro de 2,5 de un Product en `unit` se acepta.

## La Unit en las Sale lines leídas

Desde la parte 10 de GH-390, cada cantidad de una Sale line ya registrada se lee con la Unit de su Product.

- **Backend**: las lecturas de Sales que devuelven Sale lines (el adaptador de sales que lee las líneas con sus nombres: el detalle, que también alimenta al Sale bill, y la lista) y sus schemas llevan el `unit` de cada línea, que es la Unit actual de su Product, leída al leer la Sale. El campo de la API dice `unit`; las columnas siguen siendo `variety_id`. La Unit no se guarda en la Sale line.
- **Dónde se ve**: en el detalle de la Sale, en las tarjetas de la lista de Sales y en el texto del Sale bill. Las tres escriben la cantidad de cada línea solo con `formatQuantity(h, unit)` ("1,25 kg", "2 L", "3 u"), así que el texto es el mismo en todas y el Sale bill nunca discrepa del detalle.
- **La cuenta del Customer no cambia**: sus filas muestran "Sale #N" y cómo se pagó, sin líneas ni cantidades, así que no hay nada que se lea como gramos. Esta parte no le agrega líneas a la cuenta.
- **La abreviatura** sale de la única clave de copy por Unit, nunca de un literal; cada Unit se lee con su abreviatura y sus decimales.
- **Espacio duro**: `formatQuantity` pone un espacio duro entre la cifra y la abreviatura, también en el texto plano del Sale bill. Se lee igual que el espacio común con el que se escribían los gramos antes, así que un Business en `gram` se lee como antes.
- **Archived products**: sus líneas muestran la Unit como cualquier otra. Todo Product tiene Unit y uno con Product history solo se archiva, así que no hay estado "Unit desconocida".
- **Gifts**: muestran la cantidad con su Unit igual que una línea paga ("0,50 kg"); su marca y su $0 no cambian.
- **Sin sumas**: ninguna de las tres superficies suma cantidades y esta parte no agrega ninguna suma. Si apareciera una, se lista por Unit con `QuantityByUnit` ("2 kg, 150 g") y nunca se suman Units distintas.
- **Teléfono** (decisión del humano, Design 1: A): la cantidad y su Unit son una sola pieza de texto que nunca se parte. Cuando en la tarjeta de Sales no entran el nombre del Product y la cantidad, el nombre pasa completo a una segunda línea y nunca se corta; la fila crece solo cuando hace falta.
- **Sale bill**: cambia solo el texto de la cantidad de cada línea. El sufijo del precio unitario de una línea con Bulk price ("/g") sigue saliendo de su entrada única del grupo `saleBill`, sin cambios (`sale-bill.md`).
- **e2e**: los locators que dependían del texto viejo de la cantidad se migran en la misma tarea (D-69509906).

## Lo que todavía dice grams en el contrato

Cada caso queda para la parte que lo posee. El plan del Tech Lead completa la lista.

| Campo o mensaje | Dónde | Parte dueña |
|---|---|---|
| Mínimo mayorista (bulk minimum) | Price entry, hexágono de precios | La parte que posee los precios (unidades / precios por tipo de cliente) |
| Rechazo del mínimo mayorista | `app/products/domain/product.py` | La misma |
| Campos con grams | Schemas de onboarding | La parte de onboarding que los toque, junto con unidades |
| Campos con grams | Schemas de catálogo / Telegram | La parte de unidades, junto con el catálogo |
| Código `grams.invalid` (solo un valor que no es un número, en `Quantity.of`; los decimales de más ya responden `quantity.too_many_decimals`) | `app/shared/quantity.py` | Una parte posterior de GH-390 |
| `stock.withdrawal_grams_too_precise` | Stock withdrawals | #1340 |
| Sufijo "/g" del precio unitario mayorista del Sale bill | `web/src/sales/saleBill.ts`, grupo `saleBill` | La parte que posee los precios por Unit |

`variety_id` y todo campo de producto en el contrato quedan para la parte Product rename on the wire (ADR-0061).

## Fuera de esta parte

Elegir una Unit por una ruta y bloquearla, mostrar la Unit al ingresar una cantidad y en las pantallas de Stock, Products, Panel, Analysis y Catalog, mostrar las líneas de una Sale en la cuenta del Customer, la redacción de los decimales para cada Unit, sumas por Unit en alguna lectura, el sufijo del precio unitario mayorista del Sale bill, la respuesta de la API a una cantidad que no es un número y el chequeo y el rechazo de los Stock withdrawals (#1340). Todo eso es de partes posteriores de GH-390 o queda fuera.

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
- Respuestas distintas de las de antes para Products en `gram`, salvo el campo `unit` nuevo de las Sale lines de las lecturas de Sales: 0.
- Rutas o schemas fuera de los tests que dejan fijar `unit`: 0.
- Lecturas de Sales que devuelven Sale lines (detalle y lista) cuyas líneas no llevan `unit`: 0 (TestClient).
- Superficies donde una línea de un Product en `kilogram` no se lee "1,25 kg" (detalle, tarjeta de Sales, texto del Sale bill): 0 de 3 (Testing Library para el detalle y el Sale bill).
- Diferencias del texto de la cantidad entre el detalle y el Sale bill de la misma Sale: 0.
- Diferencias en los textos de referencia del Sale bill y en las e2e de un Business en `gram`, fuera del espacio duro: 0.
- Textos de cantidad de esas tres superficies armados fuera de `formatQuantity` o con una abreviatura literal: 0.
- Nombres de Product cortados o cantidades partidas entre líneas en la tarjeta de Sales del teléfono: 0; infractores nuevos del Mobile check en ella: 0.
- Gate (pytest, vitest, e2e), test_naming y el test de la migración con los valores del comparador M3: pasan.
