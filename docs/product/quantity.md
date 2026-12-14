## Jobs

- Cuando construyo o cambio stock, ventas o resultados para un negocio que quizás no venda por gramo, quiero que la API, el front, los fakes de fetch, los e2e y la importación de la planilla hablen de cantidad, así puedo sumar unidades y totales por unidad sin traducir gramos a cantidad en ningún lado y sin cambiar un solo valor. (GH-318, parte 4; sirve a "Assume nothing", criterio 4 del BRIEF.)
- Cuando vendo algo que no se mide por gramo (por pieza, por litro, por metro), quiero que cada Product lleve su propia Unit, así registro ventas, stock y precios en esa Unit y nunca veo gramos que no corresponden a mi negocio. (GH-390; la parte 1 es la base: le da una Unit a cada Product y no cambia nada de lo que el vendedor hace o ve.)
- Cuando la app chequea una cantidad que mandó un vendedor (en una Price entry, una Stock entry o una Sale line), quiero que una cantidad con decimales de más se rechace con un solo código que no nombre gramos, y que todo chequeo de Unit se haga en un solo lugar, así las partes posteriores de Units pueden chequear los decimales de cada Unit sin fijar gramos en el código. El vendedor ve exactamente lo mismo que hoy. (GH-390, continuación de #1336; sirve a "Assume nothing".)
- Cuando registro una Sale line, una Stock entry (de cualquier origen, Opening stock incluido y un Adjustment de cualquier signo) o un Low-stock threshold para un Product, quiero que la app rechace una cantidad con más decimales de los que admite la Unit de ese Product, así mi Stock, mis Lots y mis totales nunca guardan una cantidad que no puedo entregar ni contar. (GH-390, parte 4; sirve a "Assume nothing": la regla sigue la Unit de cada Product.)
- Cuando saco stock de un Product sin venderlo, bajo cualquiera de mis Withdrawal reasons, quiero que la cantidad se chequee contra cómo se mide ese Product, así registro exactamente lo que salió y nunca me frena ni me deja pasar una regla pensada para otro tipo de Product. (GH-390, parte 5, #1340; cierra el último flujo que chequeaba una cantidad como si fueran gramos. Sirve a "Assume nothing".)
- Cuando reviso lo que tengo de un Product (en Products, en su página, en sus Stock entries, en un Stock withdrawal, en su Low-stock threshold o en la línea de Stock bajo de Home), quiero que cada cantidad muestre la Unit en que se mide ese Product, así la leo bien a la primera y nunca confundo una Unit con otra. A un Business que vende por kilo, por litro o por pieza nunca se le muestran gramos. (GH-390, parte 9 y sus continuaciones #1378, #1376 y #1377; sirve a "Assume nothing" aplicado a leer el Stock. Es de solo lectura: muestra la Unit que el Product ya tiene. La parte 9 entrega solo el contrato: cada respuesta de stock lleva la Unit; las pantallas llegan con #1378, #1376 y #1377.)
- Cuando abro Products y un Product se agotó, quiero que la línea de agotado corresponda a cómo mido ese Product, así confío en lo que leo sobre lo que me queda, y nunca veo "grams" en algo que vendo por unidad, por kilo o por litro. (GH-1378 parte 2; sirve a "Assume nothing", criterio 4: la línea de agotado que solo habla de gramos es un hallazgo. Es base para #1377 y para elegir la Unit: hoy todo Product está en `gram` y nadie ve una diferencia. La línea vive solo en la lista de Products: la página de un Product, también la de un Archived product, conserva su bloque de estado de tres filas sin línea de agotado (decisión de diseño 1 del humano: A). Home sigue con la redacción de gramos hasta #1377. La cifra que va delante de la línea en la fila la pasa a la Unit del Product la parte 3 de GH-1378.) Criterios de éxito propios:
  1. Todo Product en `gram` se lee como hoy ("No grams", "No grams since dd/mm") en Products y en Home, la página de un Product se ve como hoy, y las cifras no cambian.
  2. Un Product en cualquier otra Unit se lee "Out" o "Out since dd/mm" en la lista de Products, sin ninguna palabra de otra Unit en la línea de agotado. La página de un Product no muestra línea de agotado.
  3. Una sola regla agrupa los miles en todas las Units, y ninguna cifra ilegible de la API llega a una pantalla.
- Cuando reviso lo que me queda de un Product, o miro lo que entró y salió de él, quiero que cada cantidad esté escrita en la Unit de ese Product ("1,25 kg", "5 u"), así leo mi stock tal como lo cuento, sin hacer cuentas de cabeza y sin confundir un conteo de unidades con gramos. (GH-1378 parte 3; sirve al trabajo de stock del BRIEF y a "Assume nothing". Abarca la lista de Products, en la vista Stock del celular y en la computadora; la sección de stock de la página de un Product, con sus filas de Stock entries y de retiros; el bloque de estado de la página de un Product, activo o archivado; y See all y All entries. Hoy, sin esta parte, el vendedor lee todo en gramos y deduce la medida real del nombre del Product o de memoria.) Criterios de éxito propios:
  1. En esas pantallas, un Product en `kilogram` y uno en `unit` muestran su propia abreviatura en cada cifra de stock y nunca "g", el Stock negativo y en cero incluidos. La abreviatura sola alcanza para leer la cifra.
  2. Un Product en `gram` no muestra ninguna diferencia visible en texto ni cifras ("No grams", "No grams since dd/mm", el signo de un Stock negativo y el signo menos de los retiros incluidos); el único cambio es que el espacio entre la cifra y "g" pasa a ser no separable, lo que no se ve.
  3. Una cantidad ilegible que manda el servidor hace fallar toda la lectura y muestra el estado de error genérico en cada una de esas pantallas: nunca una cifra a medias, una fila omitida ni un gramo supuesto.
- Cuando miro una Sale ya registrada (en su detalle, en su tarjeta de la lista de Sales o en el Sale bill que le comparto al Customer), quiero que cada cantidad de línea lleve la Unit de su Product, escrita igual en todas partes ("1,25 kg", "2 L", "3 u"), así ni yo ni mi Customer tenemos que adivinar qué se entregó. (GH-390, la parte 10 entrega solo el backend: la API lleva la Unit de cada línea. Desde #1395 el texto del Sale bill la escribe; el detalle llega con #1394 y la tarjeta de la lista de Sales con #1391. La cuenta del Customer no muestra líneas ni cantidades, así que no entra.)
- Cuando recorro mi lista de Sales o abro la cuenta de un Customer en el teléfono, quiero que la cantidad de cada línea se lea en la Unit de su Product (1,25 kg, 3 u, 500 ml), así veo qué se vendió sin abrir la Sale ni suponer gramos. (#1391, continuación de la parte 10 de GH-390; sirve a "Assume nothing". La sirve la tarjeta de la lista de Sales; la cuenta del Customer no muestra cantidades, así que en ella no cambia nada.) Criterios de éxito propios:
  1. En un Business con un Product que no se vende por gramo, toda cantidad de línea que muestra una tarjeta de Sales o una fila de la cuenta del Customer lleva la abreviatura de su Unit; ninguna línea muestra un número suelto ni una "g" supuesta.
  2. En una fila angosta del teléfono, cuando el nombre del Product y la cantidad con su Unit no entran juntos, el nombre pasa completo a una segunda línea y nunca se corta; la cantidad y su Unit quedan juntas en una sola pieza, y la fila crece solo cuando hace falta (decisión del dueño en #1345, Design 1: A). El caso de referencia es un nombre de 60 caracteres con una línea en kilogramos.
  3. Un Business en `gram` lee lo mismo que hoy, salvo que cada cantidad de línea suma su abreviatura: "× 5" pasa a "× 5 g", en el texto visible y en el nombre accesible. Nada más de la tarjeta cambia. (Respuesta del PM al Tech Lead en #1391: el criterio original, "exactamente como hoy", suponía que la tarjeta ya escribía "g"; no la escribía, y una excepción solo para `gram` fijaría una Unit en el código y armaría la cadena fuera de `formatQuantity`.)
  4. Todo localizador de e2e afectado se migra en la misma tarea, sin volver a poner ningún elemento (D-69509906).
- Cuando miro un total de lo que tengo o de lo que vendí y mis Products se miden en Units distintas, quiero ver la cantidad de cada Unit por separado en una línea corta, sin las Units que están en cero, así leo cantidades reales y nunca un número que suma kilogramos con unidades. Y cuando tipeo una cantidad que mi Unit no admite, quiero que me digan claramente qué admite. (GH-390, continuación de #1337; esta parte construye la línea y los textos de rechazo y no los muestra en ninguna pantalla; los conectan partes posteriores de GH-390. Sirve a "Assume nothing".)
- Cuando miro una semana o un mes en Home, o un mes en Analysis, quiero ver cuánto producto regalé como Gifts, en cada Unit en que vendo, así sé cuánto estoy regalando sin una cifra que sume kilos con unidades. (GH-390, parte 6, acotada por la decisión 2 del humano: entrega solo el cálculo en el backend; la API y las pantallas no cambian y llegan con #1438. Sirve a "Assume nothing": no supone gramos ni ninguna Unit sola. La cifra dice cuánto producto se regaló, no cuánto costó: el costo de los Gifts ya está en el Cost of goods sold y en el Margin.) Criterios de éxito propios, que se cumplen del todo cuando sale #1438:
  1. Un Business con Products en más de una Unit lee una cifra por Unit, por ejemplo "1,5 kg · 3 u". Ninguna cifra en pantalla ni en la API suma cantidades de Units distintas.
  2. Un Business que vende solo por gramo lee lo mismo que hoy, por ejemplo "3,5 g". La única excepción es un período sin Gifts, que muestra "0" (decisión 1 del dueño).
  3. Home Week y la fila de esa semana en Analysis dan las mismas cifras. Lo mismo pasa con Home Month, la fila de ese mes y la cabecera de ese mes en Analysis.
  4. Una Unit sin nada regalado en el período no aparece, y nunca se muestra "0 kg".

# Cantidad

## Qué es hoy

En el contrato JSON de stock, ventas y resultados, la cantidad de un producto se llama `quantity`, igual que en el código detrás. El valor sigue siendo el de siempre: Decimal con hasta dos decimales. El paso a centésimos de una unidad (ADR-0056) todavía no está hecho.

Desde la parte 1 de GH-390 cada Product tiene una Unit, y todo Product que nace por la app queda en `gram`: ninguna ruta deja fijar otra Unit todavía. Desde la continuación de #1336 existe el rechazo único por decimales de más y el chequeo de una cantidad contra una Unit (`admits` / `check`). Desde la parte 4 de GH-390 las Sale lines, las Stock entries y el Low-stock threshold se chequean contra la Unit de su Product; y desde la parte 5 (#1340) también las líneas de los Stock withdrawals: en el servidor ya no queda ningún flujo que chequee una cantidad como si fueran gramos, y el único rechazo por decimales de cantidad que se lanza es `quantity.too_many_decimals` (el código viejo de los retiros, `stock.withdrawal_grams_too_precise`, está retirado desde #1451). Desde la parte 9 de GH-390 cada respuesta de stock lleva la Unit de su Product y `GET /stock` responde su total por Unit (ver "La Unit en el contrato de stock"). Desde la parte 10 de GH-390 las lecturas de Sales llevan la Unit de cada Sale line, y el detalle además `total_quantity_by_unit`; desde #1395 el texto del Sale bill escribe cada cantidad de línea y el sufijo de su precio mayorista en la Unit de la línea (`sale-bill.md`); el detalle la escribe en #1394 y, desde #1391, la tarjeta de la lista de Sales escribe la cantidad de su primera línea con su Unit (ver "La Unit en la tarjeta de Sales y en la cuenta del Customer"). Desde la continuación de #1337 el front tiene la línea de varias Units (`formatQuantityByUnit`), los textos de rechazo por Unit y el chequeo cruzado de las listas de Units, sin conectar a ninguna pantalla. Desde la parte 6 de GH-390 resultados calcula por dentro la cantidad regalada que cruza Products agrupada por Unit (ver "La cantidad regalada por Unit en resultados"), sin mandarla todavía por la API. Desde la parte 2 de GH-1378 la lista de Products elige la línea de agotado por la Unit del Product, y los miles de una cantidad se agrupan con una sola regla para toda Unit (ver "La línea de agotado y los miles por Unit"). Desde la parte 3 de GH-1378 la lista de Products, la sección de stock y el bloque de estado de la página de un Product (también la de un Archived product), See all y All entries escriben cada cifra de stock en la Unit de su Product (ver "Las cifras de stock en la Unit del Product"). Fuera de esas pantallas, del texto del Sale bill y de la tarjeta de la lista de Sales, ninguna cantidad se muestra todavía con su Unit, y un Business en `gram` ve lo mismo que antes (salvo el espacio no separable entre la cifra y "g", que no se ve; en la tarjeta de Sales, salvo que la cantidad suma " g").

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
- Desde #1340 los Stock withdrawals también responden `quantity.too_many_decimals`: `WithdrawalLine.of` arma la cantidad con `Quantity.of` (más de dos decimales lanza `QuantityTooManyDecimals` y nunca se trunca; un valor que no es un número o no es finito sigue respondiendo `WithdrawalQuantityNotPositive`) y la Unit del Product la juzga después, en el caso de uso. `WithdrawalQuantityTooPrecise` y `stock.withdrawal_grams_too_precise` están retiradas desde #1451: se borraron de `app/stock/domain/errors.py`, de la tupla de 422 del router, del contrato y del front, junto con el texto "Grams allow up to two decimals". El código propio de `sales/domain/pricing.py` no cambia.
- Desde #1451 hay un test de arquitectura (`tests/architecture/test_quantity_code_owner.py`) que falla si alguna clase bajo `app/`, salvo `QuantityTooManyDecimals` en `app/shared/quantity.py`, declara un código que empieza con `quantity.` o que contiene `too_precise`. `money.too_many_decimals` es la regla del Money format y sigue. El test fija el espacio de nombres `quantity.` y la grafía retirada `too_precise`, no todo rechazo por decimales: un código importado de otro módulo, `self.code`, un código armado en runtime o un rechazo por decimales con otro nombre (`stock.too_many_decimals`) quedan para la revisión.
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
- `QuantityByUnit` agrupa cantidades por Unit: los ítems salen en el orden del enum, los montos en cero se descartan, dos montos de la misma Unit se suman y los de Units distintas nunca se mezclan. Desde la parte 9 de GH-390 lo usa `GET /stock` para `total_by_unit`; desde la parte 10, el detalle de una Sale para `total_quantity_by_unit` (más abajo); y desde la parte 6, resultados para la cantidad regalada por Unit, que todavía no sale por la API. Ninguna pantalla lo muestra todavía.
- Lo decide un ADR corto: un solo rechazo por decimales, la dirección de los imports y el chequeo de Unit solo con `admits` / `check`. Su línea que dejaba `stock.withdrawal_grams_too_precise` para #1340 se cumplió del todo con #1451, que borró el código.
- En el front, la unidad de stock `STOCK_UNIT` nombra la Unit en que cuenta (`gram`) y su etiqueta es la abreviatura de esa Unit (`UNIT_TEXT[unit].abbr()`), nunca una entrada del grupo `saleBill`; así la lee `QuantityStepper` desde #1395, y para `gram` se sigue leyendo "g".

## Línea de varias Units y textos de rechazo por Unit (front)

Desde la continuación de #1337 (parte 2 de GH-390). Es solo front y no está conectado a ninguna pantalla: los módulos nuevos están en `web/scripts/docs/front-exclude.json` hasta que la parte que los conecte saque sus entradas (D-62e6dc23). Los invariantes de #1337 siguen igual.

### `formatQuantityByUnit`

- Vive en `web/src/format/`. Recibe una lista de `{unit, quantity}`, la misma forma que `total_by_unit` y `total_quantity_by_unit`, y devuelve una línea de texto unida con " · " ("1,5 kg · 3 u").
- Cada entrada se escribe solo con `formatQuantity`, con la misma conversión que usa para las cantidades de la API. Así cada cantidad se ve exactamente igual que una cantidad suelta. No hay otra conversión ni otro formato de número.
- Conserva el orden en que llega la lista y no ordena las Units. El orden lo fija la fuente (hoy `QuantityByUnit`, en el orden del enum), así que todas las pantallas lo muestran igual.
- Nunca junta dos entradas, ni de la misma Unit ni de Units distintas: agrupar es trabajo de `QuantityByUnit`.
- Solo descarta los ceros exactos. Una cantidad negativa se muestra con su signo menos ("-0,5 kg · 3 u"), porque el Stock bajo cero se muestra y nunca se oculta.
- Una lista vacía, o una en la que todas las entradas son cero, da un string vacío y nunca "0". Qué muestra una pantalla en ese caso lo decide la parte de esa pantalla; para la cantidad regalada de Home y Analysis ya lo decidió el dueño (ver "Planificado: la cantidad regalada por Unit en la API y en pantalla").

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

## La línea de agotado y los miles por Unit (front)

Desde la parte 2 de GH-1378. Es base para #1377 y para elegir la Unit: como todo Product está en `gram`, ningún vendedor ve una diferencia hoy.

### Miles con una sola regla

- La agrupación de miles de una cantidad se decide solo en `withThousands` (`web/src/format/quantity.ts`), que escribe la parte entera con un único `Intl.NumberFormat('es-AR', {maximumFractionDigits: 0})` del módulo. Vale igual para toda Unit.
- Para `gram`, `formatQuantity(hundredthsOfWire(x)!, 'gram')` da exactamente lo mismo que `formatGrams(x)` (con el espacio duro normalizado a espacio). Lo prueba `web/src/format/quantity.parity.test.ts` para 0, 0.5, 2.5, 3.5, 12, 999, 1000, 1200, 1250, 9999, 10000, 12000, 1234567, -0.5 y -1200.
- Ningún test ni pantalla escribe a mano una cifra con punto de miles para coincidir con `withThousands`: `format/quantity.test.ts` toma lo esperado de la misma regla.
- `checkedQuantityText(quantity, unit)` (en `format/quantity.ts`; el gemelo que devuelve `null` en vez de lanzar es `quantityText` de `stock/quantityText.ts`) aplica `hundredthsOfWire` y después `formatQuantity`. Si la conversión da null lanza `Error('quantity.unchecked')`; desde una respuesta de la API es inalcanzable, porque una cantidad ilegible se rechaza al llegar, en `web/src/api/stock.ts`, como una llamada rechazada (`UnreadableAnswer`), y la pantalla muestra su aviso de falla de siempre (ErrorGenerico, o SinConexion ante una falla de red). Ningún camino de render bajo `web/src/screens` lanza por una cifra de la API, y ninguna pantalla inventa una cantidad ni la lee como gramos. Desde la parte 3 de GH-1378 las pantallas de stock de esa parte escriben sus cifras con `checkedQuantityText` (ver "Las cifras de stock en la Unit del Product").
- Un archivo de `QUANTITY_FILES` (`web/src/architecture/quantityImports.test.ts`) no importa ni `formatGrams` ni `formatQuantity` de `format/money.ts`.

### La línea de agotado según la Unit

- `web/src/stock/detail.ts` define `SoldOutWording` (`none` y `since(date)`) y `soldOutWordingFor(unit)`: para `gram` da el par de siempre, "No grams" / "No grams since dd/mm" (`STOCK_TEXT.noGrams` / `noGramsSince`); para cualquier otra Unit da "Out" / "Out since dd/mm" (`STOCK_TEXT.out` / `outSince`). La redacción es la decisión B del humano. `soldOutWordingFor` recibe `Unit`, nunca `Unit | undefined`.
- La línea de agotado la elige solo `soldOutWordingFor(unit)`, nunca un texto de la API. `detailFor(variety, today, soldOut)` la recibe como tercer parámetro obligatorio, sin valor por defecto. La rama de Stock bajo, `sideNoteFor` y `warningFor` no cambian.
- **Dónde**: solo la lista de Products (`VarietyRows`, vistas Catalog y Stock), cuyo tipo de fila `VarietyFigures` lleva `unit: Unit` obligatoria y que pasa `soldOutWordingFor(row.unit)`. La fila se lee `{cantidad} · {línea de agotado}`, en el mismo lugar y estilo de siempre.
- **Hueco que cerró la parte 3 de GH-1378**: hasta esa parte la cifra delante de la línea se escribía con `formatGrams(row.quantity)` para toda Unit, así que un Product agotado en otra Unit se habría leído "0 g · Out". Desde la parte 3 se escribe en la Unit de la fila ("0 kg · Out", "0 u · Out").
- **La página de un Product**, también la página de solo lectura de un Archived product, no muestra ninguna línea de agotado, en ninguna Unit: su bloque de estado conserva sus tres filas y un Product agotado muestra solo su palabra de estado junto a la cantidad, como hoy (decisión de diseño 1 del humano: A).
- **Home**: hasta #1377 lee la línea de agotado con `HOME_SOLD_OUT_WORDING`, el par de gramos fijo, porque su línea de stock todavía no lleva la Unit de cada fila. Es un límite conocido y aceptado, no la lectura de una Unit faltante como gramos: ningún código hace `?? 'gram'`.
- **Textos**: "Out" y "Out since {date}" viven en `web/src/copy/stock.ts`, con sus entradas en SAMPLES y sus líneas en `en.baseline.json`. No nombran ninguna Unit con palabras. `noGrams` y `noGramsSince` siguen.
- **Un Business en `gram`** lee exactamente el mismo texto y las mismas cifras que antes en Products, en la página de un Product y en Home. Ningún localizador de e2e se satisface volviendo a poner un texto viejo (D-69509906).

## Las cifras de stock en la Unit del Product (GH-1378 parte 3)

Es de solo lectura: escribe la Unit que cada Product ya trae en las respuestas de Stock; nadie la elige ni la cambia acá. Como todo Product está en `gram` y ninguna pantalla deja elegir una Unit, ningún vendedor ve hoy una diferencia visible.

- **Pantallas**:
  - la lista de Products (`VarietyRows`, `figuresOf`), en la vista Stock del celular y en la computadora, la cifra delante de la línea de agotado incluida;
  - la sección de stock de la página de un Product (`VarietyStockSection`), con sus filas de Stock entries y de retiros;
  - el bloque de estado de la página de un Product (`ProductStateBlock`), para un Product activo y para un Archived product;
  - See all y All entries (`EntriesList`, `EntryRows`).
- **Cómo se escribe una cifra**: solo con `checkedQuantityText(quantity, unit)` (`format/quantity.ts`), que aplica `hundredthsOfWire` y después `formatQuantity` y no tiene rama `null`, porque `api/stock.ts` ya rechazó toda cantidad que no se puede leer; la Unit se lee de la fila de la respuesta de Stock, nunca de otra respuesta ni de un valor por defecto. La abreviatura sale de la única clave de copy por Unit. Ningún código lee una Unit faltante como `gram`: no hay `?? 'gram'` ni vuelta a `formatGrams` para un Product cuya Unit mandó la API.
- **Lectura**: cada cifra de un Product en `kilogram` o en `unit` lleva su abreviatura ("1,25 kg", "5 u") y nunca "g"; la abreviatura sola alcanza para leerla.
- **Stock negativo y en cero**: siempre se muestran, en el mismo lugar y estilo que cualquier otra cifra, con la abreviatura y con el signo que escribe `formatQuantity`, el mismo para toda Unit (hoy el guion `-`): un Product en `gram` sigue leyendo "-5 g" como hoy y uno en `kilogram` lee "-5 kg". No hay ninguna regla de signo por Unit ni un segundo lugar que decida el signo de una cantidad. El estado de agotado se distingue por su propia palabra y forma, nunca cambiando el estilo de la cifra. (Respuesta del PM al Tech Lead en la parte 3 de GH-1378: pasar todo negativo a U+2212 cambiaría lo que escribe `formatQuantity`, rompería la paridad de gramos y tocaría el Sale bill y la tarjeta de Sales; si alguna vez se quiere unificar el signo en toda la app, es una tarea propia.)
- **Signos**: una fila de retiro muestra su magnitud positiva con un solo U+2212 delante, como hoy; un Adjustment negativo muestra su propio signo, el de `formatQuantity`, una sola vez, con la abreviatura. Ninguno recibe un segundo menos.
- **Cifra entera**: el número y su abreviatura nunca se separan en dos líneas (espacio duro de `formatQuantity`); solo la cifra entera puede pasar a la línea siguiente.
- **Miles**: los decide solo `withThousands`; ninguna pantalla ni test escribe a mano una cifra con punto de miles.
- **Línea de agotado**: la elige solo `soldOutWordingFor(unit)` y aparece solo en la lista de Products; la página de un Product, activo o archivado, conserva su bloque de tres filas sin línea de agotado (decisión de diseño 1 del humano: A).
- **Cantidad ilegible o Unit desconocida**: `refuseUnreadable` en `web/src/api/stock.ts` rechaza toda la llamada (`UnreadableAnswer`) si alguna fila de `GET /stock`, `GET /stock?archived=true` o de los movimientos de un Product tiene una cantidad que `hundredthsOfWire` no lee o una Unit que `isUnit` no reconoce (no es una de las siete), y la pantalla muestra el estado de error genérico: nunca una cifra a medias ni un gramo supuesto. Ningún camino de render bajo `web/src/screens` lanza por una cifra de la API. El rechazo es seguro porque `QuantityOut` es un `Decimal` de dos decimales serializado como `float`: el servidor solo manda centésimos exactos, y un float que se desvía (`0.1 + 0.2`) rompe el contrato. La página de un Product también rechaza entera su lectura de movimientos (cantidad ilegible o Unit desconocida): muestra el estado de error genérico, sin omitir retiros ni escribir una cifra en una Unit supuesta (`VarietyPage`); una falla de red o del servidor en esa lectura sigue cayendo, como antes de esta parte, a las entradas de `GET /stock`. El mismo rechazo alcanza a todo lector de esas respuestas: New sale, ante una Unit desconocida o una cantidad ilegible en `GET /stock`, solo pierde sus textos de stock y la Sale se sigue pudiendo armar y registrar; el formulario de Stock entry muestra su error de lectura de siempre. Las llamadas de un solo registro (`getEntry`, `recordEntry`, `editEntry`, `recordWithdrawal`, `editWithdrawal`, `getWithdrawal`) no se chequean: descartan su resultado o alimentan formularios, y una escritura optimista futura debe pasar por `refuseUnreadable`.
- **Un Business en `gram`**: se lee igual que antes, "No grams", "No grams since dd/mm", el guion de un Stock negativo o de un Adjustment negativo y el U+2212 de los retiros incluidos; el único cambio es que el espacio entre la cifra y "g" pasa a ser no separable, lo que no se ve.
- **Test de arquitectura** (`web/src/architecture/quantityImports.test.ts`): `QUANTITY_FILES` = `VarietyRows`, `VarietyStockSection` y `ProductStateBlock`, y solo puede crecer; el barrido de `screens/varieties/` falla ante cualquier import de `formatGrams` o `formatQuantity` desde `format/money` fuera de `ALLOWED_UNTIL`; `ALLOWED_UNTIL` solo puede achicarse (`VarietyThresholdSection` y `VarietyRemoval` hasta #1377, `PriceRows` hasta GH-390, que la revisión comprueba que sigue abierto); `EntriesList` queda fijado a exactamente un import de `formatGrams`.
- **front-exclude**: `^src/format/quantity\.ts$` y `^src/domain/units\.ts$` salieron de `web/scripts/docs/front-exclude.json`, porque esta parte los conecta (D-62e6dc23).
- **e2e**: los localizadores de `web/e2e/withdrawals.spec.ts` (`:75`, `:85` y `:86`) pasaron de `/−1 g/` y `/−5 g/` a `/−1\sg/` y `/−5\sg/`; los localizadores de texto que ya se normalizan no cambiaron, ningún texto viejo se volvió a poner (D-69509906), y toda la suite pasa.
- **Huecos conocidos, no defectos**: la página de un Product en otra Unit puede mezclar Units hasta que salga cada parte dueña:
  - la confirmación de eliminación de una Stock entry, `EntriesList.tsx:171`, sigue con `formatGrams`: nota para #1376;
  - la línea "Warn below" (`VarietyThresholdSection`) y el texto de eliminación "You'll have 0 g left if…" (`VarietyRemoval`): #1377;
  - el Panel de Home necesita el mismo chequeo de cantidad en `api/panel.ts`: nota para #1377;
  - el Bulk minimum de una fila de precio (`PriceRows`): GH-390.

## Unit de un Product

- Todo Product tiene una Unit obligatoria. En el dominio, `Product.unit` no tiene valor por defecto.
- Se guarda en la columna `variety.unit`. La migración dejó todos los Products existentes, los archivados incluidos, en `gram`, sin perder ni mover ninguna Sale line, Price entry, Stock entry, línea de Stock withdrawal, Customer-type price, Low-stock threshold ni Catalog attribute. Los nombres de las restricciones y de los índices de `variety` no cambiaron.
- Si sacar el valor por defecto de la columna rompía una foreign key, la columna puede conservarlo como último recurso, y el PR lo dice.
- Cada forma en que nace un Product le pasa `gram` de forma explícita: New product, el Onboarding, el Spreadsheet import y las factories de test. Es un paso transitorio que mantiene el comportamiento de hoy, no un valor por defecto permanente: una parte posterior de GH-390 hace que la Unit sea elección del vendedor.
- `GET /api/products` y `GET /api/products/{id}` devuelven `unit`, y OpenAPI lista las siete claves. Desde la parte 9 de GH-390 también la llevan las lecturas de stock (ver "La Unit en el contrato de stock"). Desde la parte 10 de GH-390 también la llevan las Sale lines de las lecturas de Sales (ver "La Unit en las Sale lines leídas"). El Catalog, el Pinned catalog, la lista de Archived, el Panel y Analysis todavía no la llevan.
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
  - En el formulario de retiro ("Take from stock") el rechazo del servidor es un solo mensaje del formulario, sin marcar ninguna línea ni pintar ningún campo, y el formulario queda abierto con todo lo tipeado, igual que en una Sale o una Stock entry. El código viejo `stock.withdrawal_grams_too_precise` y su texto "Grams allow up to two decimals" están retirados desde #1451: el formulario no tiene ninguna rama para ellos.
  - El front todavía frena antes de enviar, con `parseGrams`, una cantidad de más de dos decimales en cualquier línea, sea cual sea la Unit, y muestra su mensaje de cantidad inválida de siempre; así, un retiro de 2,555 de un Product en `gram` nunca llega al servidor desde el formulario, y el rechazo del servidor solo lo ve quien llama a la API sin pasar por él. La parte de GH-390 que muestra la Unit tiene que llevar ese tope a la Unit de cada línea.
  - El campo de cantidad de cada línea de retiro conserva `inputMode="decimal"`, el teclado que ya corresponde a `gram`. Tomar el teclado de la Unit del Product (`inputModeFor(unit)`) llega con la parte de GH-390 que muestra la Unit en pantalla, que crea ese helper, suma `unit` al tipo de Product del front y lo aplica a todos los campos de cantidad a la vez.

## La Unit en el contrato de stock

Desde la parte 9 de GH-390 (decisión 2 del humano: solo el backend y los tipos de la API del front). Es aditivo: agrega campos y no saca ninguno.

- **Qué la lleva**: cada Stock entry (`EntryOut`: alta, lectura y edición de `/api/stock/entries`, y las entradas de `GET /stock`), cada fila de los movimientos de un Product (`GET /api/products/{product_id}/movements`, entradas y retiros, todos en la Unit de ese Product), el stock por Product (`ProductStockOut`, en `GET /stock` y en la respuesta del `PUT` del umbral) y cada línea de un Stock withdrawal (`WithdrawalLineOut`, en `GET`, `POST` y `PUT` de `/api/stock/withdrawals`), cada una con la Unit de su propio Product.
- **Total por Unit**: `GET /stock` agrega `total_by_unit`, una lista de `{unit, quantity}` armada con `QuantityByUnit`: en el orden del enum, sin las Units en cero, los Archived products incluidos, y nunca suma cantidades de Units distintas. `total` sigue presente hasta la parte que muestre `total_by_unit`.
- **Total de un retiro**: `WithdrawalOut.total_quantity` sigue igual hasta #1376, que lo reemplaza por un total por Unit. Hasta entonces es un hueco conocido y acotado frente a "nunca se suman Units".
- **Cómo se lee la Unit**: solo por `require_units(catalog, ids)` en `app/stock/application/variety_use.py`, una sola llamada a `VarietyCatalog.units` por pedido, sobre los Products que ya están en la respuesta, mediante el puerto construido para un solo Business. Si falta la Unit de algún id, lanza `UnitMissing` (`app/stock/application/errors.py`), sin código, que termina en el 500 de siempre: nunca se supone `gram`.
- **Sin cambios**: ninguna ruta, entrada ni alcance nuevos; otro Business sigue respondiendo 404. Para un Product en `gram` la respuesta es la de antes más el campo `unit`.
- **Front**: en `web/src/api/stock.ts`, `StockEntry` y `VarietyStock` ya llevan `unit: Unit` obligatoria, y sus lectores rechazan una cantidad ilegible como `UnreadableAnswer`; `WithdrawalLine.unit` y `StockView.total_by_unit` siguen opcionales solo hasta que #1376 y #1377 los usen en pantalla, y cada una de esas partes saca el `?` de lo que conecta. Ningún código lee una Unit ausente como `gram`. `contract.json`, los fixtures de movimientos y de retiro y el snapshot de OpenAPI siguen al contrato.

## Planificado: la Unit en las pantallas de stock (#1376, #1377; todavía no en el código salvo lo que dicen "La línea de agotado y los miles por Unit" y "Las cifras de stock en la Unit del Product")

Es de solo lectura: muestra la Unit que cada Product ya tiene; nadie la elige ni la cambia acá. Cuando se entregue, donde stock.md dice "gramos" en una de estas pantallas se va a leer "la cantidad en la Unit del Product". Reparto: la lista de Products, la sección de stock y el bloque de estado de la página de un Product, See all y All entries ya están, desde las partes 2 y 3 de GH-1378 (la página de un Product no recibe línea de agotado, por la decisión de diseño 1 del humano: A); la confirmación de eliminación de una Stock entry (`EntriesList.tsx:171`), el detalle de un Stock withdrawal y sus datos, en #1376; el umbral, el texto de eliminación de un Product, la línea resumen de stock, la línea de Stock bajo de Home, la línea de agotado de Home, el chequeo de cantidad de `api/panel.ts` y la `unit` del Panel, en #1377; el Bulk minimum de una fila de precio, en GH-390.

- **Pantallas pendientes**: el detalle de un Stock withdrawal y sus datos, la confirmación de eliminación de una Stock entry, la sección del Low-stock threshold ("Low stock warning"), el texto de eliminación de un Product, la línea resumen de stock y la línea de Stock bajo de Home.
- **Texto de una cantidad**: lo arma solo `formatQuantity(h, unit)` en el front (por `quantityText` o `checkedQuantityText` para una cantidad de la API, y `_quantity` del dominio del Catalog en el backend). La abreviatura de cada Unit sale de una sola clave de copy por Unit, nunca de un literal. Una línea con varias Units la arma solo `formatQuantityByUnit`.
- **Mismo Product, misma Unit**: el Stock, las Stock entries, las líneas de retiro y el umbral de un Product se muestran todos en su Unit.
- **Líneas que cubren varios Products**: con Products de Units distintas, una cifra por Unit, en el orden en que las devuelve el servidor, que es el mismo en cada visita; nunca se suman cantidades de Units distintas. Un Business con una sola Unit ve una sola cifra, como hoy. La línea de Stock bajo de Home nombra cada Product con su propia cantidad en su propia Unit, sin sumar nada. No se crea ninguna línea resumen nueva, y el total de todo el Stock que responde la API sigue sin mostrarse.
- **Retiros**: cada línea muestra su cantidad en la Unit de su Product, y su parte pendiente ("and N … without cost") usa esa misma Unit. No se agrega ningún total nuevo; un total que ya se mostraba (la confirmación de eliminación incluida) pasa a ser una cifra por Unit.
- **Líneas que nombran gramos con palabras** ("You are warned below …", "It has … today", las confirmaciones de eliminación de una Stock entry y de un retiro, y el texto del rechazo `quantity.too_many_decimals` bajo el campo de cantidad de la Stock entry y del Low-stock threshold, hoy "Check the grams entered"): toda cifra va por `formatQuantity`; para un Product en `gram` el texto queda exactamente como hoy, y para cualquier otra Unit se usa una sola clave de copy neutra que no nombra ninguna Unit con palabras y nunca repite lo tipeado. El front elige la clave por la Unit del Product del campo (en una edición, el Product en el que quedaría la entrada), nunca por el `detail` de la API. En el Bulk minimum de la Price entry el texto queda como hoy; en el retiro el rechazo ya es el compartido `quantity.too_many_decimals` desde #1340 (ver "Chequeo contra la Unit del Product"), y la redacción que nombra el límite de la Unit llega con esta misma parte. La línea de agotado ("No grams since dd/mm") ya sigue esta regla en la lista de Products, con "Out" / "Out since dd/mm" para cualquier otra Unit (decisión B del humano); en Home la toma #1377, y la página de un Product no la muestra.
- **Campos de cantidad**: el teclado sale de `inputModeFor(unit)`, también en las líneas del retiro. Un campo que ya nombraba una unidad (un sufijo o una etiqueta "g") nombra la Unit del Product; uno que no nombraba ninguna no recibe una etiqueta nueva.
- **Archived products**: su página de solo lectura ya muestra la Unit desde la parte 3 de GH-1378; sus líneas de retiro pasadas en el detalle de un retiro la muestran con #1376. Su página no muestra línea de agotado.
- **Days left**: cuenta días, no cantidad, así que no cambia.
- **Un Business en `gram`** (todos los que existen hoy) lee exactamente el mismo texto que antes, salvo el espacio no separable entre la cifra y "g", que no se ve. Los localizadores de e2e que dependían de un texto de cantidad cambiado se migran en la misma tarea y ningún elemento se vuelve a poner, visible u oculto, para satisfacerlos (D-69509906).
- **Antes de construir**: el detalle de un retiro con líneas de dos Units, las dos confirmaciones de eliminación y el texto neutro de las demás líneas no tienen dibujo aprobado; cada uno pasa por el dueño antes de construirse (regla de dirección de diseño del 2026-12-03). La redacción de precio y costo por gramo ("x g") es de precios y la toma otra parte de GH-390.

## La Unit en las Sale lines leídas

Desde la parte 10 de GH-390, las lecturas de Sales llevan la Unit de cada Sale line. Esa parte fue solo backend. Desde #1395 el texto del Sale bill escribe cada línea en su Unit (`sale-bill.md`); el detalle sigue escribiendo la cantidad de una línea como gramos hasta #1394, y desde #1391 la tarjeta de la lista de Sales la escribe en su Unit (más abajo), lo que es correcto mientras ningún Product pueda tener otra Unit.

- **Backend**: las lecturas de Sales que devuelven Sale lines (la lista, el detalle y el `bill` del detalle) llevan el `unit` de cada línea, que es la Unit actual de su Product, leída del mismo join con el Product que ya trae su nombre, filtrado por Business y sin consulta nueva. El campo de la API dice `unit`; las columnas siguen siendo `variety_id`. La Unit no se guarda en la Sale line y es obligatoria, sin valor por defecto, en todo schema de Sale line; la lista y el detalle comparten el mismo fragmento de línea (`SaleLineDetailOut` es `SaleLineOut` más `cost`). El `unit_price` de una línea mayorista ya es el precio por una unidad de su Unit, así que ninguna pantalla lo convierte.
- **Total por Unit**: el detalle agrega `total_quantity_by_unit`, una lista `[{unit, quantity}]` armada con `QuantityByUnit` en el caso de uso (ítems en el orden del enum, totales en cero descartados); nunca se suman Units distintas. `total_quantity` no se toca: lo lee la confirmación de borrado hasta que #1394 lo retire. Hasta entonces la API conserva ese campo, que suma cantidades de Products distintos.
- **Archived products**: sus líneas llevan su Unit como cualquier otra.
- **La cuenta del Customer no cambia**: no devuelve líneas ni cantidades.
- **Front**: los tipos de la API (`web/src/api/sales.ts`) y las fixtures tipadas llevan los campos nuevos. No hay un helper `formatApiQuantity`: el Sale bill (#1395) lee la cantidad de la API como centésimos enteros con `hundredthsOfWire` (`web/src/domain/stockUnit.ts`), sin pasar por un float, y la escribe con `formatQuantity(h, unit)` de `web/src/format/quantity.ts`; una cantidad ilegible lanza un error y nunca se escribe una cifra de reemplazo. #1394 y #1391 siguen ese mismo camino sin escribir su propia conversión (#1391 ya lo hace en `SaleCard`).
- **Para las partes de pantalla**: la cantidad y su Unit se escriben solo con `formatQuantity` (espacio duro entre cifra y abreviatura, abreviatura de la única clave de copy por Unit), una sola pieza que nunca se parte en el teléfono; cuando no entra junto al nombre del Product, el nombre pasa completo a una segunda línea y nunca se corta (decisión del dueño, Design 1: A). Desde #1395 el sufijo del precio mayorista del Sale bill es la abreviatura de la Unit de la línea, de esa misma clave por Unit, y el grupo `saleBill` del Copy module ya no tiene una entrada de unidad.
- **Sin excepción para `gram`**: una cantidad de línea en `gram` también lleva su abreviatura ("5 g"). Donde una pantalla de Sales escribía hasta ahora el número suelto, como la tarjeta de la lista ("× 5"), pasa a escribirlo con " g": dejar a `gram` sin abreviatura fijaría una Unit en el código (Assume nothing) y armaría la cadena fuera de `formatQuantity`. Es la respuesta del PM al Tech Lead en #1391, y vale igual para #1394 y #1395.

## La Unit en la tarjeta de Sales y en la cuenta del Customer (#1391)

Continuación de la parte 10 de GH-390. Es de solo lectura: escribe la Unit que cada línea ya trae de la API; nadie la elige ni la cambia acá.

- **Tarjeta de la lista de Sales** (`SaleCard`): conserva su forma, la primera línea y después "+N more". Solo la cantidad de la primera línea cambia: se escribe con `formatQuantity(hundredthsOfWire(quantity), unit)` a partir del `unit` de la línea, por ejemplo "Product × 1,25 kg" o "× 3 u". "+N more" sigue siendo un conteo simple de las demás líneas, sin resumir sus cantidades ni sus Units, porque nunca se suman cantidades de Units distintas y el detalle ya lista cada línea. La tarjeta no muestra más líneas que antes, y no dibuja la cifra sumada entre Products que muestra el dibujo de `Ventas.dc.html` ("24K Gold, Golden Cookies · 12 g").
- **Texto visible**: tres piezas dentro de `.sale-card__items`: el nombre del Product (`.sale-card__item-name`); el separador "×" (clave `sales:card.times`) con la cantidad y su Unit, en una sola pieza que no se parte (`.sale-card__item-quantity`); y "+N more" (`.sale-card__more`), también entero.
- **Cantidad que no se puede leer**: si la cantidad que manda la API no se puede pasar a centésimos (`hundredthsOfWire` da null), la tarjeta muestra solo el nombre del Product, sin "×" y sin cifra; nunca supone una cantidad ni una Unit.
- **Nombre accesible**: el de la tarjeta repite la oración visible con la misma cadena de cantidad, Unit incluida (`sales:card.item`, "{{name}} × {{quantity}}", dentro de `sales:card.name`), para que quien usa un lector de pantalla oiga lo mismo que lee quien vende. Con una cantidad que no se puede leer, lleva solo el nombre del Product. Un test ata el texto visible al nombre accesible.
- **Disposición en el teléfono** (decisión del dueño en #1345, Design 1: A, 2026-12-09): cuando el nombre del Product y la cantidad con su Unit no entran juntos en la fila, el nombre pasa completo a las líneas que necesite y nunca se corta, ni con puntos suspensivos ni con un desborde oculto (un nombre de una sola palabra larga se parte en cualquier punto); la cantidad y su abreviatura quedan juntas en una sola pieza que pasa entera a la línea siguiente cuando no entra; "+N more" la sigue o baja entero. La fila crece solo cuando hace falta. El nombre del Customer conserva sus puntos suspensivos, y el monto, el chip de pago y las áreas de la tarjeta no cambian. Peor caso aceptado: a 246 px, un nombre de 60 caracteres junto al chip de pago más ancho ocupa unas 5 líneas.
- **Texto**: la abreviatura sale solo de la clave de copy por Unit; la oración de la tarjeta no lleva ninguna "g" literal. Ninguna Unit ausente se lee como `gram`. El `formatQuantity` sin Unit de `format/money.ts` ya no lo usa la tarjeta y sigue solo para sus otras pantallas hasta sus partes de GH-390.
- **Cuenta del Customer**: no cambia. `GET /api/customers/{id}/account` no devuelve líneas ni cantidades y sus filas muestran el Sale number, el total, cómo se pagó y el saldo corrido, así que no hay ninguna cantidad que escribir; esta parte no le agrega líneas ni cantidades. Un test muestra que la cuenta de un Customer con una Sale en kilogramos no lleva ni "kg" ni "×" en sus filas. Si alguna vez una fila muestra una cantidad, la escribe con las mismas reglas que la tarjeta.
- **Un Business en `gram`**: la tarjeta se lee igual que antes salvo que la cantidad de la línea suma su abreviatura: "Blue Dream × 5" pasa a "Blue Dream × 5 g", en el texto visible y en el nombre accesible. Nada más cambia: ni el nombre, ni "+N more", ni el dinero, ni el chip de pago. Un nombre largo, que antes se cortaba con puntos suspensivos, ahora se lee completo.
- **e2e**: ningún localizador de e2e dependía del texto de cantidad de la tarjeta, así que no hubo nada que migrar ni se volvió a poner ningún elemento (D-69509906). Un test nuevo de `web/e2e/ventasPhone.spec.ts` comprueba, a 320 y a 246 px, que un nombre de 60 caracteres se lee entero, sin puntos suspensivos ni desborde oculto y dentro de su caja, que la cantidad ocupa una sola pieza y que la página no se desplaza de costado. Lo comprueba con una línea en `gram`, porque la API todavía no deja crear un Product en otra Unit; la cadena en kilogramos la prueba Testing Library. En ese momento `format/quantity.ts` no tenía entrada en `web/scripts/docs/front-exclude.json`, así que no hubo nada que sacar (D-62e6dc23); la entrada que tuvo después la sacó la parte 3 de GH-1378.
- **Límite conocido**: la línea muestra la Unit actual de su Product, como se decidió en la parte 10. Si la Unit de un Product cambia más adelante, las líneas viejas muestran la nueva; hoy ninguna pantalla deja cambiar una Unit.
- **Dibujo**: la tarjeta sigue al dibujo aprobado en escribir la Unit junto a la cantidad, y se aparta de él solo donde el invariante 3 prohíbe sumar cantidades entre Products. Ningún dibujo muestra el caso del nombre largo; su única fuente es la decisión Design 1: A del dueño. La revisión final se hizo sobre el código, sin captura, así que la comparación visual quedó sin verificar.

## La cantidad regalada por Unit en resultados

Desde la parte 6 de GH-390, acotada por la decisión 2 del humano: es solo el cálculo en el backend. `GET /panel` y `GET /analysis` responden exactamente lo mismo que antes, el snapshot de OpenAPI y `contract.json` no cambian, y ninguna pantalla, texto, fixture ni e2e cambia. Un Business en `gram` ve todo igual, el "0 g" de un período sin Gifts incluido.

- **Qué cifra**: la cantidad de las líneas de Gift del período, sumada entre todos los Products, Archived products incluidos. Los Stock withdrawals y los Adjustments nunca son cantidad regalada.
- **Un solo acumulador**: `Buckets.gifted_by_day` (por día y por Product) es el único acumulador de lo regalado que cruza Products; lo llena la rama de Gift al recorrer las Sale lines. `_DayTotals.quantity_gifted` ya no existe; `_VarietyDayTotals.quantity_gifted` sigue, porque lo usan las filas por Product. `Buckets.gifted_product_ids()` da los Products con algún Gift.
- **Cómo se arma**: `totals_between(buckets, start, end)`, el mismo cálculo que comparten el Panel y Analysis (ADR-0020), pone en `PeriodTotals` el escalar `quantity_gifted_all_units` y el costo de los Gifts. La cifra por Unit la arma `analysis_window(buckets, start, end, units)`, que devuelve esos `totals` junto con `quantity_gifted_by_unit`; es el único que llama a `gifted_by_unit`:
  - `quantity_gifted_by_unit`, armada con `QuantityByUnit` por `gifted_by_unit`: en el orden del enum, sin las Units en cero, sin sumar nunca Units distintas, y una ventana sin Gifts da una lista vacía. Cada Gift, también uno pasado o de un Archived product, cuenta en la Unit actual de su Product, que se indexa sin ningún valor por defecto;
  - `quantity_gifted_all_units`, el escalar que suma todo lo regalado entre Products y que sigue alimentando el `quantity_gifted` de la API.
- **Dónde vive por dentro**: solo las filas de semana y de mes de Analysis y la cabecera del mes llevan `quantity_gifted_by_unit` por dentro; el Panel ya no la lleva. La cabecera del mes toma su escalar del `PeriodTotals` del mes, nunca de sumar las filas por Product, así que coincide con la fila de ese mes.
- **Cómo se lee la Unit**: por el puerto `ProductUnits` de resultados (`app/results/application/ports.py`), implementado por `SqlResultsProductUnits` (`app/products/adapters/results_units.py`) sobre `SqlProducts.units_of`, construido para un solo Business, Archived products incluidos, y conectado en `app/main.py` como `app.state.results_product_units`, igual que `line_costs`. `GET /panel` no lee ninguna Unit: `read_panel` no recibe el puerto y `/panel` no depende de `ProductUnitsDep`. Solo `analyse` llama una sola vez a `units_for(ids, port)` (`app/results/application/units_for.py`), que lee la Unit de cualquier conjunto de ids de Products: sin ids no hace ninguna lectura; con ids hace exactamente una, que no crece con la historia; si falta la Unit de algún Product lanza `UnitMissing`, sin código, y el pedido termina en el 500 de siempre. Nunca se supone `gram`.
- **Riesgo aceptado**: solo `/analysis` puede responder 500 si un Product con Gifts no tiene Unit legible, aunque todavía nadie vea la cifra por Unit; `/panel` ya no lo corre. La Unit de un Product es obligatoria, así que no debería pasar; si pasa, el vendedor cae en el error con reintento que ya existe.
- **Huecos conocidos**: `quantity_gifted_all_units` suma Units distintas y alimenta la API hasta que #1438 lo saque de la semana, el mes y la cabecera del mes. También siguen sumando entre Products: `quantity_sold`, la cifra única `quantity` de Analysis, el escalar de `periods.today`, `WithdrawalOut.total_quantity` (#1376) y el `total` de `GET /stock` (partes de pantallas de stock). `app/search` no tiene ninguna suma de cantidades entre Products.

## Planificado: la cantidad regalada por Unit en la API y en pantalla (#1438; todavía no en el código)

Lo decidieron el dueño y el PRD de la parte 6 de GH-390, y lo entrega #1438, que depende del cálculo de arriba. Cuando se entregue, esta sección manda sobre lo que results.md y analysis.md dicen de la cantidad regalada que cruza Products.

- **API**: `quantity_gifted` se reemplaza por `quantity_gifted_by_unit: [{unit, quantity}]` en `periods.week` y `periods.month` del Panel y en las filas de semana, las filas de mes y la cabecera del mes de `GET /analysis`, sin un período en que la API mande los dos, con una línea `Breaking-API:` (ADR-0066). Las filas por Product de Analysis conservan su `quantity_gifted` escalar. Siguen al contrato el snapshot de OpenAPI, `contract.json`, los fakes de fetch y las fixtures.
- **Dónde se muestra**: Home Week y Month ("You gave away"), las filas de semana y de mes de Analysis (tarjeta del teléfono y columna "You gave away" de la computadora) y la cabecera del mes de Analysis ("given away"). Las etiquetas no cambian. La cifra la escribe solo `formatQuantityByUnit`, que une las Units con " · " y nunca las reordena, y su entrada sale de `front-exclude.json`.
- **Período sin Gifts** (decisión 1 del dueño): se lee "0", un cero real sin ninguna Unit, con el formato numérico de la app. Nunca un guion ni un blanco, y la línea nunca se oculta. Ninguna Unit se escribe como literal.
- **Una cifra larga en el teléfono** (decisión 2 del dueño): primero la cifra entera baja debajo de su etiqueta; si aun así no entra, puede pasar a una segunda línea solo cortando en un " · ", nunca dentro de una cantidad como "1,5 kg". Nada se corta, se achica ni se desplaza de costado a 320 px ni a 246 px. En la computadora la celda sigue la misma regla dentro de la tabla.
- **e2e**: las afirmaciones que esperaban "0 g" se migran en esa misma tarea, sin volver a poner ningún elemento (D-69509906).
- **Fuera**: Home Today, la cantidad regalada de las tarjetas de Product de Analysis, Sold, las marcas "and N g without cost" y las cifras de Margin.

## Lo que todavía dice grams en el contrato

Cada caso queda para la parte que lo posee. El plan del Tech Lead completa la lista.

| Campo o mensaje | Dónde | Parte dueña |
|---|---|---|
| Mínimo mayorista (bulk minimum) | Price entry, hexágono de precios | La parte que posee los precios (unidades / precios por tipo de cliente) |
| Rechazo del mínimo mayorista | `app/products/domain/product.py` | La misma |
| Campos con grams | Schemas de onboarding | La parte de onboarding que los toque, junto con unidades |
| Campos con grams | Schemas de catálogo / Telegram | La parte de unidades, junto con el catálogo |
| Código `grams.invalid` (solo un valor que no es un número, en `Quantity.of`; los decimales de más ya responden `quantity.too_many_decimals`) | `app/shared/quantity.py` | Una parte posterior de GH-390 |
| `cost_per_gram` | `EntryOut` | La parte de GH-390 que toma la redacción de precio y costo por Unit |

El sufijo "/g" del precio unitario mayorista del Sale bill salió de esta lista con #1395: ahora sigue la Unit de cada línea.

`stock.withdrawal_grams_too_precise` salió de esta lista con #1451 (desde #1340 nada lo lanzaba). `variety_id` y todo campo de producto en el contrato quedan para la parte Product rename on the wire (ADR-0061).

## Fuera de esta parte

Todo esto queda para otras partes:

- **Unit**: elegir una Unit por una ruta y bloquearla.
- **Mostrar la Unit en pantallas de stock y resultados**:
  - las de stock que faltan, en #1376 (la confirmación de eliminación de una Stock entry, `EntriesList.tsx:171`, y el detalle de un retiro) y #1377 (el umbral, el texto de eliminación de un Product y Home); la lista de Products, la página de un Product, See all y All entries ya están desde la parte 3 de GH-1378;
  - la línea de agotado de Home, la Unit por fila de su línea de stock y el chequeo de cantidad de `api/panel.ts`, en #1377;
  - el Bulk minimum de una fila de precio (`PriceRows`), en GH-390;
  - la cantidad regalada que cruza Products en la API, en Home Week y Month y en Analysis, en #1438 (el cálculo ya existe desde la parte 6);
  - Sold de Home y de Analysis, el "and N g without cost" del Profit, la cantidad regalada de las tarjetas de Product de Analysis y las cifras de Margin, en una parte posterior de GH-390;
  - la Unit en el Panel y en New sale.
- **Una línea de agotado en la página de un Product o de un Archived product**: no se agrega; su bloque de estado conserva sus tres filas (decisión de diseño 1 del humano: A).
- **Redacción nueva de agotado**: ninguna más allá de "Out" y "Out since dd/mm".
- **Unificar el signo menos de las cantidades negativas en U+2212**: no lo hace ninguna parte de Units; un Stock negativo y un Adjustment negativo conservan el signo que escribe `formatQuantity`, y solo las filas de retiro llevan U+2212.
- **La línea de Stock bajo y el aviso del umbral**: las partes 2 y 3 de GH-1378 no los cambian.
- **La marca "agotada" dibujada como pill**: no se agrega (#1276).
- **La Unit de una Sale line en pantalla**: el detalle, en #1394 (el texto del Sale bill la escribe desde #1395 y la tarjeta de la lista de Sales desde #1391).
- **Agregar líneas o cantidades a la cuenta del Customer**: no lo hace ninguna parte de Units.
- **Una Unit guardada por Sale**: la línea muestra la Unit actual de su Product; cómo se leen las líneas viejas cuando una Unit cambie lo decide la parte que deje elegir una Unit.
- **`total_quantity` del detalle de la Sale**: lo retira #1394.
- **La línea de varias Units y los textos de rechazo por Unit**: ya existen en el front, pero todavía nada los muestra. La parte que los conecte decide qué pantalla los muestra primero y si los textos reemplazan a la clave neutra planificada; para la cantidad regalada de Home y Analysis, qué se lee con una línea vacía ya lo decidió el dueño (#1438).
- **Catalog**: cambios en el Catalog.
- **Centésimos**: guardar las cantidades en centésimos (ADR-0056).
- **Valor que no es un número**: la respuesta de la API a una cantidad que no es un número.
- **Stock withdrawals**: `WithdrawalQuantityTooPrecise`, `stock.withdrawal_grams_too_precise` y su texto se borraron, y el test de arquitectura de los códigos de cantidad se agregó, en #1451.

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
- Códigos de rechazo por decimales de cantidad declarados en todo `app/`: 1 (`quantity.too_many_decimals`) desde que #1451 borró `WithdrawalQuantityTooPrecise` y agregó el test de arquitectura (0 clases fuera de `QuantityTooManyDecimals` con un código que empieza con `quantity.` o contiene `too_precise`).
- Referencias a `stock.withdrawal_grams_too_precise`, `WithdrawalQuantityTooPrecise` o al texto "Grams allow up to two decimals" en `app/`, `web/`, el contrato y el Copy module: 0 desde que #1451 las borró (búsqueda en el repositorio).
- Imports de `quantity.py` a `unit.py`: 0 (test de arquitectura).
- Chequeos de decimales contra una Unit fuera de `admits` / `check`: 0.
- Rutas que aceptan una cantidad con más decimales de los que admite la Unit de su Product (Sale line, alta y edición de Stock entry, Low-stock threshold, Opening stock de un Business nuevo, alta y edición de Stock withdrawal): 0 (TestClient: 2,5 y −2,5 rechazados para `unit`, 2,5 aceptado para `kilogram`, 3 aceptado como Opening stock de `unit`; en retiros, 2,5 rechazado para `unit` al registrar y al editar, 2,5 aceptado para `kilogram`, y un retiro mixto juzgado línea por línea).
- Lecturas de Units por retiro registrado o editado: 1, sea cual sea su cantidad de líneas.
- Filas escritas después de un rechazo (Sale, Sale line, Payment, Stock entry, umbral, Sale number consumido, retiro, línea de retiro) y cambios en un retiro guardado tras una edición rechazada: 0.
- Respuestas distintas de las de antes para Products en `gram`, retiros incluidos (2,55 aceptado; 2,555 rechazado, ahora con `quantity.too_many_decimals`): 0, salvo ese código y los campos `unit` y `total_by_unit` agregados a las lecturas de stock.
- Respuestas de las lecturas de Sales distintas de las de antes para Products en `gram`, salvo los campos nuevos (`unit` en cada Sale line y `total_quantity_by_unit` en el detalle): 0.
- Formulario de retiro ante `quantity.too_many_decimals` (vitest): un solo mensaje del formulario, 0 líneas marcadas y 0 campos tipeados perdidos.
- Rutas o schemas fuera de los tests que dejan fijar `unit`: 0.
- Lecturas de Sales que devuelven Sale lines (detalle y lista) cuyas líneas no llevan `unit`: 0 (TestClient, con líneas en `gram`, `kilogram` y `unit`, y una de un Archived product).
- Lecturas de Sales cuyas líneas del `bill` no llevan `unit`: 0 (TestClient). Superficies de pantalla que muestran la Unit de una Sale line: solo el texto del Sale bill desde #1395, con sus métricas en `sale-bill.md` (criterios 11 a 13); la tarjeta de la lista de Sales desde #1391, y el detalle, 0 hasta #1394; ambos definen sus propias métricas.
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
- Pantallas cambiadas por la continuación de #1337: 0. Sus módulos nuevos están en `front-exclude.json`.
- **Cantidad regalada por Unit en resultados (parte 6, solo backend)**:
  - ítems de `quantity_gifted_by_unit` que mezclan Units distintas, que traen una Unit en cero o que salen en otro orden que el del enum: 0 (tests del dominio de resultados); una ventana sin Gifts da una lista vacía; el Gift de un Archived product cuenta en su Unit actual;
  - la comparación por Unit entre el Panel y Analysis se retira: el Panel ya no lleva la cifra por Unit. En su lugar, con Gifts en dos Units, uno de un Archived product, la fila de semana, la fila de mes y la cabecera del mes de Analysis dan listas literales, en el orden del enum y sin ceros (tests del dominio);
  - lecturas de Unit por pedido: `/panel` 0, con y sin Gifts; `/analysis` 0 sin nada sacado del stock y 1 con algo sacado (Gifts incluidos), sin crecer con más semanas ni más Products (conteo exacto de sentencias, nunca un techo);
  - Products con Gifts sin Unit que `units_for` no rechaza con `UnitMissing`, o que se leen como `gram`: 0; con un puerto falso que deja afuera un id, `/analysis` responde 500 y `/panel` responde 200;
  - diferencias en las respuestas de `/panel` y `/analysis`, el snapshot de OpenAPI o `contract.json` respecto de antes: 0; el escalar `quantity_gifted` de semanas, meses y cabecera para un Business en `gram`: igual que antes.
- **La línea de agotado y los miles por Unit (GH-1378 parte 2)**, medidas con vitest:
  - criterio 1, paridad de gramos: valores de la lista (0, 0.5, 2.5, 3.5, 12, 999, 1000, 1200, 1250, 9999, 10000, 12000, 1234567, -0.5, -1200) en que `formatQuantity(hundredthsOfWire(x)!, 'gram')` difiere de `formatGrams(x)`: 0 (`format/quantity.parity.test.ts`);
  - criterio 1, Home y Products: `InicioPanel.test.tsx` sigue leyendo "No grams since dd/mm" y `Variedades.test.tsx` sigue leyendo "0 g · No grams since 01/10", sin cambios; diferencias de texto o de cifra en las pantallas de un Business en `gram` (Products, página de un Product, Home): 0;
  - criterio 2, la matriz de `soldOutWordingFor` y `detailFor` para `gram`, `kilogram` y `unit`, con fecha y sin fecha (`stock/detail.switch.test.tsx`): casos fuera de lo esperado ("No grams" / "No grams since dd/mm" para `gram`; "Out" / "Out since dd/mm" para las demás): 0;
  - criterio 2, palabras de otra Unit ("grams", "g") en la línea de agotado de un Product que no está en `gram`, en la lista de Products: 0. La "g" en la cifra que precede a la línea en una fila de un Product que no está en `gram` la mide la parte 3 de GH-1378 (más abajo);
  - criterio 2, líneas de agotado agregadas a la página de un Product o de un Archived product, en cualquier Unit: 0; su bloque de estado sigue con tres filas (decisión de diseño 1 del humano: A);
  - criterio 3, cifras con punto de miles escritas a mano en `format/quantity.test.ts` o en una pantalla: 0; lugares que deciden la agrupación de miles de una cantidad fuera de `withThousands`: 0;
  - criterio 3, caminos de render bajo `web/src/screens` que lanzan por una cifra de la API: 0; cantidades ilegibles que no se rechazan en `web/src/api/stock.ts` como `UnreadableAnswer`: 0 (`api/stock.test.ts`);
  - lecturas de una Unit faltante como `gram` (`?? 'gram'`): 0 (búsqueda en el repositorio);
  - líneas de agotado elegidas por un texto de la API, o fuera de `soldOutWordingFor`: 0;
  - archivos de `QUANTITY_FILES` que importan `formatGrams` o `formatQuantity` de `format/money.ts`: 0 (test de arquitectura);
  - localizadores de e2e satisfechos volviendo a poner un texto viejo: 0 (D-69509906).
- **Las cifras de stock en la Unit del Product (GH-1378 parte 3)**, medidas con Testing Library y fetch falso, con un Product en `kilogram` y otro en `unit`, en la lista de Products (vista Stock del celular y computadora), la sección de stock de la página de un Product, See all, All entries y la página de un Archived product, salvo donde se dice otra cosa:
  - criterio 1, cifras de stock de un Product en `kilogram` o `unit` sin su abreviatura, o con "g", en esas pantallas, el Stock negativo y en cero incluidos: 0;
  - criterio 1, cifras negativas (Stock o Adjustment) cuyo signo no es el que escribe `formatQuantity`, tomado de la función y nunca escrito a mano, o con un signo que depende de la Unit: 0;
  - criterio 1, filas de retiro sin exactamente un U+2212 delante de su magnitud positiva, o Adjustments negativos con un segundo menos: 0;
  - criterio 1, filas de agotado de la lista de Products que no leen "Out" / "Out since dd/mm" para un Product que no está en `gram`: 0; líneas de agotado en la página de un Product o de un Archived product: 0;
  - criterio 1, cifras cuyo número y abreviatura pueden separarse en dos líneas (cifras armadas fuera de `quantityText` / `formatQuantity`): 0;
  - criterio 2, diferencias visibles de texto o cifra para un Product en `gram` ("No grams since" y el guion de "-5 g" incluidos) fuera del espacio no separable antes de "g": 0;
  - criterio 3, pantallas de esa lista que ante una cantidad ilegible (`UnreadableAnswer`) no muestran el estado de error genérico, o muestran una cifra a medias, una fila omitida o un gramo supuesto: 0;
  - archivos de `QUANTITY_FILES` (`VarietyRows`, `VarietyStockSection`, `ProductStateBlock`) que importan `formatGrams` o `formatQuantity` de `format/money`: 0; imports de esos formateadores bajo `screens/varieties/` fuera de `ALLOWED_UNTIL`: 0; imports de `formatGrams` en `EntriesList`: exactamente 1 (test de arquitectura);
  - entradas `^src/format/quantity\.ts$` y `^src/domain/units\.ts$` en `web/scripts/docs/front-exclude.json`: 0;
  - lecturas de una Unit faltante como `gram` (`?? 'gram'`) o vueltas a `formatGrams` para un Product con Unit: 0 (búsqueda en el repositorio);
  - localizadores de e2e que esperan el texto viejo o satisfechos volviendo a poner un texto viejo: 0 (`withdrawals.spec.ts` espera `/−1\sg/` y `/−5\sg/`); suite de e2e entera en verde.
- **La Unit en la tarjeta de Sales y en la cuenta del Customer (#1391)**, medida con Testing Library salvo donde se dice otra cosa:
  - primeras líneas de tarjeta de un Product en `kilogram` o `unit` que se leen sin la abreviatura de su Unit, o con "g": 0;
  - primeras líneas de tarjeta de un Product en `gram` que se leen sin " g" (número suelto): 0;
  - cadenas de cantidad de la tarjeta (texto visible y nombre accesible) armadas fuera de `formatQuantity`: 0; diferencias entre la cantidad del texto visible y la del nombre accesible: 0;
  - tarjetas con una cantidad que no se puede leer que muestran "×" o una cifra supuesta: 0;
  - con un nombre de Product de 60 caracteres, casos en que el nombre se corta (puntos suspensivos o desborde oculto) o la cantidad queda separada de su abreviatura: 0 (Testing Library con una línea en kilogramos; e2e a 320 y 246 px con una línea en gramos);
  - diferencias con hoy en la tarjeta de un Business en `gram` fuera del " g" agregado (espacio duro y abreviatura de la clave de copy) y del nombre largo que ya no se corta: 0;
  - filas de la cuenta del Customer con una cantidad: 0 (el test de la cuenta con una Sale en kilogramos no encuentra ni "kg" ni "×");
  - localizadores de e2e que siguen esperando el texto viejo, y elementos vueltos a poner para satisfacer uno: 0.
- Gate (pytest, vitest, e2e), test_naming y el test de la migración con los valores del comparador M3: pasan.
- Cambios visibles para el vendedor (texto de pantalla, catálogo, cifras): 0, salvo el texto del Sale bill desde #1395, que para un Business en `gram` solo cambia un espacio por uno no separable, la tarjeta de Sales desde #1391 y las pantallas de stock de la parte 3 de GH-1378, que para un Business en `gram` solo cambian un espacio por uno no separable. Las métricas de pantalla de la Unit las miden #1378, #1376, #1377, #1438 y #1391. Son los criterios 1 a 4 del PRD de la parte 9:
  - cantidades de un Product en `kilogram` o `unit` que muestran "g" o "grams": 0;
  - un Business en `gram` ve todo igual que hoy;
  - textos de cantidad armados fuera de `formatQuantity`: 0;
  - `inputMode` fuera de `inputModeFor(unit)`: 0.
