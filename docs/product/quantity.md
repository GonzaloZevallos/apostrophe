# Cantidad

## Jobs

- Cuando construyo o cambio stock, ventas o resultados para un negocio que quizás no venda por gramo, quiero que la API, el front, los fakes de fetch, los e2e y la importación de la planilla hablen de cantidad, así puedo sumar unidades y totales por unidad sin traducir gramos a cantidad en ningún lado y sin cambiar un solo valor. (GH-318, parte 4; sirve a "Assume nothing", criterio 4 del BRIEF.)
- Cuando vendo algo que no se mide por gramo (por pieza, por litro, por metro), quiero que cada Product lleve su propia Unit, así registro ventas, stock y precios en esa Unit y nunca veo gramos que no corresponden a mi negocio. (GH-390; la parte 1 es la base: le da una Unit a cada Product y no cambia nada de lo que el vendedor hace o ve.)

## Qué es hoy

En el contrato JSON de stock, ventas y resultados, la cantidad de un producto se llama `quantity`, igual que en el código detrás. El valor sigue siendo el de siempre: gramos, como Decimal con hasta dos decimales. El paso a centésimos de una unidad (ADR-0056) todavía no está hecho.

Desde la parte 1 de GH-390 cada Product tiene una Unit, y todos están en `gram`. La Unit todavía no valida ninguna cantidad en las rutas ni se muestra en ninguna pantalla.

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

- Una cantidad entra en una Unit cuando no tiene más decimales que los que esa Unit admite (`Unit.admits`, `Unit.check`). Toda cantidad que se ingrese para un Product se va a validar solo así, en el caso de uso, después de leer la Unit con un puerto armado para un solo Business. Esta parte construye el chequeo pero no lo conecta a ninguna ruta.
- `app/shared/quantity.py` no importa nada de `app/shared/unit.py`, y un test de arquitectura lo prueba.
- `QuantityByUnit` agrupa cantidades por Unit, en el orden de la lista y sin los montos en cero. Dos cantidades de Units distintas nunca se suman. Todavía ninguna lectura lo usa: toda cifra futura que sume cantidades de varios Products va a ser una lista `*_by_unit` armada con él.

## Unit de un Product

- Todo Product tiene una Unit obligatoria. En el dominio, `Product.unit` no tiene valor por defecto.
- Se guarda en la columna `variety.unit`. La migración dejó todos los Products existentes, los archivados incluidos, en `gram`, sin perder ni mover ninguna Sale line, Price entry, Stock entry, línea de Stock withdrawal, Customer-type price, Low-stock threshold ni Catalog attribute. Los nombres de las restricciones y de los índices de `variety` no cambiaron.
- Si sacar el valor por defecto de la columna rompía una foreign key, la columna puede conservarlo como último recurso, y el PR lo dice.
- Cada forma en que nace un Product le pasa `gram` de forma explícita: New product, el Onboarding, el Spreadsheet import y las factories de test. Es un paso transitorio que mantiene el comportamiento de hoy, no un valor por defecto permanente: una parte posterior de GH-390 hace que la Unit sea elección del vendedor.
- `GET /api/products` y `GET /api/products/{id}` devuelven `unit`, y OpenAPI lista las siete claves. Ninguna otra lectura la lleva todavía: las Sale lines, las Stock entries, los Stock withdrawals, el Catalog, el Pinned catalog y la lista de Archived no cambian.
- La creación no acepta `unit`. Si un cliente lo manda, la ruta lo trata como a cualquier otro campo que no conoce, y el Product nuevo queda en `gram`.

## Rechazo por decimales

- Una cantidad con más decimales de los permitidos se rechaza solo con `QuantityTooManyDecimals`, de código `quantity.too_many_decimals`, definido en `app/shared/quantity.py`. Su mensaje es fijo y nunca lleva el valor ingresado. Pasa en todas las rutas que reciben una cantidad (Products, Stock y Sales).
- Un valor que no es un número sigue respondiendo `grams.invalid`.
- `money.too_many_decimals` es la regla del Money format y no cambia.
- El front (`web/src/api/refusals.ts`, `web/src/format/parse.ts`) lee `quantity.too_many_decimals` donde antes leía el caso de decimales de `grams.invalid`, y cada campo muestra el mismo texto que hoy ("Check the details and try again." en los campos actuales).

## Lo que todavía dice grams en el contrato

Cada caso queda para la parte que lo posee. El plan del Tech Lead completa la lista.

| Campo o mensaje | Dónde | Parte dueña |
|---|---|---|
| Mínimo mayorista (bulk minimum) | Price entry, hexágono de precios | La parte que posee los precios (unidades / precios por tipo de cliente) |
| Rechazo del mínimo mayorista | `app/products/domain/product.py` | La misma |
| Campos con grams | Schemas de onboarding | La parte de onboarding que los toque, junto con unidades |
| Campos con grams | Schemas de catálogo / Telegram | La parte de unidades, junto con el catálogo |
| Código `grams.invalid` (valor que no es un número) | Rutas que reciben una cantidad | Una parte posterior de GH-390 |

`variety_id` y todo campo de producto en el contrato quedan para la parte Product rename on the wire (ADR-0061).

## Fuera de esta parte

Elegir una Unit, mostrarla en una pantalla, validar una cantidad según la Unit del Product en las rutas, sumas por Unit en alguna lectura, cambios en el Catalog y una mejor redacción de los decimales para cada Unit. Todo eso es de partes posteriores de GH-390.

## Métricas

- Campos `grams` en los schemas de stock, ventas y resultados, en los tipos del front, en los fakes de fetch y en los e2e: 0 (búsqueda en el repositorio).
- Diff de los tests de API y del test de importación por el cambio de nombres: solo nombres de campos y redacción de `detail`, más los dos casos 422 nuevos del umbral; 0 valores cambiados.
- Importación de la planilla: mismos registros y mismos valores que antes del cambio.
- Products con una Unit distinta de `gram` después de la migración: 0.
- Filas de tablas hijas perdidas o movidas a otro Product (conteos y multisets de `variety_id`, antes y después): 0.
- Rutas que reciben una cantidad y todavía responden `grams.invalid` por exceso de decimales: 0.
- Creadores de Product que no pasan la Unit de forma explícita: 0 (mypy).
- Gate (pytest, vitest, e2e), comparador de migraciones M3, test_naming y test de arquitectura: pasan.
- Cambios visibles para el vendedor (texto de pantalla, catálogo, cifras): 0.
