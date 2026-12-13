# Cantidad

## Jobs

- Cuando construyo o cambio stock, ventas o resultados para un negocio que quizás no venda por gramo, quiero que la API, el front, los fakes de fetch, los e2e y la importación de la planilla hablen de cantidad, así puedo sumar unidades y totales por unidad sin traducir gramos a cantidad en ningún lado y sin cambiar un solo valor. (GH-318, parte 4; sirve a "Assume nothing", criterio 4 del BRIEF.)
- Cuando vendo algo que no se mide por gramo (por pieza, por litro, por metro), quiero que cada Product lleve su propia Unit, así registro ventas, stock y precios en esa Unit y nunca veo gramos que no corresponden a mi negocio. (GH-390; la parte 1 es la base: le da una Unit a cada Product y no cambia nada de lo que el vendedor hace o ve.)
- Cuando la app chequea una cantidad que mandó un vendedor (en una Price entry, una Stock entry o una Sale line), quiero que una cantidad con decimales de más se rechace con un solo código que no nombre gramos, y que todo chequeo de Unit se haga en un solo lugar, así las partes posteriores de Units pueden chequear los decimales de cada Unit sin fijar gramos en el código. El vendedor ve exactamente lo mismo que hoy. (GH-390, continuación de #1336; sirve a "Assume nothing".)
- Cuando registro una Sale line, una Stock entry (de cualquier origen, Opening stock incluido y un Adjustment de cualquier signo) o un Low-stock threshold para un Product, quiero que la app rechace una cantidad con más decimales de los que admite la Unit de ese Product, así mi Stock, mis Lots y mis totales nunca guardan una cantidad que no puedo entregar ni contar. (GH-390, parte 4; sirve a "Assume nothing": la regla sigue la Unit de cada Product.)
- Cuando saco stock de un Product sin venderlo, bajo cualquiera de mis Withdrawal reasons, quiero que la cantidad se chequee contra cómo se mide ese Product, así registro exactamente lo que salió y nunca me frena ni me deja pasar una regla pensada para otro tipo de Product. (GH-390, parte 5, #1340; cierra el último flujo que chequeaba una cantidad como si fueran gramos. Sirve a "Assume nothing".)

## Qué es hoy

En el contrato JSON de stock, ventas y resultados, la cantidad de un producto se llama `quantity`, igual que en el código detrás. El valor sigue siendo el de siempre: Decimal con hasta dos decimales. El paso a centésimos de una unidad (ADR-0056) todavía no está hecho.

Desde la parte 1 de GH-390 cada Product tiene una Unit, y todo Product que nace por la app queda en `gram`: ninguna ruta deja fijar otra Unit todavía. Desde la continuación de #1336 existe el rechazo único por decimales de más y el chequeo de una cantidad contra una Unit (`admits` / `check`). Desde la parte 4 de GH-390 las Sale lines, las Stock entries y el Low-stock threshold se chequean contra la Unit de su Product, y desde la parte 5 (#1340) también las líneas de los Stock withdrawals: en el servidor ya no queda ningún flujo que chequee una cantidad como si fueran gramos, y el único rechazo por decimales de cantidad que se lanza es `quantity.too_many_decimals` (el código viejo de los retiros sigue declarado, sin que nada lo lance, hasta #1451). La Unit no se muestra en ninguna pantalla.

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
- El vendedor no ve ningún cambio de texto: el texto de pantalla, el catálogo y todas las cifras se leen igual. Una palabra de pantalla que dice gramos queda así hasta que una parte posterior de GH-390 muestre la Unit.

## Rechazo por decimales de más

Decisión: [un solo rechazo por decimales de más y un chequeo de Unit solo por admits y check](../adr/20261209-un-solo-rechazo-por-decimales-de-mas-y-un-chequeo-de-unit-solo-por-admits-y-check.md).

- Hay un solo rechazo por decimales de más: `QuantityTooManyDecimals`, una subclase de `InvalidQuantity` en `app/shared/quantity.py`, con el código `quantity.too_many_decimals` y un mensaje fijo que nunca lleva el valor mandado.
- El chequeo de 2 decimales de `Quantity.of` lo lanza.
- Un valor que no es un número (`x`, `NaN`) sigue rechazado por `Quantity.of` con `grams.invalid`. En la API, la validación del pedido lo rechaza antes de llegar a `Quantity.of`, y esa respuesta queda exactamente igual que antes de este cambio.
- Toda cantidad leída con `Quantity.of` responde `quantity.too_many_decimals` ante decimales de más: el Bulk minimum de una Price entry (`products/adapters/router.py`), la Sale line (`sales/adapters/router.py`), y la Stock entry, su edición y la cantidad opcional de `stock/adapters/router.py`.
- El cambio de código es inmediato, sin un período en que la API responda los dos: el único cliente es el front propio, que sale en el mismo cambio.
- Desde #1340 los Stock withdrawals también responden `quantity.too_many_decimals`: `WithdrawalLine.of` arma la cantidad con `Quantity.of` (más de dos decimales lanza `QuantityTooManyDecimals` y nunca se trunca; un valor que no es un número o no es finito sigue respondiendo `WithdrawalQuantityNotPositive`) y la Unit del Product la juzga después, en el caso de uso. `WithdrawalQuantityTooPrecise` y `stock.withdrawal_grams_too_precise` siguen declaradas (en `app/stock/domain/errors.py`, en la tupla de 422 del router, en el contrato y en el front), pero nada las lanza; #1451 las borra, junto con el texto "Grams allow up to two decimals". El código propio de `sales/domain/pricing.py` no cambia.
- Planificado en #1451: un test de arquitectura que falle si alguna clase bajo `app/`, salvo `QuantityTooManyDecimals` en `app/shared/quantity.py`, declara un código que empieza con `quantity.` o que contiene `too_precise`. `money.too_many_decimals` es la regla del Money format y sigue.
- El Spreadsheet import no cambia: el rechazo nuevo sigue siendo un `InvalidQuantity`, y a lo sumo el informe del Operator imprime el mensaje fijo nuevo, que nunca aparece en pantalla.
- El front aprende `quantity.too_many_decimals` por `contract.json`, `refusalKeys.json` y `priceFieldRules.ts` (`api/refusals.ts` lo deriva del contrato y `format/parse.ts` nunca lee un código de la API), y muestra exactamente el mismo texto que antes mostraba para el caso de decimales de `grams.invalid` ("Check the details and try again.").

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
- Lo decide un ADR corto: un solo rechazo por decimales, la dirección de los imports y el chequeo de Unit solo con `admits` / `check`. Su línea que dejaba `stock.withdrawal_grams_too_precise` para #1340 se cumple del todo con #1451, que borra el código.

## Unit de un Product

- Todo Product tiene una Unit obligatoria. En el dominio, `Product.unit` no tiene valor por defecto.
- Se guarda en la columna `variety.unit`. La migración dejó todos los Products existentes, los archivados incluidos, en `gram`, sin perder ni mover ninguna Sale line, Price entry, Stock entry, línea de Stock withdrawal, Customer-type price, Low-stock threshold ni Catalog attribute. Los nombres de las restricciones y de los índices de `variety` no cambiaron.
- Si sacar el valor por defecto de la columna rompía una foreign key, la columna puede conservarlo como último recurso, y el PR lo dice.
- Cada forma en que nace un Product le pasa `gram` de forma explícita: New product, el Onboarding, el Spreadsheet import y las factories de test. Es un paso transitorio que mantiene el comportamiento de hoy, no un valor por defecto permanente: una parte posterior de GH-390 hace que la Unit sea elección del vendedor.
- `GET /api/products` y `GET /api/products/{id}` devuelven `unit`, y OpenAPI lista las siete claves. Ninguna otra lectura la lleva todavía: las Sale lines, las Stock entries, los Stock withdrawals, el Catalog, el Pinned catalog y la lista de Archived no cambian. El tipo de Product del front todavía no la lee.
- La creación no acepta `unit`. Si un cliente lo manda, la ruta lo trata como a cualquier otro campo que no conoce, y el Product nuevo queda en `gram`.
- Todavía no hay una ruta que fije una Unit distinta de `gram` ni un bloqueo de la Unit. Los tests de las partes 4 y 5 crean Products en `unit` y en `kilogram` con un helper que existe solo en los tests, que usa el alta propia del adaptador de products para un solo Business y pasa la Unit de forma explícita. La parte posterior de GH-390 que agrega la ruta de la Unit y su bloqueo reemplaza ese helper por la ruta, lo borra y prueba el bloqueo.

## Chequeo contra la Unit del Product

Desde la parte 4 de GH-390, toda cantidad que entra para un Product se chequea contra la Unit de ese Product; desde la parte 5 (#1340), también cada línea de un Stock withdrawal.

- **Dónde**: en el caso de uso, después de leer la Unit mediante un puerto construido para un solo Business, y siempre con `Unit.check`. En ventas, `VarietyPricing` lleva `unit`, que lee el adaptador `price_book`; en stock, `VarietyCatalog.units(variety_ids) -> dict[int, Unit]` lee las Units en una sola consulta, también una sola vez para todas las líneas de un retiro. Un Product que no existe, o que es de otro Business, da el not-found de siempre.
- **Rechazo**: siempre el único 422 `quantity.too_many_decimals`, aunque haya varias cantidades mal; un pedido rechazado no guarda nada.
- **Sales**: se chequea cada Sale line antes de calcular el precio, los Gifts y las líneas con Special price incluidos (un Gift igual entrega y saca su cantidad del Stock; un Special price reemplaza solo el total de la línea). Una línea mal rechaza la Sale entera: no se guarda ninguna Sale, Sale line ni Payment, no sale nada del Stock y no se consume ningún Sale number. La comparación con el Bulk minimum no cambia (#1331, #1348).
- **Stock entries**: se chequea cada alta y cada edición, de cualquier origen (Purchase, Harvest, Opening stock, Adjustment). En una edición cuenta la Unit del Product en el que queda la entrada. Un Adjustment negativo se juzga por su magnitud: −2,5 se rechaza para un Product en `unit` igual que 2,5. La Opening stock de un Business nuevo sigue la misma regla: 2,5 se rechaza para un Product en `unit` y 3 se acepta.
- **Low-stock threshold**: se chequea contra la Unit de su Product. `{"quantity": null}` sigue apagando el umbral y no se chequea.
- **Stock withdrawals** (#1340):
  - `WithdrawalLine.of` conserva solo su regla de cantidad mayor que cero; ya no tiene regla propia de decimales.
  - Registrar y editar (reemplazar) un retiro chequean cada línea contra la Unit de su propio Product: un retiro con Products de Units distintas se juzga línea por línea.
  - Orden de los chequeos: el retiro (404), el Product de cada línea (404, uno que no existe antes que uno archivado), el motivo (404, uno de otro Business incluido), las reglas del dominio (422: cantidad mayor que cero, dos decimales como máximo, motivo, fecha, al menos una línea, nota) y, último, `Unit.check` de cada línea contra la Unit de su Product (422). Un cero en una línea de un Product en `unit` sigue respondiendo `stock.withdrawal_grams_not_positive`, y un motivo desconocido o una fecha futura siguen respondiendo lo suyo aunque una línea tenga decimales de más.
  - Una línea mal rechaza el retiro entero: no se guarda ningún retiro ni ninguna línea, y en una edición el retiro guardado queda exactamente como estaba.
  - Una edición manda todas las líneas de nuevo y todas se vuelven a chequear: una línea guardada antes de este cambio con una cantidad que su Unit ahora rechaza bloquea la edición, aunque solo se haya cambiado la nota. Mientras todo Product esté en `gram` ese caso no existe.
  - Los retiros ya guardados no se vuelven a chequear salvo que se editen.
- **Sin cambios**: un Product en `gram` admite hasta dos decimales como antes, y nada de lo ya registrado se vuelve a chequear ni cambia. Un valor que no es un número responde igual que antes.
- **Pantalla**: no cambia nada que se vea mientras todo Product esté en `gram`. El rechazo se ve como el front ya muestra `quantity.too_many_decimals` ("Check the details and try again."); no se agrega ninguna clave de copy. La redacción por Unit llega con la parte que muestra la Unit en pantalla.
  - En el formulario de retiro ("Take from stock") el rechazo del servidor es un solo mensaje del formulario, sin marcar ninguna línea ni pintar ningún campo, y el formulario queda abierto con todo lo tipeado, igual que en una Sale o una Stock entry. Como nada lanza ya `stock.withdrawal_grams_too_precise`, el texto "Grams allow up to two decimals" no aparece nunca, aunque su clave siga en el front hasta #1451.
  - El front todavía frena antes de enviar, con `parseGrams`, una cantidad de más de dos decimales en cualquier línea, sea cual sea la Unit, y muestra su mensaje de cantidad inválida de siempre; así, un retiro de 2,555 de un Product en `gram` nunca llega al servidor desde el formulario, y el rechazo del servidor solo lo ve quien llama a la API sin pasar por él. La parte de GH-390 que muestra la Unit tiene que llevar ese tope a la Unit de cada línea.
  - El campo de cantidad de cada línea de retiro conserva `inputMode="decimal"`, el teclado que ya corresponde a `gram`. Tomar el teclado de la Unit del Product (`inputModeFor(unit)`) llega con la parte de GH-390 que muestra la Unit en pantalla, que crea ese helper, suma `unit` al tipo de Product del front y lo aplica a todos los campos de cantidad a la vez.

## Lo que todavía dice grams en el contrato

Cada caso queda para la parte que lo posee. El plan del Tech Lead completa la lista.

| Campo o mensaje | Dónde | Parte dueña |
|---|---|---|
| Mínimo mayorista (bulk minimum) | Price entry, hexágono de precios | La parte que posee los precios (unidades / precios por tipo de cliente) |
| Rechazo del mínimo mayorista | `app/products/domain/product.py` | La misma |
| Campos con grams | Schemas de onboarding | La parte de onboarding que los toque, junto con unidades |
| Campos con grams | Schemas de catálogo / Telegram | La parte de unidades, junto con el catálogo |
| Código `grams.invalid` (solo un valor que no es un número, en `Quantity.of`; los decimales de más ya responden `quantity.too_many_decimals`) | `app/shared/quantity.py` | Una parte posterior de GH-390 |

`stock.withdrawal_grams_too_precise` sale de esta lista con #1451 (desde #1340 nada lo lanza). `variety_id` y todo campo de producto en el contrato quedan para la parte Product rename on the wire (ADR-0061).

## Fuera de esta parte

Elegir una Unit por una ruta y bloquearla, mostrar la Unit en una pantalla y la redacción de los decimales para cada Unit (también en el formulario de retiro), el teclado por Unit de los campos de cantidad (`inputModeFor(unit)`, el campo de la línea de retiro incluido), el tope de decimales del front por Unit (`parseGrams`) y la `unit` en el tipo de Product del front, marcar la línea rechazada de un retiro, volver a chequear retiros ya guardados que no se editan, sumas por Unit en alguna lectura, cambios en el Catalog y la respuesta de la API a una cantidad que no es un número. Todo eso es de partes posteriores de GH-390. Borrar `WithdrawalQuantityTooPrecise`, `stock.withdrawal_grams_too_precise` y su texto, y el test de arquitectura de los códigos de cantidad, es de #1451.

## Métricas

- Campos `grams` en los schemas de stock, ventas y resultados, en los tipos del front, en los fakes de fetch y en los e2e: 0 (búsqueda en el repositorio).
- Diff de los tests de API y del test de importación por el cambio de nombres: solo nombres de campos y redacción de `detail`, más los dos casos 422 nuevos del umbral; 0 valores cambiados.
- Importación de la planilla: mismos registros y mismos valores que antes del cambio.
- Products con una Unit distinta de `gram` después de la migración: 0.
- Filas de tablas hijas perdidas o movidas a otro Product (conteos y multisets de `variety_id`, antes y después): 0.
- Creadores de Product que no pasan la Unit de forma explícita: 0 (mypy).
- Rutas que leen una cantidad con `Quantity.of` y responden `grams.invalid` ante decimales de más: 0 (tests de TestClient en Price entry, Stock entry y Sale line).
- Respuestas de la API a una cantidad que no es un número (`x`, `NaN`) en Price entry, Stock entry y Sale line distintas de las de antes del cambio: 0.
- Rutas que lanzan un rechazo por decimales de cantidad distinto de `quantity.too_many_decimals`: 0 desde #1340.
- Códigos de rechazo por decimales de cantidad declarados en todo `app/`: 1 (`quantity.too_many_decimals`) una vez que #1451 borre `WithdrawalQuantityTooPrecise` y agregue el test de arquitectura (0 clases fuera de `QuantityTooManyDecimals` con un código que empieza con `quantity.` o contiene `too_precise`).
- Referencias a `stock.withdrawal_grams_too_precise`, `WithdrawalQuantityTooPrecise` o al texto "Grams allow up to two decimals" en `app/`, `web/`, el contrato y el Copy module: 0 una vez que #1451 las borre (búsqueda en el repositorio); hasta entonces nada las lanza.
- Imports de `quantity.py` a `unit.py`: 0 (test de arquitectura).
- Chequeos de decimales contra una Unit fuera de `admits` / `check`: 0.
- Rutas que aceptan una cantidad con más decimales de los que admite la Unit de su Product (Sale line, alta y edición de Stock entry, Low-stock threshold, Opening stock de un Business nuevo, alta y edición de Stock withdrawal): 0 (TestClient: 2,5 y −2,5 rechazados para `unit`, 2,5 aceptado para `kilogram`, 3 aceptado como Opening stock de `unit`; en retiros, 2,5 rechazado para `unit` al registrar y al editar, 2,5 aceptado para `kilogram`, y un retiro mixto juzgado línea por línea).
- Lecturas de Units por retiro registrado o editado: 1, sea cual sea su cantidad de líneas.
- Filas escritas después de un rechazo (Sale, Sale line, Payment, Stock entry, umbral, Sale number consumido, retiro, línea de retiro) y cambios en un retiro guardado tras una edición rechazada: 0.
- Respuestas distintas de las de antes para Products en `gram`, retiros incluidos (2,55 aceptado; 2,555 rechazado, ahora con `quantity.too_many_decimals`): 0 salvo ese código.
- Formulario de retiro ante `quantity.too_many_decimals` (vitest): un solo mensaje del formulario, 0 líneas marcadas y 0 campos tipeados perdidos.
- Rutas o schemas fuera de los tests que dejan fijar `unit`: 0.
- Gate (pytest, vitest, e2e), test_naming y el test de la migración con los valores del comparador M3: pasan.
- Cambios visibles para el vendedor (texto de pantalla, teclado, catálogo, cifras) mientras todo Product está en `gram`: 0.
