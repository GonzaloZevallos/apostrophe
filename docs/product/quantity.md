# Cantidad

## Jobs

- Cuando construyo o cambio stock, ventas o resultados para un negocio que quizás no venda por gramo, quiero que la API, el front, los fakes de fetch, los e2e y la importación de la planilla hablen de cantidad, así puedo sumar unidades y totales por unidad sin traducir gramos a cantidad en ningún lado y sin cambiar un solo valor. (GH-318, parte 4; sirve a "Assume nothing", criterio 4 del BRIEF.)
- Cuando vendo algo que no se mide por gramo (por pieza, por litro, por metro), quiero que cada Product lleve su propia Unit, así registro ventas, stock y precios en esa Unit y nunca veo gramos que no corresponden a mi negocio. (GH-390; la parte 1 es la base: le da una Unit a cada Product y no cambia nada de lo que el vendedor hace o ve.)
- Cuando la app chequea una cantidad que mandó un vendedor (en una Price entry, una Stock entry o una Sale line), quiero que una cantidad con decimales de más se rechace con un solo código que no nombre gramos, y que todo chequeo de Unit se haga en un solo lugar, así las partes posteriores de Units pueden chequear los decimales de cada Unit sin fijar gramos en el código. El vendedor ve exactamente lo mismo que hoy. (GH-390, continuación de #1336; sirve a "Assume nothing".)
- Cuando vendo un Product por algo que no es el gramo, o le puse la Unit equivocada al crearlo, quiero cambiarle la Unit mientras todavía no registré nada contra él, así cada cantidad que registre desde entonces significa lo que quise decir, sin tener que borrar el Product y crearlo de nuevo. (GH-390, parte 3; sirve a "Assume nothing". Por ahora solo en la API: el vendedor lo aprovecha cuando salga la parte del campo Unit.)

## Qué es hoy

En el contrato JSON de stock, ventas y resultados, la cantidad de un producto se llama `quantity`, igual que en el código detrás. El valor sigue siendo el de siempre: gramos, como Decimal con hasta dos decimales. El paso a centésimos de una unidad (ADR-0056) todavía no está hecho.

Desde la parte 1 de GH-390 cada Product tiene una Unit, y todos están en `gram`. Desde la continuación de #1336 existe el rechazo único por decimales de más y el chequeo de una cantidad contra una Unit (`admits` / `check`). Desde la parte 3 de GH-390 la API deja cambiar la Unit de un Product sin Product history que no esté archivado, y chequea contra la Unit el Bulk minimum de una Price entry nueva. Ninguna pantalla manda ni muestra la Unit todavía, así que en pantalla todo Product sigue en `gram`.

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
- El vendedor no ve ningún cambio: el texto de pantalla, el catálogo y todas las cifras se leen igual. Una palabra de pantalla que dice gramos queda así hasta que una parte posterior de GH-390 muestre la Unit.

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
- `GET /api/products` y `GET /api/products/{id}` devuelven `unit`, y OpenAPI lista las siete claves. Ninguna otra lectura la lleva todavía: las Sale lines, las Stock entries, los Stock withdrawals, el Catalog, el Pinned catalog y la lista de Archived no cambian.
- La creación no acepta `unit`. Si un cliente lo manda, la ruta lo trata como a cualquier otro campo que no conoce, y el Product nuevo queda en `gram`.

## Cambio de la Unit de un Product (GH-390, parte 3)

Solo en la API: ninguna pantalla manda `unit` hasta la parte del campo Unit, así que en pantalla todo Product sigue en `gram`.

- La ruta de edición del Product que ya existe acepta `unit`, solo para el Business de la Session. Para otro Business responde el mismo 404 que para un Product desconocido, y no revela que el Product existe.
- **Unit bloqueada.** La Unit de un Product está bloqueada cuando tiene Product history (alguna Sale line, Stock entry o línea de Stock withdrawal) o cuando está archivado.
- **La misma Unit no es un cambio.** Mandar la Unit que el Product ya tiene se acepta sin chequear el bloqueo ni el encaje, esté o no bloqueada. Las ediciones comunes (nombre, Catalog attributes) de un Product con historial siguen funcionando.
- **Primero el bloqueo.** Un Product con la Unit bloqueada al que se le manda otra Unit responde 409 `product.unit_locked`, aunque la Unit nueva tampoco encaje.
- **Encaje.** Solo para un Product cuya Unit no está bloqueada: la Unit nueva tiene que admitir, con `Unit.check`, el Bulk minimum de cada Price entry del Product y su Low-stock threshold. Si uno no encaja, responde 422 `quantity.too_many_decimals` con `field` igual a `bulk_minimum` o `low_stock_threshold`, sin el valor en el `detail`. El caso de uso lee el Low-stock threshold a través de un puerto de products que implementa el adaptador de stock, respetando la dirección products-stock de los tests de arquitectura.
- **Cambio con guarda.** El `UPDATE variety SET unit` cambia la fila solo si el Product es del Business y todavía no tiene Sale line, Stock entry ni línea de Stock withdrawal. Cero filas cambiadas en un Product que existe responde 409 `product.unit_locked`: cubre el historial que llega entre el chequeo y el cambio.
- Todo el cambio es un solo commit, a través de Transaction.
- **Respuestas.** `GET /api/products`, `GET /api/products/{id}` y la respuesta de la edición llevan un booleano que dice si la Unit está bloqueada (Product history o archivado). Está en el snapshot de OpenAPI; ninguna pantalla lo lee todavía.
- Las Price entries y el Low-stock threshold no son Product history y nunca bloquean la Unit.
- **Archived products.** Un Product archivado tiene la Unit bloqueada, tenga o no Product history, así que vuelve de Archived con la misma Unit que tenía. Al restaurarlo, su Unit queda bloqueada solo si tiene Product history.
- **Price entry nueva.** `manage_prices` chequea con `Unit.check` el Bulk minimum de una Price entry nueva contra la Unit del Product: 2,5 se rechaza con `quantity.too_many_decimals` en un Product en `unit` y se acepta en uno en `kilogram`.
- **Límite conocido (carreras aceptadas).** Un cambio de Unit puede confirmarse entre que una primera Sale lee la Unit y la inserta, o en el mismo instante en que otro dispositivo guarda una Price entry o un Low-stock threshold chequeados contra la Unit anterior, o que se guardan entre el chequeo de encaje y el cambio. Lo peor que pasa es que una cantidad válida en centésimos se muestre con más decimales que los que muestra su Unit; no se pierde ningún dato ni cambia ninguna cifra.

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

`variety_id` y todo campo de producto en el contrato quedan para la parte Product rename on the wire (ADR-0061).

## Fuera de esta parte

Elegir o mostrar una Unit en una pantalla (el campo Unit, la marca de Unit bloqueada, cantidades en otra Unit que no sea gram), cambiar una Unit cuando ya hay historial, reescribir cantidades guardadas, chequear contra la Unit de su Product las cantidades de Sale lines y Stock entries, sumas por Unit en alguna lectura, cambios en el Catalog, la respuesta de la API a una cantidad que no es un número, el rechazo de los Stock withdrawals (#1340) y una mejor redacción de los decimales para cada Unit. Todo eso es de partes posteriores de GH-390.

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
- Cambios de Unit aceptados en un Product con la Unit bloqueada (Product history o archivado): 0 (TestClient).
- Products que quedan con un Bulk minimum o un Low-stock threshold que su Unit no admite, después de un cambio de Unit o de una Price entry nueva hechos uno tras otro: 0 (TestClient; fuera de las carreras aceptadas del límite conocido).
- Ediciones con la Unit actual rechazadas en un Product con la Unit bloqueada: 0.
- Respuestas a otro Business distintas del 404 de un Product desconocido en la edición con `unit`: 0 (barrido de aislamiento).
- Gate (pytest, vitest, e2e), test_naming y el test de la migración con los valores del comparador M3: pasan.
- Cambios visibles para el vendedor (texto de pantalla, catálogo, cifras): 0.
