## Jobs

- Cuando construyo o cambio stock, ventas o resultados para un negocio que quizás no venda por gramo, quiero que la API, el front, los fakes de fetch, los e2e y la importación de la planilla hablen de cantidad, así puedo sumar unidades y totales por unidad sin traducir gramos a cantidad en ningún lado y sin cambiar un solo valor. (GH-318, parte 4; sirve a "Assume nothing", criterio 4 del BRIEF.)
- Cuando vendo algo que no se mide por gramo (por pieza, por litro, por metro), quiero que cada Product lleve su propia Unit, así registro ventas, stock y precios en esa Unit y nunca veo gramos que no corresponden a mi negocio. (GH-390; la parte 1 es la base: le da una Unit a cada Product y no cambia nada de lo que el vendedor hace o ve.)
- Cuando la app chequea una cantidad que mandó un vendedor (en una Price entry, una Stock entry o una Sale line), quiero que una cantidad con decimales de más se rechace con un solo código que no nombre gramos, y que todo chequeo de Unit se haga en un solo lugar, así las partes posteriores de Units pueden chequear los decimales de cada Unit sin fijar gramos en el código. El vendedor ve exactamente lo mismo que hoy. (GH-390, continuación de #1336; sirve a "Assume nothing".)
- Cuando registro una Sale line, una Stock entry (de cualquier origen, Opening stock incluido y un Adjustment de cualquier signo) o un Low-stock threshold para un Product, quiero que la app rechace una cantidad con más decimales de los que admite la Unit de ese Product, así mi Stock, mis Lots y mis totales nunca guardan una cantidad que no puedo entregar ni contar. (GH-390, parte 4; sirve a "Assume nothing": la regla sigue la Unit de cada Product.)
- Cuando reviso lo que tengo de un Product (en Products, en su página, en sus Stock entries, en un Stock withdrawal, en su Low-stock threshold o en la línea de Stock bajo de Home), quiero que cada cantidad muestre la Unit en que se mide ese Product, así la leo bien a la primera y nunca confundo una Unit con otra. A un Business que vende por kilo, por litro o por pieza nunca se le muestran gramos. (GH-390, parte 9 y sus continuaciones #1378, #1376 y #1377; sirve a "Assume nothing" aplicado a leer el Stock. Es de solo lectura: muestra la Unit que el Product ya tiene. La parte 9 entrega solo el contrato: cada respuesta de stock lleva la Unit; las pantallas llegan con #1378, #1376 y #1377.)
- Cuando miro una Sale ya registrada (en su detalle, en su tarjeta de la lista de Sales o en el Sale bill que le comparto al Customer), quiero que cada cantidad de línea lleve la Unit de su Product, escrita igual en todas partes ("1,25 kg", "2 L", "3 u"), así ni yo ni mi Customer tenemos que adivinar qué se entregó. (GH-390, parte 10 entrega solo el backend: la API lleva la Unit de cada línea. Las pantallas que la escriben son #1394, #1395 y #1391. La cuenta del Customer no muestra líneas ni cantidades, así que no entra.)
- Cuando miro un total de lo que tengo o de lo que vendí y mis Products se miden en Units distintas, quiero ver la cantidad de cada Unit por separado en una línea corta, sin las Units que están en cero, así leo cantidades reales y nunca un número que suma kilogramos con unidades. Y cuando tipeo una cantidad que mi Unit no admite, quiero que me digan claramente qué admite. (GH-390, continuación de #1337; esta parte construye la línea y los textos de rechazo y no los muestra en ninguna pantalla; los conectan partes posteriores de GH-390. Sirve a "Assume nothing".)
- Cuando miro una semana o un mes en Home, o un mes en Analysis, quiero ver cuánto producto regalé como Gifts, en cada Unit en que vendo, así sé cuánto estoy regalando sin una cifra que sume kilos con unidades. (GH-390, parte 6; sirve a "Assume nothing": no supone gramos ni ninguna Unit sola. Antes no había ningún rodeo, porque ningún Business puede tener todavía Units mezcladas; esta parte deja la cifra correcta antes de que se pueda elegir una Unit. La cifra dice cuánto producto se regaló, no cuánto costó: el costo de los Gifts ya está en el Cost of goods sold y en el Margin.) Criterios de éxito propios:
  1. Un Business con Products en más de una Unit lee una cifra por Unit, por ejemplo "1,5 kg · 3 u". Ninguna cifra en pantalla ni en la API suma cantidades de Units distintas.
  2. Un Business que vende solo por gramo lee lo mismo que hoy, por ejemplo "3,5 g". La única excepción es un período sin Gifts, que muestra "0" (decisión 1 del dueño).
  3. Home Week y la fila de esa semana en Analysis dan las mismas cifras. Lo mismo pasa con Home Month, la fila de ese mes y la cabecera de ese mes en Analysis.
  4. Una Unit sin nada regalado en el período no aparece, y nunca se muestra "0 kg".

# Cantidad

## Qué es hoy

En el contrato JSON de stock, ventas y resultados, la cantidad de un producto se llama `quantity`, igual que en el código detrás. El valor sigue siendo el de siempre: Decimal con hasta dos decimales. El paso a centésimos de una unidad (ADR-0056) todavía no está hecho.

Desde la parte 1 de GH-390 cada Product tiene una Unit, y todo Product que nace por la app queda en `gram`: ninguna ruta deja fijar otra Unit todavía. Desde la continuación de #1336 existe el rechazo único por decimales de más y el chequeo de una cantidad contra una Unit (`admits` / `check`). Desde la parte 4 de GH-390 las Sale lines, las Stock entries y el Low-stock threshold se chequean contra la Unit de su Product; los Stock withdrawals todavía no (#1340). Desde la parte 9 de GH-390 cada respuesta de stock lleva la Unit de su Product y `GET /stock` responde su total por Unit (ver "La Unit en el contrato de stock"). Desde la parte 10 de GH-390 las lecturas de Sales llevan la Unit de cada Sale line, y el detalle además `total_quantity_by_unit`; las pantallas que la escriban son #1395, #1394 y #1391. Desde la continuación de #1337 el front tiene la línea de varias Units (`formatQuantityByUnit`), los textos de rechazo por Unit y el chequeo cruzado de las listas de Units. Desde la parte 6 de GH-390 la cantidad regalada que cruza Products en Home (Week y Month) y en Analysis (filas de semana y de mes y cabecera del mes) viaja como `quantity_gifted_by_unit` y se muestra con `formatQuantityByUnit` (ver "La cantidad regalada por Unit en Home y Analysis"). Fuera de esa cifra, la Unit todavía no se muestra en ninguna pantalla: ningún otro componente lee esos campos, y un Business en `gram` ve exactamente lo mismo que antes, salvo el "0" de un período sin Gifts.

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
- El vendedor no ve ningún cambio de texto: el texto de pantalla, el catálogo y todas las cifras se leen igual. Una palabra de pantalla que dice gramos queda así hasta que una parte posterior de GH-390 muestre la Unit ahí.

## Rechazo por decimales de más

Decisión: [un solo rechazo por decimales de más y un chequeo de Unit solo por admits y check](../adr/20261209-un-solo-rechazo-por-decimales-de-mas-y-un-chequeo-de-unit-solo-por-admits-y-check.md).

- Hay un solo rechazo por decimales de más: `QuantityTooManyDecimals`, una subclase de `InvalidQuantity` en `app/shared/quantity.py`, con el código `quantity.too_many_decimals` y un mensaje fijo que nunca lleva el valor mandado.
- El chequeo de 2 decimales de `Quantity.of` lo lanza.
- Un valor que no es un número (`x`, `NaN`) sigue rechazado por `Quantity.of` con `grams.invalid`. En la API, la validación del pedido lo rechaza antes de llegar a `Quantity.of`, y esa respuesta queda exactamente igual que antes de este cambio.
- Toda cantidad leída con `Quantity.of` responde `quantity.too_many_decimals` ante decimales de más: el Bulk minimum de una Price entry (`products/adapters/router.py`), la Sale line (`sales/adapters/router.py`), y la Stock entry, su edición y la cantidad opcional de `stock/adapters/router.py`.
- El cambio de código es inmediato, sin un período en que la API responda los dos: el único cliente es el front propio, que sale en el mismo cambio.
- Los Stock withdrawals conservan `stock.withdrawal_grams_too_precise` hasta que #1340 lo retire. El código propio de `sales/domain/pricing.py` no cambia.
- El Spreadsheet import no cambia: el rechazo nuevo sigue siendo un `InvalidQuantity`, y a lo sumo el informe del Operator imprime el mensaje fijo nuevo, que nunca aparece en pantalla.
- El front aprende `quantity.too_many_decimals` por `contract.json`, `refusalKeys.json` y `priceFieldRules.ts` (`api/refusals.ts` lo deriva del contrato y `format/parse.ts` nunca lee un código de la API), y muestra el mismo texto que antes mostraba para el caso de decimales de `grams.invalid` ("Check the grams entered"). Ningún texto de pantalla cambia todavía; la redacción por Unit en los campos de la Stock entry y del Low-stock threshold está planificada (ver "Planificado: la Unit en las pantallas de stock").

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
- `QuantityByUnit` agrupa cantidades por Unit: los ítems salen en el orden del enum, los montos en cero se descartan, dos montos de la misma Unit se suman y los de Units distintas nunca se mezclan. Desde la parte 9 de GH-390 lo usa `GET /stock` para `total_by_unit`; desde la parte 10, el detalle de una Sale para `total_quantity_by_unit` (más abajo); y desde la parte 6, resultados para `quantity_gifted_by_unit` del Panel y de Analysis, que es la primera cifra por Unit que se muestra en pantalla.
- Lo decide un ADR corto: un solo rechazo por decimales, la dirección de los imports y el chequeo de Unit solo con `admits` / `check`, con una línea que deja `stock.withdrawal_grams_too_precise` para #1340.

## Línea de varias Units y textos de rechazo por Unit (front)

Desde la continuación de #1337 (parte 2 de GH-390). Es solo front. Desde la parte 6 de GH-390, `formatQuantityByUnit` está conectado a Home y Analysis (ver "La cantidad regalada por Unit en Home y Analysis") y su entrada salió de `web/scripts/docs/front-exclude.json`. Los textos de rechazo por Unit todavía no están conectados a ninguna pantalla y conservan su entrada hasta que la parte que los conecte la saque (D-62e6dc23). Los invariantes de #1337 siguen igual.

### `formatQuantityByUnit`

- Vive en `web/src/format/`. Recibe una lista de `{unit, quantity}`, la misma forma que `total_by_unit`, `total_quantity_by_unit` y `quantity_gifted_by_unit`, y devuelve una línea de texto unida con " · " ("1,5 kg · 3 u").
- Cada entrada se escribe solo con `formatQuantity`, con la misma conversión que usa para las cantidades de la API. Así cada cantidad se ve exactamente igual que una cantidad suelta. No hay otra conversión ni otro formato de número.
- Conserva el orden en que llega la lista y no ordena las Units. El orden lo fija la fuente (hoy `QuantityByUnit`, en el orden del enum), así que todas las pantallas lo muestran igual.
- Nunca junta dos entradas, ni de la misma Unit ni de Units distintas: agrupar es trabajo de `QuantityByUnit`.
- Solo descarta los ceros exactos. Una cantidad negativa se muestra con su signo menos ("-0,5 kg · 3 u"), porque el Stock bajo cero se muestra y nunca se oculta.
- Una lista vacía, o una en la que todas las entradas son cero, da un string vacío y nunca "0". Qué muestra una pantalla en ese caso lo decide la parte de esa pantalla. En Home y Analysis, desde la parte 6, es un "0" sin Unit (ver más abajo).

### Textos de rechazo por Unit

- Viven solo en `web/src/copy/units.ts`, que es parte del Copy module. Son dos templates compartidos, no una copia por Unit. Ninguna pantalla escribe los suyos.
- Una Unit con 0 decimales recibe "{Plural} take whole numbers only.".
- Una Unit con 1 o 2 decimales recibe "{Plural} allow up to {decimals} decimals.", donde el número son los decimales de esa Unit. Con 1 decimal dice "allow up to 1 decimal": por ADR-0056 una Unit admite de 0 a 2 decimales, así que 1 es válido aunque hoy ninguna Unit lo tenga. La forma en singular también vive en el Copy module.
- El template pone la mayúscula del comienzo de la oración. Si hace falta código para eso, vive en `copy/units.ts`. El plural guardado en `UNIT_TEXT` (`products:unit.*`) no cambia, y ni el formateador ni ninguna pantalla cambian mayúsculas. Una traducción futura (#317) decide sus propias mayúsculas.
- Todavía no los usa ninguna pantalla. La clave neutra planificada para el rechazo `quantity.too_many_decimals` en los campos de la Stock entry y del Low-stock threshold (ver "Planificado: la Unit en las pantallas de stock") no cambia con esta parte. Si estos templates la reemplazan, lo decide la parte que los conecte.

### Chequeo cruzado de las listas de Units

- Un test de vitest compara tres listas: las claves del Fixed set de Unit, el enum `unit` del OpenAPI versionado y `copy/units.ts`.
- Falla en las dos direcciones: cuando a una lista le falta una clave y cuando una lista tiene una clave de más. El mensaje nombra la clave y cuál de las tres listas no la tiene.
- Una Unit está completa solo si tiene nombre, plural y abreviatura, y si los dos templates de rechazo resuelven para ella, incluida la variante que corresponde a sus propios decimales. Si falta algo, el chequeo falla. Así ninguna Unit le llega al vendedor con la mitad de sus palabras.
- La comparación es una función pura. Los casos de falla se prueban con listas armadas en el test, y con las listas reales del repositorio el chequeo pasa.

## Unit de un Product

- Todo Product tiene una Unit obligatoria. En el dominio, `Product.unit` no tiene valor por defecto.
- Se guarda en la columna `variety.unit`. La migración dejó todos los Products existentes, los archivados incluidos, en `gram`, sin perder ni mover ninguna Sale line, Price entry, Stock entry, línea de Stock withdrawal, Customer-type price, Low-stock threshold ni Catalog attribute. Los nombres de las restricciones y de los índices de `variety` no cambiaron.
- Si sacar el valor por defecto de la columna rompía una foreign key, la columna puede conservarlo como último recurso, y el PR lo dice.
- Cada forma en que nace un Product le pasa `gram` de forma explícita: New product, el Onboarding, el Spreadsheet import y las factories de test. Es un paso transitorio que mantiene el comportamiento de hoy, no un valor por defecto permanente: una parte posterior de GH-390 hace que la Unit sea elección del vendedor.
- `GET /api/products` y `GET /api/products/{id}` devuelven `unit`, y OpenAPI lista las siete claves. Desde la parte 9 de GH-390 también la llevan las lecturas de stock (ver "La Unit en el contrato de stock"). Desde la parte 10 de GH-390 también la llevan las Sale lines de las lecturas de Sales (ver "La Unit en las Sale lines leídas"). Desde la parte 6 de GH-390 la lleva `quantity_gifted_by_unit` del Panel y de Analysis. El Catalog, el Pinned catalog y la lista de Archived todavía no la llevan, y el Panel no la lleva en ninguna otra cifra.
- La creación no acepta `unit`. Si un cliente lo manda, la ruta lo trata como a cualquier otro campo que no conoce, y el Product nuevo queda en `gram`.
- Todavía no hay una ruta que fije una Unit distinta de `gram` ni un bloqueo de la Unit. Los tests crean Products en `unit` y en `kilogram` con un helper que existe solo en los tests, que usa el alta propia del adaptador de products para un solo Business y pasa la Unit de forma explícita. La parte posterior de GH-390 que agrega la ruta de la Unit y su bloqueo reemplaza ese helper por la ruta, lo borra y prueba el bloqueo.

## Chequeo contra la Unit del Product

Desde la parte 4 de GH-390, toda cantidad que entra para un Product se chequea contra la Unit de ese Product.

- **Dónde**: en el caso de uso, después de leer la Unit mediante un puerto construido para un solo Business, y siempre con `Unit.check`. En ventas, `VarietyPricing` lleva `unit`, que lee el adaptador `price_book`; en stock, `VarietyCatalog.units(variety_ids) -> dict[int, Unit]` lee las Units en una sola consulta. Un Product que no existe, o que es de otro Business, da el not-found de siempre.
- **Rechazo**: siempre el único 422 `quantity.too_many_decimals`, aunque haya varias cantidades mal; un pedido rechazado no guarda nada.
- **Sales**: se chequea cada Sale line antes de calcular el precio, los Gifts y las líneas con Special price incluidos (un Gift igual entrega y saca su cantidad del Stock; un Special price reemplaza solo el total de la línea). Una línea mal rechaza la Sale entera: no se guarda ninguna Sale, Sale line ni Payment, no sale nada del Stock y no se consume ningún Sale number. La comparación con el Bulk minimum no cambia (#1331, #1348).
- **Stock entries**: se chequea cada alta y cada edición, de cualquier origen (Purchase, Harvest, Opening stock, Adjustment). En una edición cuenta la Unit del Product en el que queda la entrada. Un Adjustment negativo se juzga por su magnitud: −2,5 se rechaza para un Product en `unit` igual que 2,5. La Opening stock de un Business nuevo sigue la misma regla: 2,5 se rechaza para un Product en `unit` y 3 se acepta.
- **Low-stock threshold**: se chequea contra la Unit de su Product. `{"quantity": null}` sigue apagando el umbral y no se chequea.
- **Sin cambios**: un Product en `gram` admite hasta dos decimales como antes, y nada de lo ya registrado se vuelve a chequear ni cambia. Un valor que no es un número responde igual que antes.
- **Pantalla**: no cambia nada todavía. El rechazo se ve como el front ya muestra `quantity.too_many_decimals`. La redacción por Unit en la Stock entry y el umbral está planificada para las partes de pantalla (ver abajo).
- **Hueco conocido**: las líneas de Stock withdrawal todavía no se chequean contra la Unit; hasta #1340, un retiro de 2,5 de un Product en `unit` se acepta.

## La Unit en el contrato de stock

Desde la parte 9 de GH-390 (decisión 2 del humano: solo el backend y los tipos de la API del front). Es aditivo: agrega campos y no saca ninguno.

- **Qué la lleva**: cada Stock entry (`EntryOut`: alta, lectura y edición de `/api/stock/entries`, y las entradas de `GET /stock`), cada fila de los movimientos de un Product (`GET /api/products/{product_id}/movements`, entradas y retiros, todos en la Unit de ese Product), el stock por Product (`ProductStockOut`, en `GET /stock` y en la respuesta del `PUT` del umbral) y cada línea de un Stock withdrawal (`WithdrawalLineOut`, en `GET`, `POST` y `PUT` de `/api/stock/withdrawals`), cada una con la Unit de su propio Product.
- **Total por Unit**: `GET /stock` agrega `total_by_unit`, una lista de `{unit, quantity}` armada con `QuantityByUnit`: en el orden del enum, sin las Units en cero, los Archived products incluidos, y nunca suma cantidades de Units distintas. `total` sigue presente hasta la parte que muestre `total_by_unit`.
- **Total de un retiro**: `WithdrawalOut.total_quantity` sigue igual hasta #1376, que lo reemplaza por un total por Unit. Hasta entonces es un hueco conocido y acotado frente a "nunca se suman Units".
- **Cómo se lee la Unit**: solo por `require_units(catalog, ids)` en `app/stock/application/variety_use.py`, una sola llamada a `VarietyCatalog.units` por pedido, sobre los Products que ya están en la respuesta, mediante el puerto construido para un solo Business. Si falta la Unit de algún id, lanza `UnitMissing` (`app/stock/application/errors.py`), sin código, que termina en el 500 de siempre: nunca se supone `gram`.
- **Sin cambios**: ninguna ruta, entrada ni alcance nuevos; otro Business sigue respondiendo 404. Para un Product en `gram` la respuesta es la de antes más el campo `unit`.
- **Front**: en `web/src/api/stock.ts`, `StockEntry`, `VarietyStock` y `WithdrawalLine` agregan `unit?: Unit` y `StockView` agrega `total_by_unit?`. Son opcionales solo hasta que #1378, #1376 y #1377 los usen en pantalla, y cada una de esas partes saca el `?` de lo que conecta; ningún código lee una Unit ausente como `gram`. `contract.json`, los fixtures de movimientos y de retiro y el snapshot de OpenAPI siguen al contrato. Ninguna pantalla, clave de copy ni localizador de e2e cambia.

## Planificado: la Unit en las pantallas de stock (#1378, #1376, #1377; todavía no en el código)

Es de solo lectura: muestra la Unit que cada Product ya tiene; nadie la elige ni la cambia acá. Cuando se entregue, donde stock.md dice "gramos" en una de estas pantallas se va a leer "la cantidad en la Unit del Product". Reparto: la lista de Products y la sección de stock de la página de un Product, en #1378; "All entries" y los retiros, en #1376; el umbral, la línea resumen de stock, la línea de Stock bajo de Home y la `unit` del Panel, en #1377.

- **Pantallas**: la lista de Products, la sección de stock de la página de un Product (su detalle de estado y las filas de "Stock and entries" incluidos), "All entries", el detalle de un Stock withdrawal y sus datos, la sección del Low-stock threshold ("Low stock warning"), la línea resumen de stock y la línea de Stock bajo de Home.
- **Texto de una cantidad**: lo arma solo `formatQuantity(h, unit)` en el front (y `_quantity` del dominio del Catalog en el backend). La abreviatura de cada Unit sale de una sola clave de copy por Unit, nunca de un literal. Una línea con varias Units la arma solo `formatQuantityByUnit`.
- **Mismo Product, misma Unit**: el Stock, las Stock entries, las líneas de retiro y el umbral de un Product se muestran todos en su Unit.
- **Líneas que cubren varios Products**: con Products de Units distintas, una cifra por Unit, en el orden en que las devuelve el servidor, que es el mismo en cada visita; nunca se suman cantidades de Units distintas. Un Business con una sola Unit ve una sola cifra, como hoy. La línea de Stock bajo de Home nombra cada Product con su propia cantidad en su propia Unit, sin sumar nada. No se crea ninguna línea resumen nueva, y el total de todo el Stock que responde la API sigue sin mostrarse.
- **Retiros**: cada línea muestra su cantidad en la Unit de su Product, y su parte pendiente ("and N … without cost") usa esa misma Unit. No se agrega ningún total nuevo; un total que ya se mostraba (la confirmación de eliminación incluida) pasa a ser una cifra por Unit.
- **Líneas que nombran gramos con palabras** ("No grams since dd/mm", "You are warned below …", "It has … today", las confirmaciones de eliminación de una Stock entry y de un retiro, y el texto del rechazo `quantity.too_many_decimals` bajo el campo de cantidad de la Stock entry y del Low-stock threshold, hoy "Check the grams entered"): toda cifra va por `formatQuantity`; para un Product en `gram` el texto queda exactamente como hoy, y para cualquier otra Unit se usa una sola clave de copy neutra que no nombra ninguna Unit con palabras y nunca repite lo tipeado. El front elige la clave por la Unit del Product del campo (en una edición, el Product en el que quedaría la entrada), nunca por el `detail` de la API. En el Bulk minimum de la Price entry y en el retiro (`stock.withdrawal_grams_too_precise`, #1340) el texto queda como hoy.
- **Campos de cantidad**: el teclado sale de `inputModeFor(unit)`, también en las líneas del retiro. Un campo que ya nombraba una unidad (un sufijo o una etiqueta "g") nombra la Unit del Product; uno que no nombraba ninguna no recibe una etiqueta nueva.
- **Archived products**: su página de solo lectura, sus Stock entries y sus líneas de retiro pasadas muestran la Unit igual que un Product activo.
- **Days left**: cuenta días, no cantidad, así que no cambia.
- **Un Business en `gram`** (todos los que existen hoy) lee exactamente el mismo texto que antes, carácter por carácter. Los localizadores de e2e que dependían de un texto de cantidad cambiado se migran en la misma tarea y ningún elemento se vuelve a poner, visible u oculto, para satisfacerlos (D-69509906).
- **Antes de construir**: el detalle de un retiro con líneas de dos Units, las dos confirmaciones de eliminación y el texto neutro no tienen dibujo aprobado; cada uno pasa por el dueño antes de construirse (regla de dirección de diseño del 2026-12-03). La redacción de precio y costo por gramo ("x g") es de precios y la toma otra parte de GH-390.

## La Unit en las Sale lines leídas

Desde la parte 10 de GH-390, las lecturas de Sales llevan la Unit de cada Sale line. Esta parte es solo backend: ninguna pantalla ni texto cambia, y todas siguen escribiendo la cantidad de una línea como gramos, lo que es correcto mientras ningún Product pueda tener otra Unit.

- **Backend**: las lecturas de Sales que devuelven Sale lines (la lista, el detalle y el `bill` del detalle) llevan el `unit` de cada línea, que es la Unit actual de su Product, leída del mismo join con el Product que ya trae su nombre, filtrado por Business y sin consulta nueva. El campo de la API dice `unit`; las columnas siguen siendo `variety_id`. La Unit no se guarda en la Sale line y es obligatoria, sin valor por defecto, en todo schema de Sale line; la lista y el detalle comparten el mismo fragmento de línea (`SaleLineDetailOut` es `SaleLineOut` más `cost`).
- **Total por Unit**: el detalle agrega `total_quantity_by_unit`, una lista `[{unit, quantity}]` armada con `QuantityByUnit` en el caso de uso (ítems en el orden del enum, totales en cero descartados); nunca se suman Units distintas. `total_quantity` no se toca: lo lee la confirmación de borrado hasta que #1394 lo retire. Hasta entonces la API conserva ese campo, que suma cantidades de Products distintos.
- **Archived products**: sus líneas llevan su Unit como cualquier otra.
- **La cuenta del Customer no cambia**: no devuelve líneas ni cantidades.
- **Front**: solo los tipos de la API (`web/src/api/sales.ts`) y las fixtures tipadas reciben los campos nuevos; ningún código de render cambia. El helper `formatApiQuantity(apiQuantity, unit)` de `web/src/format/quantity.ts` lo construye #1395, la primera parte de pantalla, y #1394 y #1391 lo usan sin escribir su propia conversión.
- **Para las partes de pantalla**: la cantidad y su Unit se escriben solo con `formatQuantity` (espacio duro entre cifra y abreviatura, abreviatura de la única clave de copy por Unit), una sola pieza que nunca se parte en el teléfono; cuando no entra junto al nombre del Product, el nombre pasa completo a una segunda línea y nunca se corta (decisión del dueño, Design 1: A). El sufijo "/g" del precio mayorista del Sale bill sigue en la entrada única `saleBill` hasta la parte de precios por Unit.

## La cantidad regalada por Unit en Home y Analysis

Desde la parte 6 de GH-390. Esta sección manda sobre lo que results.md ("Gramos regalados", Week y Month) y analysis.md ("You gave away" en las filas, "Cantidades en cero", la cabecera del mes y los campos de "Lo que sumó el Dibujo 9") dicen de la cantidad regalada que cruza Products. Donde esos archivos dicen `quantity_gifted`, `formatGrams(quantity_gifted)` o "0 g" para esas cifras, vale lo que dice esta sección.

- **Qué cifra**: la cantidad de las líneas de Gift del período, sumada entre todos los Products, Archived products incluidos. Los Stock withdrawals y los Adjustments nunca son cantidad regalada.
- **API**: `quantity_gifted` se reemplaza por `quantity_gifted_by_unit: [{unit, quantity}]` en `periods.week` y `periods.month` del Panel, y en cada fila de semana (`WeekOut`), cada fila de mes (`MonthRowOut`) y la cabecera del mes de `GET /analysis`. El cambio es inmediato, sin un período en que la API mande los dos, porque el único cliente es nuestro propio front, que se pasa a la lista en el mismo cambio. El PR lo declara con una línea `Breaking-API:` (ADR-0066). Siguen al contrato el snapshot de OpenAPI, `contract.json`, los fakes de fetch y las fixtures.
- **Lo que no cambia en la API**: las filas por Product de Analysis conservan su `quantity_gifted` escalar, porque es de un solo Product. `quantity_sold`, la cifra única `quantity` de Analysis, el `pending_quantity` de `month_profit` y el bloque `today` del Panel tampoco cambian.
- **Cómo se arma**: con `QuantityByUnit`, dentro del mismo cálculo `totals_between` que comparten el Panel y Analysis (ADR-0020). Los ítems salen en el orden del enum, sin las Units en cero, y nunca se suman cantidades de Units distintas. Cada Gift, también uno pasado, cuenta en la Unit actual de su Product, como en las lecturas de Sales.
- **Cómo se lee la Unit**: un puerto nuevo de resultados, implementado en el adaptador de products y conectado en `app/main.py` como `LineCosts`. Está construido para un solo Business y hace una sola lectura por pedido, sobre los Products con Gifts de la respuesta. Si falta la Unit de un Product, el pedido termina en el 500 de siempre: nunca se supone `gram`. La cantidad de sentencias de `/panel` y de `/analysis` no crece con la historia, y nada de otro Business entra ni se deja ver.
- **Dónde se muestra**:
  - Home Week y Month ("You gave away");
  - las filas de semana y de mes de Analysis (tarjeta del teléfono y columna "You gave away" de la computadora);
  - la cabecera del mes de Analysis ("given away").

  Las etiquetas no cambian. En todos los casos la cifra la escribe solo `formatQuantityByUnit`, que une las Units con " · " y nunca las reordena.
- **Período sin Gifts**: la lista llega vacía y la pantalla muestra "0", un cero real sin ninguna Unit, con el formato numérico de la app (decisión 1 del dueño). Nunca un guion ni un blanco, y la línea nunca se oculta. Ninguna Unit se escribe como literal y no se agrega ninguna clave de copy que nombre una Unit.
- **Un Business en `gram`**: lee el mismo texto que antes, por ejemplo "3,5 g". La única diferencia es el período sin Gifts, que pasa de "0 g" a "0".
- **Una cifra larga en el teléfono** (decisión 2 del dueño): cuando la etiqueta y la cifra no entran una al lado de la otra, primero la cifra entera baja debajo de su etiqueta (decisión 1 del humano en GH-879). Si aun así no entra en una línea, puede pasar a una segunda línea, pero solo cortando en un " · " y nunca dentro de una cantidad como "1,5 kg". Nada se corta con puntos suspensivos, nada se achica y nada se desplaza de costado a 320 px ni a 246 px (texto al 130 %). En la computadora, la celda sigue la misma regla dentro de la tabla, que ya se desplaza de costado.
- **Lo que queda afuera**: Home Today, que no muestra cantidad regalada; la cantidad regalada de las tarjetas de Product de Analysis, que es de un solo Product; Sold; las marcas "and N g without cost"; y las cifras de Margin. Todo eso lo resuelven partes posteriores de GH-390.
- **e2e**: las afirmaciones que esperaban "0 g" en estas cifras se migran en la misma tarea, y ningún elemento se vuelve a poner, visible u oculto, para satisfacerlas (D-69509906).
- **Huecos conocidos que el PR lista**: `quantity_sold` (Panel Week y Month, filas y cabecera de Analysis), la cifra única `quantity` de Analysis y toda suma de cantidades que cruce Products en `app/stock` (`stock_figures.py`, `draw_rows.py`) y en `app/search`. Todos quedan para partes posteriores de GH-390, igual que `WithdrawalOut.total_quantity` y `total_quantity`.
- **Ante el dueño**: el PR adjunta la Design capture de Home Week y Month y de Analysis, en el teléfono y en la computadora, con un Business de varias Units y con uno sin Gifts.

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
| `cost_per_gram` | `EntryOut` | La parte de GH-390 que toma la redacción de precio y costo por Unit |
| Sufijo "/g" del precio unitario mayorista del Sale bill | `web/src/sales/saleBill.ts`, grupo `saleBill` | La parte que posee los precios por Unit |

`variety_id` y todo campo de producto en el contrato quedan para la parte Product rename on the wire (ADR-0061).

## Fuera de esta parte

Todo esto queda para otras partes:

- **Unit**: elegir una Unit por una ruta y bloquearla.
- **Mostrar la Unit en pantallas de stock y resultados**:
  - las de stock, en #1378, #1376 y #1377;
  - la cantidad vendida (Sold) de Home Week y Month y de Analysis, el "and N g without cost" del Profit, la cantidad regalada de las tarjetas de Product de Analysis y las cifras de Margin, en una parte posterior de GH-390 (la cantidad regalada que cruza Products ya se muestra por Unit desde la parte 6);
  - la Unit en el Panel, fuera de `quantity_gifted_by_unit`, y en New sale.
- **La Unit de una Sale line en pantalla**: el detalle, las tarjetas de Sales y el Sale bill, en #1394, #1391 y #1395.
- **`total_quantity` del detalle de la Sale**: lo retira #1394.
- **Los textos de rechazo por Unit**: ya existen en el front, pero todavía no se muestran en ninguna pantalla. La parte que los conecte decide si reemplazan a la clave neutra planificada. La línea de varias Units ya se muestra en Home y Analysis desde la parte 6.
- **Catalog**: cambios en el Catalog.
- **Centésimos**: guardar las cantidades en centésimos (ADR-0056).
- **Valor que no es un número**: la respuesta de la API a una cantidad que no es un número.
- **Stock withdrawals**: el chequeo, el rechazo y su texto (#1340).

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
- Respuestas distintas de las de antes para Products en `gram`: 0, salvo los campos `unit` y `total_by_unit` agregados a las lecturas de stock y el reemplazo de `quantity_gifted` por `quantity_gifted_by_unit` en el Panel y en Analysis.
- Respuestas de las lecturas de Sales distintas de las de antes para Products en `gram`, salvo los campos nuevos (`unit` en cada Sale line y `total_quantity_by_unit` en el detalle): 0.
- Rutas o schemas fuera de los tests que dejan fijar `unit`: 0.
- Lecturas de Sales que devuelven Sale lines (detalle y lista) cuyas líneas no llevan `unit`: 0 (TestClient, con líneas en `gram`, `kilogram` y `unit`, y una de un Archived product).
- Lecturas de Sales cuyas líneas del `bill` no llevan `unit`: 0 (TestClient). Superficies de pantalla que muestran la Unit de una Sale line: 0 hasta #1394, #1395 y #1391, que definen sus propias métricas.
- Ítems de `total_quantity_by_unit` que suman cantidades de Units distintas: 0 (una Sale con tres Units da tres ítems).
- **Unit en el contrato de stock (parte 9)**: respuestas de entradas (alta, lectura, edición), movimientos de un Product, `GET /stock`, retiros (lectura, alta, edición) y umbral sin la `unit` de su Product, para un Product en `gram`, otro en `kilogram` y otro en `unit`: 0 (TestClient, `tests/stock/test_stock_units_api.py`).
- **Nunca se suman Units en `total_by_unit`**: ítems que mezclan Units distintas: 0; orden distinto del enum: 0; un Archived product cuenta en su propia Unit.
- **Una Unit nunca se supone**: ids sin Unit en el catálogo que `require_units` no rechaza con `UnitMissing`: 0 (test unitario).
- Pantallas, claves de copy o localizadores de e2e cambiados por la parte 9: 0.
- **Línea de varias Units (continuación de #1337)**, medida con vitest:
  - casos en que `formatQuantityByUnit` no coincide con lo esperado: 0. Los casos son 1,5 kg y 3 u, que da "1,5 kg · 3 u" (también con un cero agregado); la lista invertida, que da "3 u · 1,5 kg"; -0,5 kg y 3 u, que da "-0,5 kg · 3 u"; y una lista vacía o solo de ceros, que da "";
  - cifras escritas fuera de `formatQuantity`: 0;
  - entradas juntadas o reordenadas: 0.
- **Textos de rechazo por Unit**, medidos con vitest:
  - templates de rechazo fuera de `copy/units.ts`: 0;
  - Units cuyo rechazo no coincide con su texto según sus decimales: 0. Con 0 decimales: "take whole numbers only.". Con 2: "allow up to 2 decimals.". Con 1: "allow up to 1 decimal.". El texto lleva mayúscula inicial.
- **Chequeo cruzado de las listas de Units**:
  - claves de Unit que están en una o dos de las tres listas (Fixed set, enum del OpenAPI versionado, `copy/units.ts`) sin que el test falle: 0;
  - fallas que no nombran la clave y la lista: 0;
  - Units incompletas (nombre, plural, abreviatura o palabras de los templates) que el test no detecta: 0.
- Pantallas cambiadas por la continuación de #1337: 0.
- **Cantidad regalada por Unit (parte 6)**:
  - ítems de `quantity_gifted_by_unit` que mezclan Units distintas, que traen una Unit en cero o que salen en otro orden que el del enum: 0 (tests del dominio de resultados);
  - con un Business mixto (Gifts en `kilogram` y en `unit` en la misma semana): respuestas del Panel (Week y Month) y de `/analysis` (filas de semana y de mes y cabecera del mes) con menos o más de dos ítems: 0 (TestClient);
  - campos `quantity_gifted` que quedan en `periods.week` y `periods.month` del Panel o en las filas y la cabecera de `/analysis`: 0; filas por Product de Analysis que lo pierden: 0;
  - diferencias entre `quantity_gifted_by_unit` de Home Week o Month y la fila de esa semana o ese mes, o la cabecera de ese mes, en Analysis: 0;
  - Products con Gifts cuya Unit falta y que el puerto no rechaza (o que se leen como `gram`): 0 (test unitario); lecturas de Unit por pedido de `/panel` y `/analysis`: 1, sin crecer con la historia;
  - textos de Home Week y Month y de Analysis distintos de lo esperado: 0 (Testing Library). Los casos son "1,5 kg · 3 u" para un Business mixto, "3,5 g" para uno en `gram` y "0" para un período sin Gifts;
  - cifras regaladas que se cortan dentro de una cantidad, que se recortan o que hacen desplazar la pantalla de costado a 320 px y 246 px: 0;
  - entrada de `formatQuantityByUnit` que queda en `front-exclude.json`: 0;
  - expectativas e2e en gramos que quedan en rojo: 0; elementos vueltos a poner para un localizador: 0.
- Gate (pytest, vitest, e2e), test_naming y el test de la migración con los valores del comparador M3: pasan.
- Cambios visibles para el vendedor fuera de la cantidad regalada de Home Week y Month y de Analysis (texto de pantalla, catálogo, cifras): 0. Las métricas de pantalla de la Unit en stock las miden #1378, #1376 y #1377. Son los criterios 1 a 4 del PRD de la parte 9:
  - cantidades de un Product en `kilogram` o `unit` que muestran "g" o "grams": 0;
  - un Business en `gram` ve todo igual que hoy;
  - textos de cantidad armados fuera de `formatQuantity`: 0;
  - `inputMode` fuera de `inputModeFor(unit)`: 0.
