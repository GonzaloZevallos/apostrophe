## Jobs

- Cuando construyo o cambio stock, ventas o resultados para un negocio que quizás no venda por gramo, quiero que la API, el front, los fakes de fetch, los e2e y la importación de la planilla hablen de cantidad, así puedo sumar unidades y totales por unidad sin traducir gramos a cantidad en ningún lado y sin cambiar un solo valor. (GH-318, parte 4; sirve a "Assume nothing", criterio 4 del BRIEF.)
- Cuando vendo algo que no se mide por gramo (por pieza, por litro, por metro), quiero que cada Product lleve su propia Unit, así registro ventas, stock y precios en esa Unit y nunca veo gramos que no corresponden a mi negocio. (GH-390; la parte 1 es la base: le da una Unit a cada Product y no cambia nada de lo que el vendedor hace o ve.)
- Cuando la app chequea una cantidad que mandó un vendedor (en una Price entry, una Stock entry o una Sale line), quiero que una cantidad con decimales de más se rechace con un solo código que no nombre gramos, y que todo chequeo de Unit se haga en un solo lugar, así las partes posteriores de Units pueden chequear los decimales de cada Unit sin fijar gramos en el código. El vendedor ve exactamente lo mismo que hoy. (GH-390, continuación de #1336; sirve a "Assume nothing".)
- Cuando vendo un Product por algo que no es el gramo, o le puse la Unit equivocada al crearlo, quiero cambiarle la Unit mientras todavía no registré nada contra él, así cada cantidad que registre desde entonces significa lo que quise decir, sin tener que borrar el Product y crearlo de nuevo. (GH-390, parte 3; sirve a "Assume nothing". Por ahora solo en la API: el vendedor lo aprovecha cuando salga la parte del campo Unit. El chequeo de que la nueva Unit admita los Bulk minimums y el Low-stock threshold es #1450.)
- Cuando registro una Sale line, una Stock entry (de cualquier origen, Opening stock incluido y un Adjustment de cualquier signo) o un Low-stock threshold para un Product, quiero que la app rechace una cantidad con más decimales de los que admite la Unit de ese Product, así mi Stock, mis Lots y mis totales nunca guardan una cantidad que no puedo entregar ni contar. (GH-390, parte 4; sirve a "Assume nothing": la regla sigue la Unit de cada Product.)
- Cuando saco stock de un Product sin venderlo, bajo cualquiera de mis Withdrawal reasons, quiero que la cantidad se chequee contra cómo se mide ese Product, así registro exactamente lo que salió y nunca me frena ni me deja pasar una regla pensada para otro tipo de Product. (GH-390, parte 5, #1340; cierra el último flujo que chequeaba una cantidad como si fueran gramos. Sirve a "Assume nothing".)
- Cuando reviso lo que tengo de un Product (en Products, en su página, en sus Stock entries, en un Stock withdrawal, en su Low-stock threshold o en la línea de Stock bajo de Home), quiero que cada cantidad muestre la Unit en que se mide ese Product, así la leo bien a la primera y nunca confundo una Unit con otra. A un Business que vende por kilo, por litro o por pieza nunca se le muestran gramos. (GH-390, parte 9 y sus continuaciones #1378, #1376 y #1377; sirve a "Assume nothing" aplicado a leer el Stock. Es de solo lectura: muestra la Unit que el Product ya tiene. La parte 9 entrega solo el contrato: cada respuesta de stock lleva la Unit; las pantallas llegan con #1378, #1376 y #1377.)
- Cuando abro Products y un Product se agotó, quiero que la línea de agotado corresponda a cómo mido ese Product, así confío en lo que leo sobre lo que me queda, y nunca veo "grams" en algo que vendo por unidad, por kilo o por litro. (GH-1378 parte 2; sirve a "Assume nothing", criterio 4: la línea de agotado que solo habla de gramos es un hallazgo. Es base para #1377 y para elegir la Unit: hoy todo Product está en `gram` y nadie ve una diferencia. La línea vive solo en la lista de Products: la página de un Product, también la de un Archived product, conserva su bloque de estado de tres filas sin línea de agotado (decisión de diseño 1 del humano: A). Home sigue con la redacción de gramos hasta #1377. La cifra que va delante de la línea en la fila todavía se escribe en gramos; la pasa a la Unit del Product la parte 3 de GH-1378.) Criterios de éxito propios:
  1. Todo Product en `gram` se lee como hoy ("No grams", "No grams since dd/mm") en Products y en Home, la página de un Product se ve como hoy, y las cifras no cambian.
  2. Un Product en cualquier otra Unit se lee "Out" o "Out since dd/mm" en la lista de Products, sin ninguna palabra de otra Unit en la línea de agotado. La página de un Product no muestra línea de agotado.
  3. Una sola regla agrupa los miles en todas las Units, y ninguna cifra ilegible de la API llega a una pantalla.
- Cuando miro una Sale ya registrada (en su detalle, en su tarjeta de la lista de Sales o en el Sale bill que le comparto al Customer), quiero que cada cantidad de línea lleve la Unit de su Product, escrita igual en todas partes ("1,25 kg", "2 L", "3 u"), así ni yo ni mi Customer tenemos que adivinar qué se entregó. (GH-390, la parte 10 entrega solo el backend: la API lleva la Unit de cada línea. Desde #1395 el texto del Sale bill la escribe, desde #1391 la tarjeta de la lista de Sales y desde GH-1394 el detalle de una Sale, gramos incluidos. La cuenta del Customer no muestra líneas ni cantidades, así que no entra.)
- Cuando recorro mi lista de Sales o abro la cuenta de un Customer en el teléfono, quiero que la cantidad de cada línea se lea en la Unit de su Product (1,25 kg, 3 u, 500 ml), así veo qué se vendió sin abrir la Sale ni suponer gramos. (#1391, continuación de la parte 10 de GH-390; sirve a "Assume nothing". La sirve la tarjeta de la lista de Sales; la cuenta del Customer no muestra cantidades, así que en ella no cambia nada.) Criterios de éxito propios:
  1. En un Business con un Product que no se vende por gramo, toda cantidad de línea que muestra una tarjeta de Sales o una fila de la cuenta del Customer lleva la abreviatura de su Unit; ninguna línea muestra un número suelto ni una "g" supuesta.
  2. En una fila angosta del teléfono, cuando el nombre del Product y la cantidad con su Unit no entran juntos, el nombre pasa completo a una segunda línea y nunca se corta; la cantidad y su Unit quedan juntas en una sola pieza, y la fila crece solo cuando hace falta (decisión del dueño en #1345, Design 1: A). El caso de referencia es un nombre de 60 caracteres con una línea en kilogramos.
  3. Un Business en `gram` lee lo mismo que hoy, salvo que cada cantidad de línea suma su abreviatura: "× 5" pasa a "× 5 g", en el texto visible y en el nombre accesible. Nada más de la tarjeta cambia. (Respuesta del PM al Tech Lead en #1391: el criterio original, "exactamente como hoy", suponía que la tarjeta ya escribía "g"; no la escribía, y una excepción solo para `gram` fijaría una Unit en el código y armaría la cadena fuera de `formatQuantity`.)
  4. Todo localizador de e2e afectado se migra en la misma tarea, sin volver a poner ningún elemento (D-69509906).
- Cuando miro un total de lo que tengo o de lo que vendí y mis Products se miden en Units distintas, quiero ver la cantidad de cada Unit por separado en una línea corta, sin las Units que están en cero, así leo cantidades reales y nunca un número que suma kilogramos con unidades. Y cuando tipeo una cantidad que mi Unit no admite, quiero que me digan claramente qué admite. (GH-390, continuación de #1337; esta parte construye la línea y los textos de rechazo y no los muestra en ninguna pantalla; los conectan partes posteriores de GH-390. Sirve a "Assume nothing".)
- Cuando miro una semana o un mes en Analysis, quiero ver cuánto producto regalé como Gifts, en cada Unit en que vendo, así sé cuánto estoy regalando sin una cifra que sume kilos con unidades. (GH-390, parte 6, acotada por la decisión 2 del humano: entrega solo el cálculo en el backend; la API y las pantallas de Analysis no cambian y llegan con #1438. Sirve a "Assume nothing": no supone gramos ni ninguna Unit sola. La cifra dice cuánto producto se regaló, no cuánto costó: el costo de los Gifts ya está en el Cost of goods sold y en el Margin. El job nombraba también Home Week y Month, pero desde la parte 2 de GH-1472, por la decisión del dueño del 2026-12-13, "You gave away" de Home Week y Month muestra el costo de los Gifts en plata (results.md) y ya no es una cantidad.) Criterios de éxito propios, que se cumplen del todo cuando sale #1438:
  1. Un Business con Products en más de una Unit lee en Analysis una cifra por Unit, por ejemplo "1,5 kg · 3 u". Ninguna cifra en pantalla ni en la API suma cantidades de Units distintas.
  2. Un Business que vende solo por gramo lee lo mismo que hoy, por ejemplo "3,5 g". La única excepción es un período sin Gifts, que muestra "0" (decisión 1 del dueño).
  3. La fila de un mes y la cabecera de ese mes en Analysis dan las mismas cifras. (Antes este criterio comparaba también con Home Week y Month; desde la parte 2 de GH-1472 Home muestra plata y la comparación de cantidades no aplica.)
  4. Una Unit sin nada regalado en el período no aparece, y nunca se muestra "0 kg".
- Cuando registro una cantidad de un Product, en una Sale, una Stock entry, un Stock withdrawal o su aviso de Stock bajo, quiero tipearla en la Unit de ese Product (y, donde hay stepper, moverla de a uno con −/+), así llego a la cantidad exacta en pocos toques y nunca guardo una que esa Unit no admite. (GH-390, parte 11, acotada dos veces por el humano: entrega solo los helpers puros, sin componente ni pantalla; el `QuantityField` y las líneas de New sale llegan con #1517, la Stock entry y el Opening stock del Onboarding con #1515, y el retiro y el umbral con #1516. La situación principal es registrar una Sale line en el teléfono mientras entrego un pedido, con el objetivo de menos de un minuto del BRIEF; las Stock entries, el Opening stock, los retiros y el umbral son secundarios, y ante un conflicto gana New sale. Sirve a "Assume nothing": el campo nunca supone gramos.) Criterios de éxito propios, que se cumplen del todo cuando salen #1517, #1515 y #1516:
  1. En el teléfono, la cantidad de una Sale line lleva pocos toques o teclas, y una Sale se sigue registrando en menos de un minuto.
  2. Una cantidad que la Unit no admite (2,5 unidades) nunca se guarda: se rechaza con el mensaje de decimales y lo tipeado se conserva. Una que la Unit admite (1,25 kg) pasa intacta.
  3. Para cualquier Product, todo lugar que pide una cantidad acepta y rechaza los mismos valores, con el mismo mensaje, la abreviatura de la Unit junto a la cifra y el teclado del teléfono que corresponde a esa Unit.
  4. Nada en estos formularios lee ni escribe una cantidad como gramos salvo que la Unit del Product sea gram.

# Cantidad

## Qué es hoy

En el contrato JSON de stock, ventas y resultados, la cantidad de un producto se llama `quantity`, igual que en el código detrás. El valor sigue siendo el de siempre: Decimal con hasta dos decimales. El paso a centésimos de una unidad (ADR-0056) todavía no está hecho.

Desde la parte 1 de GH-390 cada Product tiene una Unit, y todo Product que nace por la app queda en `gram`: ninguna ruta de alta deja fijar otra Unit; solo la edición puede cambiarla (ver la parte 3, más abajo). Desde la continuación de #1336 existe el rechazo único por decimales de más y el chequeo de una cantidad contra una Unit (`admits` / `check`). Desde la parte 4 de GH-390 las Sale lines, las Stock entries y el Low-stock threshold se chequean contra la Unit de su Product; y desde la parte 5 (#1340) también las líneas de los Stock withdrawals: en el servidor ya no queda ningún flujo que chequee una cantidad como si fueran gramos, y el único rechazo por decimales de cantidad que se lanza es `quantity.too_many_decimals` (el código viejo de los retiros, `stock.withdrawal_grams_too_precise`, está retirado desde #1451). Desde la parte 9 de GH-390 cada respuesta de stock lleva la Unit de su Product y `GET /stock` responde su total por Unit (ver "La Unit en el contrato de stock"). Desde la parte 10 de GH-390 las lecturas de Sales llevan la Unit de cada Sale line, y el detalle además `total_quantity_by_unit`; desde #1395 el texto del Sale bill escribe cada cantidad de línea y el sufijo de su precio mayorista en la Unit de la línea (`sale-bill.md`); desde #1391 la tarjeta de la lista de Sales escribe la cantidad de su primera línea con su Unit (ver "La Unit en la tarjeta de Sales y en la cuenta del Customer"); y desde GH-1394 el detalle de una Sale escribe la cantidad de cada línea con su Unit, gramos incluidos ("10 g ×", `sale-detail.md`). Desde la continuación de #1337 el front tiene la línea de varias Units (`formatQuantityByUnit`), los textos de rechazo por Unit y el chequeo cruzado de las listas de Units, sin conectar a ninguna pantalla. Desde la parte 6 de GH-390 resultados calcula por dentro la cantidad regalada que cruza Products agrupada por Unit (ver "La cantidad regalada por Unit en resultados"), sin mandarla todavía por la API. Desde la parte 2 de GH-1472 el Panel ya no manda ninguna cantidad regalada en `periods.week` ni `periods.month`: manda `gift_cost`, el costo de los Gifts en plata (results.md); `periods.today` conserva su `quantity_gifted`. Desde la parte 2 de GH-1378 la lista de Products elige la línea de agotado por la Unit del Product, y los miles de una cantidad se agrupan con una sola regla para toda Unit (ver "La línea de agotado y los miles por Unit"). Desde la parte 11 de GH-390 el front tiene los helpers puros de un campo de cantidad (el parse, el paso de a uno, la cifra dentro del campo, el texto que va a la API y el lector del texto de rechazo; ver "Helpers de un campo de cantidad (front)"), que todavía ninguna pantalla usa; el `QuantityField` que los conecta llega con #1517, #1515 y #1516 (ver "Planificado: QuantityField"). Desde la parte 3 de GH-390 la API deja cambiar la Unit de un Product sin Product history que no esté archivado (409 `product.unit_locked` en los demás casos) y cada respuesta de Product dice si está bloqueada (`unit_locked`); todavía no se chequean contra la nueva Unit los Bulk minimums ni el Low-stock threshold (#1450). Fuera del texto del Sale bill, de la tarjeta de la lista de Sales y del detalle de una Sale, la Unit de una Sale line todavía no se muestra en ninguna pantalla, y un Business en `gram` ve lo mismo que antes (en el Sale bill, salvo el espacio no separable entre la cifra y "g", que no se ve; en la tarjeta de Sales, salvo que la cantidad suma " g"; en el detalle de una Sale, salvo la " g" después de cada cantidad de línea, por la decisión 1 del dueño en GH-1394).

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
- El vendedor no ve ningún cambio de texto por el cambio de nombres: el texto de pantalla, el catálogo y todas las cifras se leen igual. Una palabra de pantalla que dice gramos queda así hasta que una parte posterior de GH-390 muestre la Unit ahí.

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
- El front aprende `quantity.too_many_decimals` por `contract.json`, `refusalKeys.json` y `priceFieldRules.ts` (`api/refusals.ts` lo deriva del contrato y `format/parse.ts` nunca lee un código de la API), y muestra el mismo texto que antes mostraba para el caso de decimales de `grams.invalid` ("Check the grams entered"). Ningún texto de pantalla cambia todavía. Cuando #1517, #1515 y #1516 conecten el `QuantityField`, esos campos frenan antes de enviar con la regla de la Unit y muestran el texto de rechazo por Unit de `copy/units.ts` (ver "Planificado: QuantityField"); la clave neutra que antes estaba planificada para esos campos no se crea.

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
- En el front, la unidad de stock `STOCK_UNIT` nombra la Unit en que cuenta (`gram`) y su etiqueta es la abreviatura de esa Unit (`UNIT_TEXT[unit].abbr()`), nunca una entrada del grupo `saleBill`; para `gram` se sigue leyendo "g". El `QuantityStepper` que la leía se borró en la parte 11 de GH-390 (ninguna pantalla lo montaba). Cuando #1517, #1515 y #1516 conecten el `QuantityField`, los campos de cantidad de New sale, la Stock entry, el retiro y el umbral van a tomar la Unit del Product de cada campo, nunca `STOCK_UNIT`.

## Línea de varias Units y textos de rechazo por Unit (front)

Desde la continuación de #1337 (parte 2 de GH-390). Los invariantes de #1337 siguen igual. Todavía no está conectado a ninguna pantalla: `formatQuantityByUnit` y los textos de rechazo por Unit (`copy/units.ts`, `copy/readers/unitRefusal.ts`) siguen en `web/scripts/docs/front-exclude.json` hasta que la parte que los conecte saque sus entradas (D-62e6dc23); para los textos de rechazo, esa parte es #1517.

### `formatQuantityByUnit`

- Vive en `web/src/format/`. Recibe una lista de `{unit, quantity}`, la misma forma que `total_by_unit` y `total_quantity_by_unit`, y devuelve una línea de texto unida con " · " ("1,5 kg · 3 u").
- Cada entrada se escribe solo con `formatQuantity`, con la misma conversión que usa para las cantidades de la API. Así cada cantidad se ve exactamente igual que una cantidad suelta. No hay otra conversión ni otro formato de número.
- Conserva el orden en que llega la lista y no ordena las Units. El orden lo fija la fuente (hoy `QuantityByUnit`, en el orden del enum), así que todas las pantallas lo muestran igual.
- Nunca junta dos entradas, ni de la misma Unit ni de Units distintas: agrupar es trabajo de `QuantityByUnit`.
- Solo descarta los ceros exactos. Una cantidad negativa se muestra con su signo menos ("-0,5 kg · 3 u"), porque el Stock bajo cero se muestra y nunca se oculta.
- Una lista vacía, o una en la que todas las entradas son cero, da un string vacío y nunca "0". Qué muestra una pantalla en ese caso lo decide la parte de esa pantalla; para la cantidad regalada de Analysis ya lo decidió el dueño (ver "Planificado: la cantidad regalada por Unit en la API y en pantalla").

### Textos de rechazo por Unit

- Viven solo en `web/src/copy/units.ts`, que es parte del Copy module. Son dos templates compartidos, no una copia por Unit. Ninguna pantalla escribe los suyos.
- Una Unit con 0 decimales recibe "{Plural} take whole numbers only.".
- Una Unit con 1 o 2 decimales recibe "{Plural} allow up to {decimals} decimals.", donde el número son los decimales de esa Unit. Con 1 decimal dice "allow up to 1 decimal": por ADR-0056 una Unit admite de 0 a 2 decimales, así que 1 es válido aunque hoy ninguna Unit lo tenga. La forma en singular también vive en el Copy module.
- El template pone la mayúscula del comienzo de la oración. Si hace falta código para eso, vive en `copy/units.ts`. El plural guardado en `UNIT_TEXT` (`products:unit.*`) no cambia, y ni el formateador ni ninguna pantalla cambian mayúsculas. Una traducción futura (#317) decide sus propias mayúsculas.
- Desde la parte 11 de GH-390 los lee el lector `quantityRefusal` (ver "Helpers de un campo de cantidad (front)"), que todavía ninguna pantalla usa. Cuando #1517, #1515 y #1516 conecten el `QuantityField`, van a ser el único texto del rechazo por decimales bajo los campos de cantidad de New sale, la Stock entry (Opening stock del Onboarding incluido), el retiro y el Low-stock threshold, para toda Unit, `gram` incluida: un Business en `gram` va a leer "Grams allow up to 2 decimals." donde hoy lee "Check the grams entered". Reemplazan a la clave neutra que estaba planificada para esos campos, que no se crea.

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
- `checkedQuantityText(quantity, unit)` (en `format/quantity.ts`; el gemelo que devuelve `null` en vez de lanzar es `quantityText` de `stock/quantityText.ts`) aplica `hundredthsOfWire` y después `formatQuantity`. Si la conversión da null lanza `Error('quantity.unchecked')`; desde una respuesta de la API es inalcanzable, porque una cantidad ilegible se rechaza al llegar, en `web/src/api/stock.ts`, como una llamada rechazada (`UnreadableAnswer`), y la pantalla muestra su aviso de falla de siempre (ErrorGenerico, o SinConexion ante una falla de red). Ningún camino de render bajo `web/src/screens` lanza por una cifra de la API, y ninguna pantalla inventa una cantidad ni la lee como gramos. Todavía ninguna pantalla llama a `checkedQuantityText`: la conecta la parte 3 de GH-1378.
- Un archivo de `QUANTITY_FILES` (`web/src/architecture/quantityImports.test.ts`) no importa ni `formatGrams` ni `formatQuantity` de `format/money.ts`.

### La línea de agotado según la Unit

- `web/src/stock/detail.ts` define `SoldOutWording` (`none` y `since(date)`) y `soldOutWordingFor(unit)`: para `gram` da el par de siempre, "No grams" / "No grams since dd/mm" (`STOCK_TEXT.noGrams` / `noGramsSince`); para cualquier otra Unit da "Out" / "Out since dd/mm" (`STOCK_TEXT.out` / `outSince`). La redacción es la decisión B del humano. `soldOutWordingFor` recibe `Unit`, nunca `Unit | undefined`.
- La línea de agotado la elige solo `soldOutWordingFor(unit)`, nunca un texto de la API. `detailFor(variety, today, soldOut)` la recibe como tercer parámetro obligatorio, sin valor por defecto. La rama de Stock bajo, `sideNoteFor` y `warningFor` no cambian.
- **Dónde**: solo la lista de Products (`VarietyRows`, vistas Catalog y Stock), cuyo tipo de fila `VarietyFigures` lleva `unit: Unit` obligatoria y que pasa `soldOutWordingFor(row.unit)`. La fila se lee `{cantidad} · {línea de agotado}`, en el mismo lugar y estilo de siempre.
- **Hueco conocido, para la parte 3 de GH-1378**: la cifra delante de la línea sigue escrita con `formatGrams(row.quantity)` para toda Unit, así que un Product agotado en otra Unit se leería "0 g · Out". Ningún vendedor llega a ese caso hoy (ninguna pantalla deja elegir la Unit, GH-390); la parte 3 pasa esa cifra a la Unit de la fila, con `quantityText` o `checkedQuantityText` según cómo trate una cifra ilegible.
- **La página de un Product**, también la página de solo lectura de un Archived product, no muestra ninguna línea de agotado, en ninguna Unit: su bloque de estado conserva sus tres filas y un Product agotado muestra solo su palabra de estado junto a la cantidad, como hoy (decisión de diseño 1 del humano: A). Esa página no cambia en nada, tampoco para un Product en `gram`; `ProductStateBlock`, `VarietyPage` y `ProductState` no cambiaron.
- **Home**: hasta #1377 lee la línea de agotado con `HOME_SOLD_OUT_WORDING`, el par de gramos fijo, porque su línea de stock todavía no lleva la Unit de cada fila. Es un límite conocido y aceptado, no la lectura de una Unit faltante como gramos: ningún código hace `?? 'gram'`.
- **Textos**: "Out" y "Out since {date}" viven en `web/src/copy/stock.ts`, con sus entradas en SAMPLES y sus líneas en `en.baseline.json`. No nombran ninguna Unit con palabras. `noGrams` y `noGramsSince` siguen.
- **Un Business en `gram`** lee exactamente el mismo texto y las mismas cifras que antes en Products, en la página de un Product y en Home. Ningún localizador de e2e se satisface volviendo a poner un texto viejo (D-69509906).

## Unit de un Product

- Todo Product tiene una Unit obligatoria. En el dominio, `Product.unit` no tiene valor por defecto.
- Se guarda en la columna `variety.unit`. La migración dejó todos los Products existentes, los archivados incluidos, en `gram`, sin perder ni mover ninguna Sale line, Price entry, Stock entry, línea de Stock withdrawal, Customer-type price, Low-stock threshold ni Catalog attribute. Los nombres de las restricciones y de los índices de `variety` no cambiaron.
- Si sacar el valor por defecto de la columna rompía una foreign key, la columna puede conservarlo como último recurso, y el PR lo dice.
- Cada forma en que nace un Product le pasa `gram` de forma explícita: New product, el Onboarding, el Spreadsheet import y las factories de test. Es un paso transitorio que mantiene el comportamiento de hoy, no un valor por defecto permanente: una parte posterior de GH-390 hace que la Unit sea elección del vendedor.
- `GET /api/products` y `GET /api/products/{id}` devuelven `unit`, y OpenAPI lista las siete claves. Desde la parte 9 de GH-390 también la llevan las lecturas de stock (ver "La Unit en el contrato de stock"). Desde la parte 10 de GH-390 también la llevan las Sale lines de las lecturas de Sales (ver "La Unit en las Sale lines leídas"). El Catalog, el Pinned catalog, la lista de Archived, el Panel y Analysis todavía no la llevan.
- La creación no acepta `unit`. Si un cliente lo manda, la ruta lo trata como a cualquier otro campo que no conoce, y el Product nuevo queda en `gram`.
- Todavía no hay una ruta que fije una Unit distinta de `gram` ni un bloqueo de la Unit. Los tests de las partes 4 y 5 crean Products en `unit` y en `kilogram` con un helper que existe solo en los tests, que usa el alta propia del adaptador de products para un solo Business y pasa la Unit de forma explícita. La parte posterior de GH-390 que agrega la ruta de la Unit y su bloqueo reemplaza ese helper por la ruta, lo borra y prueba el bloqueo.

## Helpers de un campo de cantidad (front)

Desde la parte 11 de GH-390, acotada por la decisión 2 del humano a los helpers puros, sin componente ni pantalla. Es solo front: el chequeo contra la Unit en el servidor existe desde las partes 4 y 5 y no cambia. Ningún archivo bajo `web/src/screens` ni `web/src/components` los importa todavía; los conecta #1517.

- **`parseQuantityInput(text, unit)`** (`web/src/format/quantity.ts`) es el único parse de una cantidad tipeada. Conserva lo tipeado y nunca redondea. Una coma o un punto se leen como la marca decimal (el punto siempre es decimal, nunca miles). Todo dígito tipeado más allá de los decimales de la Unit, un cero final incluido, da `too_many_decimals`: "1.250" son tres decimales en toda Unit, 2,5 se rechaza en `unit` y 1,25 en `kilogram` da el valor 125 centésimos. Un 0 o un -0 dan `zero`, para que un paso pueda arrancar desde ahí; las letras, "1.2.3" o una cifra que no es un entero seguro en centésimos dan `invalid`; un campo vacío da `empty`. Las versiones viejas de `parseQuantityInput`, `QuantityParse` y `formatQuantityInput` de `domain/stockUnit.ts` se borraron; `hundredthsOfWire`, `Hundredths`, `ONE_UNIT`, `quantityFromHundredths`, `gramsToHundredths` y `STOCK_UNIT` siguen.
- **`inputModeFor(unit)`** no cambia: `numeric` para unit, milliliter y centimeter, y `decimal` para las demás.
- **La cifra**: una sola función de cifra (coma decimal, solo sus propios decimales, sin cero final) arma tanto `formatQuantity`, con su punto de miles ("1.250,5 kg"), como `formatQuantityFigure(h)`, la cifra sin abreviatura y sin punto de miles para un campo ("1250,5"): las dos difieren solo en el punto de miles. La cifra del campo nunca se agrupa porque el campo lee un punto como decimal, y toda cifra que un campo muestra tiene que ser una que acepta de vuelta.
- **`quantityToWire(h)`** arma el texto que va a la API: punto decimal, sin agrupación, solo con sus propios decimales y con aritmética entera (115 → "1.15", -435 → "-4.35", 125050 → "1250.5", 300 → "3"). `hundredthsOfWire` sigue siendo la única conversión de un número de la API a centésimos, y las dos van y vuelven sin cambiar un byte.
- **`stepQuantity(parse, floor)`** (`web/src/domain/stepQuantity.ts`): cada paso suma o resta exactamente una unidad entera (100 centésimos) para toda Unit y conserva los decimales (1,25 → 2,25); nunca redondea. Un campo vacío o en cero da el paso desde 0 (+ da 1). `floor` es `zero` (el formulario no admite nada bajo 0) o `none` (admite negativos, como un Adjustment). Con `zero`, − queda desactivado cuando un paso más pasaría bajo 0 (0,5 no puede bajar), nunca se recorta; con `none`, cruza el 0 (0,5 − 1 da -0,5). Un texto `invalid`, con decimales de más o negativo bajo `zero` no da ningún paso. `StockOrigin` se borró: el piso lo pasa cada formulario.
- **`quantityRefusal(parse, unit, floor)`** (`web/src/copy/readers/quantityRefusal.ts`) da un solo texto por campo, o ninguno, sin palabras propias: con decimales de más, el rechazo por Unit de `copy/units.ts` ("Units take whole numbers only.", "Grams allow up to 2 decimals."), que gana siempre; con cualquier otra cosa que el formulario no puede usar (vacío, cero, letras, un negativo bajo `zero`), "Enter a quantity above 0." con piso `zero` o "Enter a quantity other than 0." con piso `none`. Las dos claves (`products:quantityRefusal.aboveZero` y `products:quantityRefusal.otherThanZero`) viven en el Copy module, en inglés y en el Test locale. El lector está en `front-exclude.json` hasta que #1517 lo conecte (D-62e6dc23).
- **Borrado**: `components/QuantityStepper.tsx`, su test y sus reglas `.cantidad-stepper` de CSS, que ninguna pantalla montaba, y `api/stockOrigin.test.ts`, que solo fijaba `StockOrigin`.
- **Sin cambios**: `parseGrams`, `parseSignedGrams`, `formatGrams` y `formatGramsInput` siguen donde están; los formularios los dejan con #1517, #1515 y #1516.

## Planificado: QuantityField (#1517, #1515, #1516; todavía no en el código)

Lo decidieron el PRD de la parte 11 de GH-390 y sus aclaraciones; lo parten las decisiones del humano. El `QuantityField` y las líneas de New sale llegan con #1517, la Stock entry y el paso Opening stock del Onboarding con #1515, y las líneas de retiro, el umbral y el borrado de `formatGramsInput` con #1516; #1515 y #1516 esperan a #1517. Conectan los helpers de arriba. Sigue el Design 1: A del dueño.

### El componente

- Un solo `QuantityField`: un campo tipeable entre − y +, con la abreviatura de la Unit del Product como sufijo.
- El `inputmode` sale solo de `inputModeFor(unit)`.
- Letra de 16, `autocomplete=off`, objetivos de 44 px y `enterkeyhint` en todos lados salvo en las líneas de New sale.
- Los botones − y + conservan sus nombres accesibles. El nombre accesible del campo es "Quantity of {product} in {unitPluralLower}".
- Conserva lo tipeado tal cual y nunca redondea.
- La cifra que el propio campo escribe (al abrir una cantidad guardada o después de un paso) es `formatQuantityFigure`: coma decimal, solo sus propios decimales y sin separador de miles ("1250", "1250,5", nunca "1.250").
- Donde una cantidad solo se muestra (fuera del campo), sigue `formatQuantity` con su punto de miles: "1.250 kg".

### Dónde se usa

- Las líneas de New sale (la situación principal: ante un conflicto, gana New sale), en #1517.
- La Stock entry, incluido el paso Opening stock del Onboarding, con la etiqueta {unitPlural} y la consigna "Tell us how many {unitPluralLower} you have right now.", en #1515.
- Las líneas de un Stock withdrawal ("Take from stock"), en #1516.
- El Low-stock threshold, en #1516: usa el mismo parse, los mismos rechazos y la misma cifra sin separador de miles, sin stepper. Conserva su etiqueta visible "Warn below", con la abreviatura de la Unit como sufijo; su nombre accesible empieza con esa etiqueta y nunca dice "Quantity of", porque es un límite y no una cantidad del Product.

### Pasos con − y +

- Siguen a `stepQuantity`: exactamente 1, conservando los decimales, para toda Unit. Un campo vacío da el paso como si fuera 0 (+ da 1), pero un vacío no se guarda como 0.
- − se frena en el valor más bajo que su formulario ya acepta: 0 en todos lados, salvo una Stock entry de origen Adjustment, que puede ser negativa (piso `none`). En su límite − queda desactivado y conserva su nombre accesible.
- Si una cantidad vacía o en cero es válida lo sigue decidiendo cada formulario; el campo no lo cambia.
- La Stock entry registra un Adjustment negativo como un número negativo en este mismo campo.

### Rechazo

- Se muestra al salir del campo o al guardar, nunca mientras se tipea.
- Va bajo el campo, con el Attention icon. Un campo muestra un solo texto a la vez, el de `quantityRefusal`, y el texto nunca repite lo tipeado.
- Warn below sigue lo que el umbral ya admite hoy: "Enter a quantity above 0." si solo admite más de 0; si admite 0, #1516 agrega "Enter a quantity of 0 or more." al Copy module, que la parte 11 no creó. Esta parte no cambia esa regla.
- Reemplazan en estos cuatro campos a los textos que nombraban gramos ("Enter the grams: comma, up to two decimals" en New sale, "Check the grams entered" en los demás), también para un Business en `gram`.
- Desaparece apenas el valor vuelve a ser aceptable: al editarlo, al moverlo con −/+ o al cambiar a un Product cuya Unit lo admite.
- Guardar o registrar sigue tocable. Con algún campo rechazado no se envía nada, los rechazos quedan en pantalla y el foco va al primer campo rechazado. No hay mensaje de resumen.
- Una línea rechazada bloquea toda su Sale; lo mismo vale para la Stock entry, el retiro y el umbral.
- El tope que el front aplica antes de enviar en estos formularios es la regla de la Unit del Product de cada campo, nunca el tope de dos decimales de `parseGrams`.
- Un `quantity.too_many_decimals` que igual llegue del servidor se sigue mostrando como hoy.

### Sin Product, cambio de Product y cantidades guardadas

- No se muestra ningún campo de cantidad hasta que se elige un Product, así que nunca hay un campo sin Unit ni con gram por defecto.
- Si el Product cambia a uno de otra Unit, la cifra tipeada se conserva, cambian el sufijo y el teclado, y la regla de decimales se vuelve a chequear.
- Una cantidad guardada abre con su cifra sin separador de miles y solo con sus propios decimales (1,25 · 3 · 250 · 1250), con la abreviatura como sufijo y sin gramos salvo que la Unit sea gram.
- Una cifra guardada con más decimales de los que su Unit admite ahora abre sin redondear y se rechaza al salir o al guardar.
- Un umbral que nunca se fijó abre vacío, no en 0.

### Limpieza y controles

- Cada una de esas partes saca `formatGrams`, `formatGramsInput` y `parseGrams` de sus formularios y no agrega ningún uso nuevo de ellos; fuera de esos formularios sus usos solo pueden quedar o bajar. `formatGramsInput` se borra con #1516 si queda sin uso.
- `formatGrams` lo siguen usando unas 25 pantallas que solo muestran cantidades. Cada parte de GH-390 dueña de una de esas pantallas pasa sus usos a `formatQuantity` / `formatQuantityByUnit`: #1378 (la lista de Products y la sección de stock de la página de un Product), #1376 ("All entries" y el detalle de un retiro), #1377 (la sección del umbral, la línea resumen de stock y la línea de Stock bajo de Home), #1394 (el detalle de una Sale), #1391 (las tarjetas de Sales), #1438 (la cantidad regalada de Home Week y Month y de Analysis) y la parte posterior de GH-390 de Sold, "and N g without cost" y Margin.
- Borrar `formatGrams` es limpieza sobre la que no construye ninguna parte posterior, así que bloquea solo la última parte de la cadena y queda fuera del camino crítico (D-61b9b2a6). Lo borra la última parte de GH-390, cuando ninguna pantalla lo use; si esa parte no cubre Sold, "and N g without cost" y Margin, un issue de seguimiento enlazado desde GH-390.
- El Mobile check suma un WalkState por el rechazo bajo cada formulario (New sale, Stock entry y retiro) en `web/src/mobile-standard/states*.ts` con la parte que lo conecta, sin infractores nuevos.
- Los localizadores y afirmaciones de e2e que dependían del stepper anterior, del texto armado por los helpers de gramos o de los textos de rechazo viejos se migran en la misma tarea que los cambia, sin volver a poner nada (D-69509906).
- La Design capture de cada formulario y del umbral, adjunta al PR como evidencia y nunca como paso del Gate, compara contra el dibujo los rechazos bajo el campo, el stepper con su sufijo y la cifra dentro del campo. Ya se sabe que ningún dibujo muestra el rechazo, que el stepper del Opening stock reemplaza el campo simple dibujado y que el campo de edición del umbral no tiene dibujo. Donde el dibujo calla manda esta definición; una diferencia que el dueño leería o haría distinto en el teléfono se le eleva como departure.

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
- **Pantalla**: no cambia nada que se vea mientras todo Product esté en `gram`. Un rechazo que llega del servidor se ve como el front ya muestra `quantity.too_many_decimals` ("Check the details and try again.").
  - En el formulario de retiro ("Take from stock") el rechazo del servidor es un solo mensaje del formulario, sin marcar ninguna línea ni pintar ningún campo, y el formulario queda abierto con todo lo tipeado, igual que en una Sale o una Stock entry. El código viejo `stock.withdrawal_grams_too_precise` y su texto "Grams allow up to two decimals" están retirados desde #1451: el formulario no tiene ninguna rama para ellos.
  - El front todavía frena antes de enviar, con `parseGrams`, una cantidad de más de dos decimales en cualquier línea, sea cual sea la Unit, y muestra su mensaje de cantidad inválida de siempre; así, un retiro de 2,555 de un Product en `gram` nunca llega al servidor desde el formulario, y el rechazo del servidor solo lo ve quien llama a la API sin pasar por él. Llevar ese tope a la Unit de cada campo, con `parseQuantityInput` y `quantityRefusal`, es de #1517, #1515 y #1516 (ver "Planificado: QuantityField").
  - El campo de cantidad de cada línea de retiro conserva `inputMode="decimal"`, el teclado que ya corresponde a `gram`, hasta que #1516 lo tome de `inputModeFor(unit)`.

## La Unit en el contrato de stock

Desde la parte 9 de GH-390 (decisión 2 del humano: solo el backend y los tipos de la API del front). Es aditivo: agrega campos y no saca ninguno.

- **Qué la lleva**: cada Stock entry (`EntryOut`: alta, lectura y edición de `/api/stock/entries`, y las entradas de `GET /stock`), cada fila de los movimientos de un Product (`GET /api/products/{product_id}/movements`, entradas y retiros, todos en la Unit de ese Product), el stock por Product (`ProductStockOut`, en `GET /stock` y en la respuesta del `PUT` del umbral) y cada línea de un Stock withdrawal (`WithdrawalLineOut`, en `GET`, `POST` y `PUT` de `/api/stock/withdrawals`), cada una con la Unit de su propio Product.
- **Total por Unit**: `GET /stock` agrega `total_by_unit`, una lista de `{unit, quantity}` armada con `QuantityByUnit`: en el orden del enum, sin las Units en cero, los Archived products incluidos, y nunca suma cantidades de Units distintas. `total` sigue presente hasta la parte que muestre `total_by_unit`.
- **Total de un retiro**: `WithdrawalOut.total_quantity` sigue igual hasta #1376, que lo reemplaza por un total por Unit. Hasta entonces es un hueco conocido y acotado frente a "nunca se suman Units".
- **Cómo se lee la Unit**: solo por `require_units(catalog, ids)` en `app/stock/application/variety_use.py`, una sola llamada a `VarietyCatalog.units` por pedido, sobre los Products que ya están en la respuesta, mediante el puerto construido para un solo Business. Si falta la Unit de algún id, lanza `UnitMissing` (`app/stock/application/errors.py`), sin código, que termina en el 500 de siempre: nunca se supone `gram`.
- **Sin cambios**: ninguna ruta, entrada ni alcance nuevos; otro Business sigue respondiendo 404. Para un Product en `gram` la respuesta es la de antes más el campo `unit`.
- **Front**: en `web/src/api/stock.ts`, `StockEntry` y `VarietyStock` ya llevan `unit: Unit` obligatoria, y sus lectores rechazan una cantidad ilegible como `UnreadableAnswer`; `WithdrawalLine.unit` y `StockView.total_by_unit` siguen opcionales solo hasta que #1376 y #1377 los usen en pantalla, y cada una de esas partes saca el `?` de lo que conecta. Ningún código lee una Unit ausente como `gram`. `contract.json`, los fixtures de movimientos y de retiro y el snapshot de OpenAPI siguen al contrato.

## Planificado: la Unit en las pantallas de stock (#1378, #1376, #1377; todavía no en el código salvo lo que dice "La línea de agotado y los miles por Unit")

Es de solo lectura: muestra la Unit que cada Product ya tiene; nadie la elige ni la cambia acá. Cuando se entregue, donde stock.md dice "gramos" en una de estas pantallas se va a leer "la cantidad en la Unit del Product". Reparto: la lista de Products y la sección de stock de la página de un Product, en #1378 (la parte 2 ya entregó la línea de agotado de la lista de Products y la regla única de miles; la parte 3 pasa las cifras de esas pantallas a la Unit de su Product, la de la fila de agotado de la lista incluida; la página de un Product no recibe línea de agotado, por la decisión de diseño 1 del humano: A); "All entries" y los retiros, en #1376; el umbral, la línea resumen de stock, la línea de Stock bajo de Home, la línea de agotado de Home y la `unit` del Panel, en #1377.

- **Pantallas**: la lista de Products, la sección de stock de la página de un Product (las filas de "Stock and entries" incluidas), "All entries", el detalle de un Stock withdrawal y sus datos, la sección del Low-stock threshold ("Low stock warning"), la línea resumen de stock y la línea de Stock bajo de Home.
- **Texto de una cantidad**: lo arma solo `formatQuantity(h, unit)` en el front (por `quantityText` o `checkedQuantityText` para una cantidad de la API, y `_quantity` del dominio del Catalog en el backend). La abreviatura de cada Unit sale de una sola clave de copy por Unit, nunca de un literal. Una línea con varias Units la arma solo `formatQuantityByUnit`.
- **Mismo Product, misma Unit**: el Stock, las Stock entries, las líneas de retiro y el umbral de un Product se muestran todos en su Unit.
- **Líneas que cubren varios Products**: con Products de Units distintas, una cifra por Unit, en el orden en que las devuelve el servidor, que es el mismo en cada visita; nunca se suman cantidades de Units distintas. Un Business con una sola Unit ve una sola cifra, como hoy. La línea de Stock bajo de Home nombra cada Product con su propia cantidad en su propia Unit, sin sumar nada. No se crea ninguna línea resumen nueva, y el total de todo el Stock que responde la API sigue sin mostrarse.
- **Retiros**: cada línea muestra su cantidad en la Unit de su Product, y su parte pendiente ("and N … without cost") usa esa misma Unit. No se agrega ningún total nuevo; un total que ya se mostraba (la confirmación de eliminación incluida) pasa a ser una cifra por Unit.
- **Líneas que nombran gramos con palabras** ("You are warned below …", "It has … today", las confirmaciones de eliminación de una Stock entry y de un retiro, y el texto del rechazo `quantity.too_many_decimals` bajo el campo de cantidad de la Stock entry y del Low-stock threshold, hoy "Check the grams entered"): toda cifra va por `formatQuantity`; para un Product en `gram` el texto queda exactamente como hoy, y para cualquier otra Unit se usa una sola clave de copy neutra que no nombra ninguna Unit con palabras y nunca repite lo tipeado. El front elige la clave por la Unit del Product del campo (en una edición, el Product en el que quedaría la entrada), nunca por el `detail` de la API. En el Bulk minimum de la Price entry el texto queda como hoy; en el retiro el rechazo ya es el compartido `quantity.too_many_decimals` desde #1340 (ver "Chequeo contra la Unit del Product"), y la redacción que nombra el límite de la Unit llega con esta misma parte. La línea de agotado ("No grams since dd/mm") ya sigue esta regla en la lista de Products, con "Out" / "Out since dd/mm" para cualquier otra Unit (decisión B del humano); en Home la toma #1377, y la página de un Product no la muestra.
- **Campos de cantidad**: el teclado sale de `inputModeFor(unit)`, también en las líneas del retiro. Un campo que ya nombraba una unidad (un sufijo o una etiqueta "g") nombra la Unit del Product; uno que no nombraba ninguna no recibe una etiqueta nueva. Los campos donde se tipea una cantidad los conectan #1517, #1515 y #1516 (`QuantityField`, sufijo con la abreviatura de la Unit y cifra sin separador de miles dentro del campo); los rechazos bajo esos campos los escriben los textos por Unit de `copy/units.ts` y los textos neutros de cantidad inválida, mediante `quantityRefusal`.
- **Archived products**: su página de solo lectura, sus Stock entries y sus líneas de retiro pasadas muestran la Unit igual que un Product activo; su página tampoco muestra línea de agotado.
- **Days left**: cuenta días, no cantidad, así que no cambia.
- **Un Business en `gram`** (todos los que existen hoy) lee exactamente el mismo texto que antes, carácter por carácter. Los localizadores de e2e que dependían de un texto de cantidad cambiado se migran en la misma tarea y ningún elemento se vuelve a poner, visible u oculto, para satisfacerlos (D-69509906).
- **Antes de construir**: el detalle de un retiro con líneas de dos Units, las dos confirmaciones de eliminación y el texto neutro de las demás líneas no tienen dibujo aprobado; cada uno pasa por el dueño antes de construirse (regla de dirección de diseño del 2026-12-03). La línea de agotado ya no está en esta lista: su texto lo decidió el humano (decisión B) y su lugar también (decisión de diseño 1: A, solo en la lista de Products). La redacción de precio y costo por gramo ("x g") es de precios y la toma otra parte de GH-390.

## La Unit en las Sale lines leídas

Desde la parte 10 de GH-390, las lecturas de Sales llevan la Unit de cada Sale line. Esa parte fue solo backend. Desde #1395 el texto del Sale bill escribe cada línea en su Unit (`sale-bill.md`), desde #1391 la tarjeta de la lista de Sales también (más abajo) y desde GH-1394 el detalle de una Sale (`sale-detail.md`).

- **Backend**: las lecturas de Sales que devuelven Sale lines (la lista, el detalle y el `bill` del detalle) llevan el `unit` de cada línea, que es la Unit actual de su Product, leída del mismo join con el Product que ya trae su nombre, filtrado por Business y sin consulta nueva. El campo de la API dice `unit`; las columnas siguen siendo `variety_id`. La Unit no se guarda en la Sale line y es obligatoria, sin valor por defecto, en todo schema de Sale line; la lista y el detalle comparten el mismo fragmento de línea (`SaleLineDetailOut` es `SaleLineOut` más `cost`). El `unit_price` de una línea mayorista ya es el precio por una unidad de su Unit, así que ninguna pantalla lo convierte.
- **Total por Unit**: el detalle agrega `total_quantity_by_unit`, una lista `[{unit, quantity}]` armada con `QuantityByUnit` en el caso de uso (ítems en el orden del enum, totales en cero descartados); nunca se suman Units distintas. `total_quantity` no se toca: lo lee la confirmación de borrado, y GH-1394 no lo retiró. La API conserva ese campo, que suma cantidades de Products distintos, hasta una parte posterior de GH-390.
- **Archived products**: sus líneas llevan su Unit como cualquier otra.
- **La cuenta del Customer no cambia**: no devuelve líneas ni cantidades.
- **Front**: los tipos de la API (`web/src/api/sales.ts`) y las fixtures tipadas llevan los campos nuevos. No hay un helper `formatApiQuantity`: el Sale bill (#1395), el detalle de una Sale (GH-1394, `SaleDetailCard`) y la tarjeta de la lista de Sales (#1391, `SaleCard`) leen la cantidad de la API como centésimos enteros con `hundredthsOfWire` (`web/src/domain/stockUnit.ts`), sin pasar por un float, y la escriben con `formatQuantity(h, unit)` de `web/src/format/quantity.ts`. En el Sale bill una cantidad ilegible lanza un error; en el detalle la línea no dibuja la cantidad ni la "×" y conserva el resto. En ningún caso se escribe una cifra de reemplazo. En el detalle, `unit` es obligatoria en el tipo de la línea (`SaleDetailCardLine`).
- **Para las partes de pantalla**: la cantidad y su Unit se escriben solo con `formatQuantity` (espacio duro entre cifra y abreviatura, abreviatura de la única clave de copy por Unit), una sola pieza que nunca se parte en el teléfono; cuando no entra junto al nombre del Product, el nombre pasa completo a una segunda línea y nunca se corta (decisión del dueño, Design 1: A). El detalle de una Sale (GH-1394) cumple la primera mitad: la cantidad con su unidad, el precio y el total nunca se parten ni se achican. Pero todavía corta con puntos suspensivos el nombre del Product en un teléfono angosto. Es un hueco conocido que queda en "Pendiente" de `sale-detail.md`. Desde #1395 el sufijo del precio mayorista del Sale bill es la abreviatura de la Unit de la línea, de esa misma clave por Unit, y el grupo `saleBill` del Copy module ya no tiene una entrada de unidad.
- **Sin excepción para `gram`**: una cantidad de línea en `gram` también lleva su abreviatura ("5 g"). Donde una pantalla de Sales escribía hasta ahora el número suelto, como la tarjeta de la lista ("× 5"), pasa a escribirlo con " g": dejar a `gram` sin abreviatura fijaría una Unit en el código (Assume nothing) y armaría la cadena fuera de `formatQuantity`. Es la respuesta del PM al Tech Lead en #1391, y vale igual para GH-1394 y #1395. En el detalle de una Sale es la decisión 1 del dueño en GH-1394: toda línea muestra la abreviatura de su Unit, las de gramos también ("10 g ×").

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
- **e2e**: ningún localizador de e2e dependía del texto de cantidad de la tarjeta, así que no hubo nada que migrar ni se volvió a poner ningún elemento (D-69509906). Un test nuevo de `web/e2e/ventasPhone.spec.ts` comprueba, a 320 y a 246 px, que un nombre de 60 caracteres se lee entero, sin puntos suspensivos ni desborde oculto y dentro de su caja, que la cantidad ocupa una sola pieza y que la página no se desplaza de costado. Lo comprueba con una línea en `gram`, porque la API todavía no deja crear un Product en otra Unit; la cadena en kilogramos la prueba Testing Library. `format/quantity.ts` no tenía entrada en `web/scripts/docs/front-exclude.json`, así que no hubo nada que sacar (D-62e6dc23).
- **Límite conocido**: la línea muestra la Unit actual de su Product, como se decidió en la parte 10. Si la Unit de un Product cambia más adelante, las líneas viejas muestran la nueva; hoy ninguna pantalla deja cambiar una Unit.
- **Dibujo**: la tarjeta sigue al dibujo aprobado en escribir la Unit junto a la cantidad, y se aparta de él solo donde el invariante 3 prohíbe sumar cantidades entre Products. Ningún dibujo muestra el caso del nombre largo; su única fuente es la decisión Design 1: A del dueño. La revisión final se hizo sobre el código, sin captura, así que la comparación visual quedó sin verificar.

## Hueco conocido: la Bulk basis suma Units distintas

- Hoy la Bulk basis de una Sale suma las cantidades de todas las líneas que califican, en el servidor y en la vista previa de New sale, sin mirar su Unit: 1 kg de un Product más 3 unidades de otro cuentan 4 para un Bulk minimum.
- No pasa en la práctica mientras todo Product esté en `gram`; aparece solo cuando se pueda elegir otra Unit.
- La regla ya está decidida, porque las cifras de varios Products nunca suman Units distintas (glosario, Stock; invariante 3 de GH-390): la Bulk basis de una línea va a contar solo las líneas en la misma Unit que esa línea.
- Ni la parte 11 ni el `QuantityField` la cambian. La corrige la parte posterior de GH-390 que deja elegir una Unit, o la de precios, a más tardar junto con la elección de Unit, y cambia el servidor y la vista previa juntos. La definición de Bulk basis del glosario cambia cuando esa parte salga.
- Los totales de vendido y regalado de New sale (`NuevaVenta.tsx`) también suman cantidades entre Units con `formatGrams`; pasan a listas por Unit con la parte que conecta las líneas de New sale, antes de que se pueda elegir una Unit.

## La cantidad regalada por Unit en resultados

Desde la parte 6 de GH-390, acotada por la decisión 2 del humano: es solo el cálculo en el backend. En esa parte `GET /panel` y `GET /analysis` respondieron exactamente lo mismo que antes, el snapshot de OpenAPI y `contract.json` no cambiaron, y ninguna pantalla, texto, fixture ni e2e cambió. Desde la parte 2 de GH-1472, por la decisión del dueño del 2026-12-13, `periods.week` y `periods.month` de `GET /panel` ya no llevan `quantity_gifted` sino `gift_cost`, el costo de los Gifts en plata, y Home Week y Month muestran ese costo, "$ 0" en un período sin Gifts (results.md). Un Business en `gram` sigue viendo en Analysis la cantidad regalada igual que antes, el "0 g" de un período sin Gifts incluido.

- **Qué cifra**: la cantidad de las líneas de Gift del período, sumada entre todos los Products, Archived products incluidos. Los Stock withdrawals y los Adjustments nunca son cantidad regalada.
- **Un solo acumulador**: `Buckets.gifted_by_day` (por día y por Product) es el único acumulador de lo regalado que cruza Products; lo llena la rama de Gift al recorrer las Sale lines. `_DayTotals.quantity_gifted` ya no existe; `_VarietyDayTotals.quantity_gifted` sigue, porque lo usan las filas por Product. `Buckets.gifted_product_ids()` da los Products con algún Gift.
- **Cómo se arma**: `totals_between(buckets, start, end)`, el mismo cálculo que comparten el Panel y Analysis (ADR-0020), pone en `PeriodTotals` el escalar `quantity_gifted_all_units` y el costo de los Gifts (`GiftCost`, armado solo por `Buckets.gift_cost`). La cifra por Unit la arma `analysis_window(buckets, start, end, units)`, que devuelve esos `totals` junto con `quantity_gifted_by_unit`; es el único que llama a `gifted_by_unit`:
  - `quantity_gifted_by_unit`, armada con `QuantityByUnit` por `gifted_by_unit`: en el orden del enum, sin las Units en cero, sin sumar nunca Units distintas, y una ventana sin Gifts da una lista vacía. Cada Gift, también uno pasado o de un Archived product, cuenta en la Unit actual de su Product, que se indexa sin ningún valor por defecto;
  - `quantity_gifted_all_units`, el escalar que suma todo lo regalado entre Products y que sigue alimentando el `quantity_gifted` de `periods.today` del Panel y de las filas de semana, las filas de mes y la cabecera del mes de `GET /analysis`. Ya no alimenta `periods.week` ni `periods.month` del Panel, que mandan `gift_cost`.
- **Dónde vive por dentro**: solo las filas de semana y de mes de Analysis y la cabecera del mes llevan `quantity_gifted_by_unit` por dentro; el Panel ya no la lleva. La cabecera del mes toma su escalar del `PeriodTotals` del mes, nunca de sumar las filas por Product, así que coincide con la fila de ese mes.
- **Cómo se lee la Unit**: por el puerto `ProductUnits` de resultados (`app/results/application/ports.py`), implementado por `SqlResultsProductUnits` (`app/products/adapters/results_units.py`) sobre `SqlProducts.units_of`, construido para un solo Business, Archived products incluidos, y conectado en `app/main.py` como `app.state.results_product_units`, igual que `line_costs`. `GET /panel` no lee ninguna Unit: `read_panel` no recibe el puerto y `/panel` no depende de `ProductUnitsDep`. Solo `analyse` llama una sola vez a `units_for(ids, port)` (`app/results/application/units_for.py`), que lee la Unit de cualquier conjunto de ids de Products: sin ids no hace ninguna lectura; con ids hace exactamente una, que no crece con la historia; si falta la Unit de algún Product lanza `UnitMissing`, sin código, y el pedido termina en el 500 de siempre. Nunca se supone `gram`.
- **Riesgo aceptado**: solo `/analysis` puede responder 500 si un Product con Gifts no tiene Unit legible, aunque todavía nadie vea la cifra por Unit; `/panel` ya no lo corre. La Unit de un Product es obligatoria, así que no debería pasar; si pasa, el vendedor cae en el error con reintento que ya existe.
- **Huecos conocidos**: `quantity_gifted_all_units` suma Units distintas y alimenta la API (el `quantity_gifted` de `periods.today` del Panel, y el de las semanas, los meses y la cabecera del mes de Analysis) hasta que #1438 lo saque de las semanas, los meses y la cabecera del mes de Analysis; el escalar de `periods.today` sigue sumando entre Units. También siguen sumando entre Products: `quantity_sold`, la cifra única `quantity` de Analysis, `WithdrawalOut.total_quantity` (#1376) y el `total` de `GET /stock` (partes de pantallas de stock). `app/search` no tiene ninguna suma de cantidades entre Products.

## Planificado: la cantidad regalada por Unit en la API y en pantalla (#1438; todavía no en el código)

Lo decidieron el dueño y el PRD de la parte 6 de GH-390, y lo entrega #1438, que depende del cálculo de arriba. Cuando se entregue, esta sección manda sobre lo que analysis.md dice de la cantidad regalada que cruza Products. Home Week y Month ya no entran: desde la parte 2 de GH-1472, por la decisión del dueño del 2026-12-13, posterior a este plan, "You gave away" de Home Week y Month muestra el costo de los Gifts en plata, y `periods.week` y `periods.month` del Panel mandan `gift_cost` en lugar de cualquier cantidad (results.md).

- **API**: `quantity_gifted` se reemplaza por `quantity_gifted_by_unit: [{unit, quantity}]` en las filas de semana, las filas de mes y la cabecera del mes de `GET /analysis`, sin un período en que la API mande los dos, con una línea `Breaking-API:` (ADR-0066). Las filas por Product de Analysis conservan su `quantity_gifted` escalar. Siguen al contrato el snapshot de OpenAPI, `contract.json`, los fakes de fetch y las fixtures.
- **Dónde se muestra**: las filas de semana y de mes de Analysis (tarjeta del teléfono y columna "You gave away" de la computadora) y la cabecera del mes de Analysis ("given away"). Las etiquetas no cambian. La cifra la escribe solo `formatQuantityByUnit`, que une las Units con " · " y nunca las reordena, y su entrada sale de `front-exclude.json`.
- **Período sin Gifts** (decisión 1 del dueño): se lee "0", un cero real sin ninguna Unit, con el formato numérico de la app. Nunca un guion ni un blanco, y la línea nunca se oculta. Ninguna Unit se escribe como literal.
- **Una cifra larga en el teléfono** (decisión 2 del dueño): primero la cifra entera baja debajo de su etiqueta; si aun así no entra, puede pasar a una segunda línea solo cortando en un " · ", nunca dentro de una cantidad como "1,5 kg". Nada se corta, se achica ni se desplaza de costado a 320 px ni a 246 px. En la computadora la celda sigue la misma regla dentro de la tabla.
- **e2e**: las afirmaciones de Analysis que esperaban "0 g" se migran en esa misma tarea, sin volver a poner ningún elemento (D-69509906). Las de Home Week y Month ya se migraron al cero de plata en la parte 2 de GH-1472.
- **Fuera**: Home Today, Home Week y Month (que muestran plata desde la parte 2 de GH-1472), la cantidad regalada de las tarjetas de Product de Analysis, Sold, las marcas "and N g without cost" y las cifras de Margin.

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
| `cost_per_gram` | `EntryOut` | La parte de GH-390 que toma la redacción de precio y costo por Unit |

El sufijo "/g" del precio unitario mayorista del Sale bill salió de esta lista con #1395: ahora sigue la Unit de cada línea.

`stock.withdrawal_grams_too_precise` salió de esta lista con #1451 (desde #1340 nada lo lanzaba). `variety_id` y todo campo de producto en el contrato quedan para la parte Product rename on the wire (ADR-0061).

## Fuera de esta parte

Todo esto queda para otras partes:

- **Unit**: chequear contra la nueva Unit los Bulk minimums y el Low-stock threshold al cambiarla, y el Bulk minimum de una Price entry nueva (#1450); elegirla en una pantalla.
- **QuantityField**: el componente y las líneas de New sale en #1517; la Stock entry y el Opening stock del Onboarding en #1515; las líneas de retiro, el umbral y el borrado de `formatGramsInput` en #1516 (ver "Planificado: QuantityField").
- **Bulk basis por Unit**: contar en la Bulk basis de una línea solo las líneas de su misma Unit, en el servidor y en la vista previa de New sale, a más tardar junto con la elección de Unit (ver "Hueco conocido: la Bulk basis suma Units distintas").
- **Borrar `formatGrams`**: lo borra la última parte de GH-390, cuando #1378, #1376, #1377, #1394, #1391, #1438 y la parte de Sold, "and N g without cost" y Margin ya sacaron sus usos; si esa parte no cubre esas últimas pantallas, un issue de seguimiento enlazado desde GH-390 (D-61b9b2a6).
- **Mostrar la Unit en pantallas de stock y resultados**:
  - las de stock, en #1378, #1376 y #1377 (la línea de agotado de la lista de Products ya está, desde la parte 2 de GH-1378; la cifra que la precede en la fila, en la parte 3);
  - la línea de agotado de Home y la Unit por fila de su línea de stock, en #1377;
  - la cantidad regalada que cruza Products en la API de Analysis y en Analysis, en #1438 (el cálculo ya existe desde la parte 6; Home Week y Month muestran plata desde la parte 2 de GH-1472);
  - Sold de Home y de Analysis, el "and N g without cost" del Profit, la cantidad regalada de las tarjetas de Product de Analysis y las cifras de Margin, en una parte posterior de GH-390;
  - la Unit en el Panel y en New sale (los campos de cantidad, con #1517; precios por Unit y totales, en una parte posterior).
- **Una línea de agotado en la página de un Product o de un Archived product**: no se agrega; su bloque de estado conserva sus tres filas (decisión de diseño 1 del humano: A).
- **La línea de Stock bajo y el aviso del umbral**: la parte 2 de GH-1378 no los cambia.
- **La marca "agotada" dibujada como pill**: no se agrega (#1276).
- **La Unit de una Sale line en pantalla**: ya la muestran el texto del Sale bill (#1395), la tarjeta de la lista de Sales (#1391) y el detalle de una Sale (GH-1394).
- **El precio de una Sale line por Unit**: en el detalle y en las tarjetas el precio sigue sin unidad; escribirlo por Unit queda para una parte posterior de GH-390.
- **Agregar líneas o cantidades a la cuenta del Customer**: no lo hace ninguna parte de Units.
- **Una Unit guardada por Sale**: la línea muestra la Unit actual de su Product; cómo se leen las líneas viejas cuando una Unit cambie lo decide la parte que deje elegir una Unit.
- **`total_quantity` del detalle de la Sale**: lo retira una parte posterior de GH-390 (GH-1394 no lo tocó).
- **La línea de varias Units y los textos de rechazo por Unit**: ya existen en el front, pero todavía nada los muestra. Los textos de rechazo los muestran los campos de cantidad desde #1517; para la cantidad regalada de Analysis, qué se lee con una línea vacía ya lo decidió el dueño (#1438).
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
- Cambios de Unit aceptados en un Product con la Unit bloqueada (Product history o archivado): 0 (TestClient).
- Ediciones con la Unit actual rechazadas en un Product con la Unit bloqueada: 0.
- Respuestas a otro Business distintas del 404 de un Product desconocido en la edición con `unit`: 0 (barrido de aislamiento).
- Rutas que aceptan una cantidad con más decimales de los que admite la Unit de su Product (Sale line, alta y edición de Stock entry, Low-stock threshold, Opening stock de un Business nuevo, alta y edición de Stock withdrawal): 0 (TestClient: 2,5 y −2,5 rechazados para `unit`, 2,5 aceptado para `kilogram`, 3 aceptado como Opening stock de `unit`; en retiros, 2,5 rechazado para `unit` al registrar y al editar, 2,5 aceptado para `kilogram`, y un retiro mixto juzgado línea por línea).
- Lecturas de Units por retiro registrado o editado: 1, sea cual sea su cantidad de líneas.
- Filas escritas después de un rechazo (Sale, Sale line, Payment, Stock entry, umbral, Sale number consumido, retiro, línea de retiro) y cambios en un retiro guardado tras una edición rechazada: 0.
- Respuestas distintas de las de antes para Products en `gram`, retiros incluidos (2,55 aceptado; 2,555 rechazado, ahora con `quantity.too_many_decimals`): 0, salvo ese código y los campos `unit` y `total_by_unit` agregados a las lecturas de stock.
- Respuestas de las lecturas de Sales distintas de las de antes para Products en `gram`, salvo los campos nuevos (`unit` en cada Sale line y `total_quantity_by_unit` en el detalle): 0.
- Formulario de retiro ante `quantity.too_many_decimals` del servidor (vitest): un solo mensaje del formulario, 0 líneas marcadas y 0 campos tipeados perdidos.
- Rutas o schemas fuera de los tests que dejan fijar `unit`: 0.
- Lecturas de Sales que devuelven Sale lines (detalle y lista) cuyas líneas no llevan `unit`: 0 (TestClient, con líneas en `gram`, `kilogram` y `unit`, y una de un Archived product).
- Lecturas de Sales cuyas líneas del `bill` no llevan `unit`: 0 (TestClient). Superficies de pantalla que muestran la Unit de una Sale line: el texto del Sale bill desde #1395, con sus métricas en `sale-bill.md` (criterios 11 a 13); la tarjeta de la lista de Sales desde #1391, y el detalle de una Sale desde GH-1394, con sus métricas en `sale-detail.md` (nada sin unidad, igual que el Sale bill, sin regresión, se lee a 320 px); la tarjeta y el detalle definen sus propias métricas.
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
- Pantallas cambiadas por la continuación de #1337: 0. Sus módulos nuevos siguen en `front-exclude.json` hasta que una parte los conecte.
- **Cantidad regalada por Unit en resultados (parte 6, solo backend)**:
  - ítems de `quantity_gifted_by_unit` que mezclan Units distintas, que traen una Unit en cero o que salen en otro orden que el del enum: 0 (tests del dominio de resultados); una ventana sin Gifts da una lista vacía; el Gift de un Archived product cuenta en su Unit actual;
  - la comparación por Unit entre el Panel y Analysis se retira: el Panel ya no lleva la cifra por Unit. En su lugar, con Gifts en dos Units, uno de un Archived product, la fila de semana, la fila de mes y la cabecera del mes de Analysis dan listas literales, en el orden del enum y sin ceros (tests del dominio);
  - lecturas de Unit por pedido: `/panel` 0, con y sin Gifts; `/analysis` 0 sin nada sacado del stock y 1 con algo sacado (Gifts incluidos), sin crecer con más semanas ni más Products (conteo exacto de sentencias, nunca un techo);
  - Products con Gifts sin Unit que `units_for` no rechaza con `UnitMissing`, o que se leen como `gram`: 0; con un puerto falso que deja afuera un id, `/analysis` responde 500 y `/panel` responde 200;
  - diferencias en las respuestas de `/panel` y `/analysis`, el snapshot de OpenAPI o `contract.json` respecto de antes: 0 al entregarse la parte 6; el escalar `quantity_gifted` de semanas, meses y cabecera de Analysis para un Business en `gram`: igual que antes. Desde la parte 2 de GH-1472 la semana y el mes de `/panel` llevan `gift_cost` en lugar de `quantity_gifted` (results.md mide ese cambio).
- **Helpers de un campo de cantidad (parte 11, solo helpers)**, medidos con vitest y búsqueda en el repositorio:
  - `inputModeFor`: `numeric` para unit, milliliter y centimeter, y `decimal` para gram, kilogram, liter y meter, sin excepciones;
  - `parseQuantityInput`: 2,5 en `unit` da `too_many_decimals`; 1,25 en `kilogram` da 125 centésimos; "1.250" en `gram` da `too_many_decimals`; 0 da `zero`; letras y "1.2.3" dan `invalid`. Casos que no coinciden: 0;
  - `stepQuantity`: + desde 1,25 da 2,25; + desde vacío da 1; 1 − 1 da 0; 0,5 con piso `zero` tiene − desactivado; 0,5 − 1 con piso `none` da -0,5; un texto `invalid` o con decimales de más no da paso. Pasos que no mueven exactamente 1, que redondean o que agregan o sacan un decimal: 0;
  - `quantityRefusal`: 2,5 en `unit` da "Units take whole numbers only."; 1,255 en `gram` da "Grams allow up to 2 decimals."; -2 con piso `zero` da "Enter a quantity above 0."; 0 con piso `none` da "Enter a quantity other than 0."; 1,25 en `kilogram` no da texto. Campos con dos textos a la vez: 0;
  - la cifra sin agrupar es igual a `formatQuantity` sin los puntos de miles ni el sufijo (125050 → "1250,5", 125 → "1,25"); `hundredthsOfWire` → `quantityToWire` va y vuelve sin cambiar un byte para 1.15, 4.35, 0.29, 1.01, 1.1, 0.07, -4.35 y 1250.5; 1.005 lo rechaza `hundredthsOfWire`;
  - archivos bajo `web/src/screens` o `web/src/components` que importan los helpers nuevos: 0; pantallas, textos visibles o localizadores de e2e cambiados: 0.
- **QuantityField (#1517, #1515, #1516)**, medido con Testing Library, e2e y búsqueda en el repositorio cuando salgan:
  - criterio 1: una cantidad de línea de New sale llega a 3 desde vacío con 3 toques de + y a 1,25 con 4 teclas; el e2e de registrar una Sale en el teléfono sigue pasando sin pasos de más;
  - criterio 2: pedidos enviados desde los cuatro formularios con una cantidad que su Unit no admite (2,5 en `unit`): 0, con el rechazo bajo el campo y lo tipeado conservado; 1,25 en `kilogram` se envía sin cambios;
  - criterio 3: formularios cuyo texto de rechazo, abreviatura o `inputmode` no siguen la Unit del Product del campo: 0; `inputMode` fijado fuera de `inputModeFor(unit)`: 0;
  - criterio 4: usos de `formatGrams`, `formatGramsInput` o `parseGrams` en los cuatro formularios: 0; usos nuevos de esos helpers en cualquier otro lugar: 0;
  - textos de rechazo en estos cuatro campos que nombran una Unit con palabras fuera del rechazo por decimales de `copy/units.ts`: 0; un número con decimales de más muestra el texto de la Unit y no el neutro;
  - − por debajo de 0 fuera de un Adjustment: 0; cifras de 1000 o más escritas por el campo con separador de miles: 0; cifras que el campo escribe y que él mismo rechaza al salir: 0;
  - rechazos que aparecen mientras se tipea: 0; campos de cantidad visibles sin Product elegido: 0;
  - WalkStates del rechazo en el Mobile check: 3 (New sale, Stock entry, retiro); infractores nuevos: 0;
  - entradas de `copy/units.ts` y de `quantityRefusal` en `front-exclude.json` una vez conectados: 0; elementos vueltos a poner para un localizador de e2e: 0;
  - cambios en la Bulk basis del servidor o de la vista previa de New sale: 0.
- **Borrado de `formatGrams` (última parte de GH-390)**: usos de `formatGrams` en el repositorio: 0 cuando sale la última parte de pantallas; hasta entonces, cada parte dueña de una pantalla deja en 0 los usos de sus propias pantallas.
- **La línea de agotado y los miles por Unit (GH-1378 parte 2)**, medidas con vitest:
  - criterio 1, paridad de gramos: valores de la lista (0, 0.5, 2.5, 3.5, 12, 999, 1000, 1200, 1250, 9999, 10000, 12000, 1234567, -0.5, -1200) en que `formatQuantity(hundredthsOfWire(x)!, 'gram')` difiere de `formatGrams(x)`: 0 (`format/quantity.parity.test.ts`);
  - criterio 1, Home y Products: `InicioPanel.test.tsx` sigue leyendo "No grams since dd/mm" y `Variedades.test.tsx` sigue leyendo "0 g · No grams since 01/10", sin cambios; diferencias de texto o de cifra en las pantallas de un Business en `gram` (Products, página de un Product, Home): 0;
  - criterio 2, la matriz de `soldOutWordingFor` y `detailFor` para `gram`, `kilogram` y `unit`, con fecha y sin fecha (`stock/detail.switch.test.tsx`): casos fuera de lo esperado ("No grams" / "No grams since dd/mm" para `gram`; "Out" / "Out since dd/mm" para las demás): 0;
  - criterio 2, palabras de otra Unit ("grams", "g") en la línea de agotado de un Product que no está en `gram`, en la lista de Products: 0. La cifra que precede a la línea en la fila (hoy `formatGrams`) se mide en la parte 3 de GH-1378: "g" en una fila de un Product que no está en `gram`: 0 cuando salga esa parte;
  - criterio 2, líneas de agotado agregadas a la página de un Product o de un Archived product, en cualquier Unit: 0; su bloque de estado sigue con tres filas (decisión de diseño 1 del humano: A);
  - criterio 3, cifras con punto de miles escritas a mano en `format/quantity.test.ts` o en una pantalla: 0; lugares que deciden la agrupación de miles de una cantidad fuera de `withThousands`: 0;
  - criterio 3, caminos de render bajo `web/src/screens` que lanzan por una cifra de la API: 0; cantidades ilegibles que no se rechazan en `web/src/api/stock.ts` como `UnreadableAnswer`: 0 (`api/stock.test.ts`);
  - lecturas de una Unit faltante como `gram` (`?? 'gram'`): 0 (búsqueda en el repositorio);
  - líneas de agotado elegidas por un texto de la API, o fuera de `soldOutWordingFor`: 0;
  - archivos de `QUANTITY_FILES` que importan `formatGrams` o `formatQuantity` de `format/money.ts`: 0 (test de arquitectura);
  - localizadores de e2e satisfechos volviendo a poner un texto viejo: 0 (D-69509906).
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
- Cambios visibles para el vendedor (texto de pantalla, catálogo, cifras): 0, salvo tres. El texto del Sale bill desde #1395, que para un Business en `gram` solo cambia un espacio por uno no separable. La tarjeta de la lista de Sales desde #1391, que suma la abreviatura a la cantidad. Y el detalle de una Sale desde GH-1394, que agrega la abreviatura de la Unit a la cantidad de cada línea, " g" incluida (decisión 1 del dueño). Los cambios de los campos de cantidad (el `QuantityField`, su nombre accesible, la etiqueta y la consigna del Opening stock, la cifra sin separador de miles dentro del campo, el rechazo por Unit, que para `gram` dirá "Grams allow up to 2 decimals.", y los textos neutros de cantidad inválida) llegan con #1517, #1515 y #1516. Las métricas de pantalla de la Unit las miden #1378, #1376, #1377, #1438 y #1391. Son los criterios 1 a 4 del PRD de la parte 9:
  - cantidades de un Product en `kilogram` o `unit` que muestran "g" o "grams": 0;
  - un Business en `gram` ve todo igual que hoy;
  - textos de cantidad armados fuera de `formatQuantity` (o de `formatQuantityFigure`, su variante sin agrupación de miles para la cifra dentro del campo, en el mismo módulo): 0;
  - `inputMode` fuera de `inputModeFor(unit)`: 0.
