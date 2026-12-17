## Jobs

- **Cuando** agrego un Product a una Sale que registro en el teléfono, **quiero** fijar su cantidad en la Unit propia de ese Product, tocando − / + o tipeando (1,25 kg, 3 u, 250 ml), **para** que la cantidad quede bien a la primera y la Sale siga llevando menos de un minuto. (Parte 3 de GH-1517: construye el control compartido `QuantityField` y su hook `useDeferredBlur` sin montarlos. Sirve a "Assume nothing", porque la Unit y sus decimales salen siempre del Product y un Product sin Unit da un campo de solo lectura, nunca gramos).
- **Cuando** entrego un pedido y lo registro en el teléfono, **quiero** tipear o mover la cantidad de cada línea en la Unit propia de su Product (unidades, kg, litros, gramos…) y ver el Stock que queda en esa misma Unit, **para** que el total salga de una cantidad en la que el Product de verdad se puede vender y nunca leer gramos en algo que no vendo por gramo. (Parte 4 de GH-1517, GH-1527 parte 2: monta el `QuantityField` en la fila de línea de la Sheet de New sale y pasa la pista de stock a la Unit del Product. Afina el primer trabajo del BRIEF, "una venta se registra desde el teléfono en menos de un minuto", y no agrega pasos. Sirve a "Assume nothing". Ninguna vendedora lo ve hasta el flip de GH-496, porque la Sheet de New sale no tiene ruta). Criterios de éxito propios:
  1. Una cantidad que la Unit no admite (2,5 en `unit`), un 0 o un campo vacío nunca llegan al total, y Save y Collect quedan bloqueados. Mientras se tipea, la fila muestra solo la marca No price; al salir del campo, exactamente una oración de rechazo con el Attention icon, nunca dos. El detalle de línea muestra la misma oración cuando la muestra la fila.
  2. Una cantidad que la Unit admite (1,25 en `kilogram`) se cotiza en el acto, y − / + la mueven de a 1.
  3. La pista de stock se lee en la abreviatura de la Unit del Product ("1,25 kg") y conserva el signo de un Stock negativo. Sin Unit, con una Unit distinta o con una respuesta de stock ilegible no hay pista, nunca una cifra en gramos supuesta, y la Sheet sigue funcionando.
  4. Una línea sin precio en la fecha de la Sale solo se puede bajar, y vuelve a ser editable en su cantidad actual cuando la fecha vuelve a un día con precio.
  5. En el teléfono, un nombre largo nunca saca el campo de la fila ni corta la cifra tipeada: el nombre se parte en todas las líneas que necesite y nunca se corta (decisión 1: A del dueño en GH-1575), y el nombre, el precio y el campo se leen en ese orden.
- **Cuando** decido qué tan poco de un Product estoy dispuesto a tener, **quiero** tipear esa cantidad en la Unit propia del Product (1,25 kg, 5 u, 12,5 g) y que la app rechace antes de guardar cualquier cantidad que esa Unit no puede expresar, **para** que el aviso de Stock bajo salte en la cantidad que quise y sepa cuándo un Product se está por terminar. (Parte 2 de GH-1614: monta el `QuantityInput` en el formulario del Low-stock threshold. Es el job de stock del BRIEF; vale para todo Business y las siete Units, y los gramos son un caso más, nunca el valor por defecto: Assume nothing). Criterios de éxito propios:
  1. Una cantidad tipeada en la Unit del Product se guarda exacta: 1,25 en `kilogram` manda 1.25, 12,5 en `gram` manda 12.5, 0,07 manda 0.07 y 1250 manda 1250.
  2. Un campo vacío, un 0 o una cantidad con más decimales de los que admite la Unit (2,5 en `unit`) se rechaza en el campo, en palabras claras, y no se manda nada. Vacío y 0 dicen "Enter a quantity above 0.". Nunca se muestra un mensaje genérico o equivocado; que nunca haya silencio no se promete (riesgo aceptado por el PM, más abajo).
  3. Un solo mensaje por vez: "Check the threshold entered" aparece solo cuando el servidor rechaza el umbral en sí; salir del campo sin cambiar nada lo conserva y tipear lo borra.
  4. El campo entra a 320 px y con texto al 130 %, sin scroll lateral (Phone first).
  5. La misma cantidad escrita de otra forma (12,50 sobre un 12,5 guardado) no es un cambio, así que nunca se le pide al vendedor guardar algo que no cambió.
- **Cuando** registro Stock que entra o un conteo de cualquier Product, **quiero** tipear la cantidad en la Unit propia de ese Product, y que se chequee y se rechace ahí, **para** que el Stock que veo esté bien sin hacer conversiones de cabeza. (GH-1647: la parte 1, parte A, construye la lógica sin montarla; la vendedora lo recibe cuando la parte B la monta en el formulario de Stock entry y en el paso de stock del Onboarding. Un Product vendido por gramo es una Unit entre siete y no tiene caso especial: Assume nothing). Criterios de éxito propios:
  1. Una cantidad que la Unit no admite (decimales de más, cero, o un negativo donde el origen no lo permite) se rechaza en palabras, en el lugar propio del campo, debajo de él; nunca muestra el detalle de la API ni va al error del formulario.
  2. Mientras no se conoce la Unit del Product elegido, no se manda nada y nada cae en gram; un Product que no se encuentra se muestra como no encontrado, nunca queda cargando.
  3. La cantidad del formulario de stock nunca vuelve a pasar por un lector, una etiqueta o una redacción de costo solo de gramos; lo hace cumplir el test de arquitectura, y su lista de permisos solo puede achicarse.
  4. Un Product vendido por gramo se registra exactamente tan bien como antes, con las mismas cifras y los mismos rechazos en sus propias palabras.
- **Cuando** saco Products de mi stock sin venderlos, bajo uno de mis propios Withdrawal reasons, **quiero** tipear la cantidad de cada línea en la Unit en que se mide ese Product, **para** que lo que registro sea exactamente lo que salió, sin convertir ni adivinar, y mi Stock, mi Pending cost y mi Profit queden bien. (Parte 2 de GH-1516: monta el `QuantityField` en cada línea del formulario de retiro, "Take from stock". Afina el job de stock y el de resultados del BRIEF; no es un job nuevo. Vale para cualquier Business, cualquier Withdrawal reason y las siete Units: Assume nothing. Antes, cada línea decía "Grams N" y se leía en gramos, el vendedor convertía de cabeza para un Product en `unit` o `kilogram`, y una cantidad que la Unit no admite recién la rechazaba el servidor después de enviar, con un mensaje de gramos. Registrar un retiro sigue siendo igual de rápido: lo único nuevo que se ve es la etiqueta de la línea, el sufijo de la Unit con − / + y un rechazo más temprano). Criterios de éxito propios:
  1. La cantidad de cada línea se tipea en la Unit propia de su Product, y el campo muestra la abreviatura de esa Unit. Al salir del campo, una cantidad que la Unit no admite (2,5 en `unit`) se rechaza una sola vez, con la oración compartida de todo campo de cantidad.
  2. Un retiro nunca se manda mientras alguna línea esté rechazada o no tenga una Unit legible: al tocar guardar se chequean primero todas las líneas, antes de cualquier relectura, confirmación o pedido, y cada línea rechazada muestra su rechazo.
  3. Lo que se guarda es lo que se tipeó: 1,25 en `kilogram` se guarda como 1,25 kg y 12,5 en `gram` como 12,5 g. Nada se convierte y nunca se suponen gramos.
  4. Al editar un retiro, cada línea vuelve en su propia Unit. Cambiar el Product de una línea conserva el texto tipeado y lo chequea en el acto contra la nueva Unit.

# Quantity field

## Qué es

El **Quantity field** (`QuantityField`, en `web/src/components/`) es el único control compartido para tipear o mover con − / + la cantidad de un Product en su propia Unit. Su par sin pasos es el `QuantityInput` (parte 1 de GH-1614), para un formulario que solo tipea una cantidad: etiqueta, campo, abreviatura de la Unit al lado y rechazo debajo. Los dos son controlados de la misma forma (la pantalla guarda `text` y `checked` y recibe cada cambio por `onTextChange`) y comparten `useQuantityText`, que lee el texto, elige el teclado, arma los atributos accesibles y es dueño del blur que reformatea una cifra aceptada y chequea el campo. Las reglas de lectura, pasos, rechazos, ancho mínimo y tope de dígitos viven en quantity.md ("Helpers de un campo de cantidad (front)" y "QuantityField (front)"). Este archivo no las repite: dice dónde está montado cada control y qué decide cada lugar que lo monta.

### Nombre accesible sin Product

Desde la parte 1 de GH-1647: con un `productName` vacío, el campo del `QuantityField` tiene el nombre accesible "Quantity" (`products:quantityField.nameWithoutProduct`), sea cual sea la Unit, y no lleva ninguna palabra de Unit, porque antes de elegir un Product no hay Unit que nombrar. Con un nombre de Product, el nombre accesible no cambia ("Quantity of {product} in {unit plural}"). Así el nombre accesible nunca tiene el lugar del Product vacío. Hoy ninguna pantalla llega a este caso: las líneas de New sale siempre tienen nombre, y la primera en mostrar el campo antes de elegir un Product es la Stock entry (parte B de GH-1647). Un llamador sin Product pasa también los nombres de − y + sin lugar de Product: esos nombres son del llamador, no del campo. No cambia ningún texto visible. La clave se agrega solo a la fuente en inglés; en-XA y la baseline salen solo de sus scripts.

## Dónde está montado

- **Fila de línea de la lista de Products de la Sheet de New sale** (`web/src/screens/ventas/NuevaVentaProductos.tsx`, desde la parte 4 de GH-1517): el `QuantityField`. Reemplaza al grupo hecho a mano de − / +, a la cantidad de solo lectura y al lugar vacío del paso; `lineStepOf` ya no existe. La Sheet de New sale sigue sin ruta hasta el flip de GH-496, y la ruta en vivo sale-new conserva `NuevaVenta.tsx`, que no cambia.
- **Formulario del Low-stock threshold** (`web/src/screens/varieties/ThresholdForm.tsx`, desde la parte 2 de GH-1614): el `QuantityInput`. Es la primera pantalla con ruta que monta un control de cantidad compartido, así que salen de `web/scripts/docs/front-exclude.json` `useQuantityText.ts`, `QuantityInput.tsx`, `useDeferredBlur.ts` y `copy/readers/quantityRefusal.ts` (D-62e6dc23).
- **Cada línea del formulario de retiro, "Take from stock"** (`web/src/screens/withdrawals/WithdrawalForm.tsx`, desde la parte 2 de GH-1516): el `QuantityField`. Es la primera pantalla con ruta que monta el `QuantityField`, así que salen de `web/scripts/docs/front-exclude.json` exactamente dos entradas, `QuantityField.tsx` y `domain/stepQuantity.ts` (`quantityRefusal` y `useDeferredBlur` ya habían salido con la parte 2 de GH-1614); esta parte no le agrega ninguna entrada a la lista (D-62e6dc23).
- La Stock entry y el Opening stock del Onboarding (#1515, GH-1647) todavía no montan ninguno. La parte 1 de GH-1647 dejó lista la lógica de la Stock entry sin montarla (ver "Stock entry (parte A de GH-1647)"); la parte B la monta. Mientras tanto, `front-exclude.json` lleva las entradas de `stockEntryQuantity.ts` y `useStockEntryQuantity.ts`, que la parte B saca cuando las monte (D-62e6dc23). La entrada de `QuantityField.tsx` ya salió, porque lo monta el formulario de retiro.
- El ancho mínimo del campo es de 6 `ch` desde la parte 2 de GH-1516 (antes 4), para que la caja llegue a los 44 px del objetivo táctil. Es el componente compartido, así que también la fila de línea de New sale tiene una caja más ancha y un nombre largo ahí se parte un poco antes; el campo sigue al final de la fila (GH-1575). Lo sigue la regla del estándar móvil, no un dibujo, pero el dueño debe saber que alcanza más allá del formulario de retiro.

## Fila de línea de New sale

### Props

- `unit` es la Unit del Product de la línea, o null cuando el Product ya no se ofrece. `productName` es el nombre de la línea, `text` es `quantityText` y `checked` es `quantityChecked`.
- El piso es `positive`, `readOnly` es false y no hay `enterKeyHint`.
- Los nombres de los pasos son los textos que ya existen para bajar y subir la cantidad de un Product (`productDecrease`, `productIncrease`).
- Cada cambio llega al borrador como `writeQuantity(productId, text, checked)`.

### Pasos

- − / + mueven la cantidad de a 1, con los pasos que permite `stepQuantity`.
- Con el piso `positive`, un paso solo se permite si su resultado es mayor que 0: en 1, − queda desactivado. El − de la fila nunca saca una línea; sacar una línea es solo del detalle de línea (Remove line), y la fila no tiene botón para eso. Esto rige sobre lo que diga sale-in-progress.md ("Pasos") de "−" desde 1 sacando la línea.
- La cantidad se tipea en la propia fila. Esto rige sobre lo que diga sale-in-progress.md de que la lista todavía no toma una cantidad tipeada.

### Rechazada antes que solo-bajar

- Primero se decide si la línea está rechazada, es decir, si está en la lectura de líneas rechazadas, y por qué causa: texto rechazado (la Unit se conoce) o Product que ya no se ofrece (Unit null). Una línea rechazada nunca es solo-bajar: sigue siendo tipeable, con los pasos que permite `stepQuantity`.
- `decreaseOnly` vale `!refused && pricing.kind === 'priced' && linePricing === null`. Se deriva en cada render y nunca se guarda en el borrador.
- Una línea solo-bajar (sin precio en la fecha de la Sale) se puede bajar con − hasta 1. En 1, − queda desactivado; el lugar del + queda vacío y la cifra no se tipea. Cuando la fecha vuelve a un día con precio, la línea vuelve a ser editable en su cantidad actual, sin rechazo y cotizada.

### Rechazos y marcas

- Se rechazan una cantidad que la Unit no admite (2,5 en `unit`), un 0, un campo vacío y un texto ilegible. El rechazo nunca suma al total, y Save y Collect quedan bloqueados.
- La marca No price (Attention icon + "No price", ícono y texto en línea) aparece en una línea con texto rechazado desde la primera tecla, en una línea sin precio y en una línea cuyo Product ya no se ofrece una vez que las lecturas están listas; antes de eso, esta última muestra la marca de carga.
- La oración de rechazo de la cantidad la dibuja solo el `QuantityField`, y recién al salir del campo: una sola vez, aunque después se toque la búsqueda, se tipee y se borre.
- La FieldRefusal propia de la fila dibuja solo la oración del Product que ya no se ofrece (`lineProductGone`, con Unit null), y solo con `status` en `ready`.
- El 0 nunca significa "sacar la línea".
- El detalle de línea arranca con la cantidad marcada como tocada cuando la línea ya está chequeada (`useState(() => line.quantityChecked)`). Así muestra la misma oración de rechazo al abrirse exactamente cuando la muestra la fila, una sola vez; sin blur, ninguna. El detalle muestra el nombre completo del Product, sin recortar.

### Pista de stock

- Las filas de línea, de Most sold y de búsqueda muestran el Stock del Product en la abreviatura de su Unit ("1,25 kg"), escrito con `formatQuantity` de `format/quantity`. Un Stock negativo conserva el signo. Esto rige sobre el "{stock} in stock" sin Unit que todavía describe sale-in-progress.md ("Filas").
- La lectura de stock se mapea por Product a `{quantity, unit}`.
- No hay pista cuando falta la fila de stock, cuando el Product no tiene Unit, cuando la Unit de la fila no es la del Product o cuando la respuesta de stock no se puede leer. Nunca se convierte entre Units ni se supone gram, y la Sheet sigue funcionando.
- Son dos casos distintos: una Unit que no coincide da una fila sin pista, y una respuesta ilegible (una cantidad que el front no puede leer exacta o una Unit desconocida) hace fallar la lectura de Stock (ver la entrada Unit de `CONTEXT.md`, no se repite acá), así que ninguna fila muestra pista. En los dos casos la Sheet agrega, cotiza y guarda líneas igual.
- La pista es solo información: una cantidad por encima del Stock (5 kg contra "1,25 kg") se cotiza y se guarda normalmente, sin color de aviso ni rechazo (Stock puede quedar negativo). Un aviso de cantidad por encima del Stock sería otra capacidad.

### Disposición

- El orden del DOM es nombre, precio y campo.
- En la fila de línea, el nombre se parte en todas las líneas que necesite y nunca se corta: no hay puntos suspensivos, ni `nowrap`, ni `overflow: hidden`, ni `line-clamp` sobre el nombre ni sobre el título del detalle (decisión 1: A del dueño en GH-1575). El precio va debajo del nombre. Las filas de Most sold y de búsqueda conservan el precio al costado y su corte de siempre.
- La fila se puede partir: cuando no hay lugar (un nombre largo o un precio de 9 cifras), el bloque de nombre y precio pasa a su propia línea arriba del campo, que queda al final.
- El campo queda al final de la fila, centrado en vertical, sin estirarse, con su ancho mínimo de 6 `ch`.
- Un nombre de 60 caracteres en `kilogram` queda entero, nunca saca el campo de la fila ni corta el valor tipeado; la fila crece en alto.
- El área de nombre y precio es un solo botón de al menos 44 px de alto que abre el detalle de línea. No hay control nuevo ni toque de más.

## Formulario del Low-stock threshold

Desde la parte 2 de GH-1614. Solo front: el servidor ya chequea el umbral contra la Unit del Product desde la parte 4 de GH-390. Reemplaza la regla propia del formulario que había dejado la parte 2 de GH-1377 (quantity.md, "La Unit en la fila de stock de Home y en el Low-stock threshold"), incluida su excepción para `gram`.

### Props y estado

- `QuantityInput` con la etiqueta de siempre, "Warn when below" (`VARIETIES_TEXT.avisarConMenosDe`), piso `positive` y `unit` igual a la prop `unit` del formulario, que sigue siendo una Unit no nula: `VarietyPage.tsx` no cambia, y una Unit desconocida sigue haciendo fallar toda la respuesta de Stock, así que el formulario no se abre.
- El nombre accesible del campo es exactamente su etiqueta; el sufijo de la Unit es `aria-hidden` y el rechazo llega por `aria-describedby`.
- La cifra guardada es `quantityFieldTextOf(threshold) ?? ''`; un umbral nulo abre el campo vacío. `typedFrom`, `tooManyDecimals` y el import de `unitRefusal` ya no existen en el formulario.
- El estado es `text`, `checked` y `error`, el mensaje del formulario.
- **Cambio pendiente (dirty)**: no hay cambio cuando el texto es igual al texto guardado, o cuando los centésimos leídos son iguales a los guardados (12,50 sobre un 12,5 guardado no es un cambio). La cifra guardada se toma una sola vez al abrir el formulario, así que una relectura nunca vuelve modificado un formulario sin tocar.
- `onTextChange` fija `text` y `checked`, y borra `error` solo cuando el texto cambió, nunca en un blur.

### Rechazos del campo

- Son los de `quantityRefusal(parse, unit, 'positive')`, iguales en toda Unit, `gram` incluida: vacío o 0 dan "Enter a quantity above 0."; los decimales de más, el texto de la Unit ("Units take whole numbers only.", "Grams allow up to 2 decimals."); una parte entera de más de 13 dígitos, "Enter a smaller quantity.".
- Se muestran al salir del campo o al tocar Save, una sola vez y nunca mientras se tipea; lo tipeado se conserva.
- El campo muestra exactamente un mensaje por vez.

### Save

1. Borra `error` y el aviso de sin conexión.
2. Si `quantityRefusal(parse, unit, 'positive')` no es null, marca `checked` y no manda nada.
3. Si no, manda `setThreshold(id, parse.value / 100)`; la división actúa sobre el entero leído (1,25 en `kilogram` manda 1.25, 12,5 en `gram` manda 12.5, 0,07 manda 0.07, 1250 manda 1250).

Save está desactivado solo mientras se manda el PUT del propio formulario, o mientras se relee el Stock que ese PUT provocó (`quantity.too_many_decimals`); Close sigue activo. No se usa `useIsFetching`: una cuenta global desactivaría Save durante lecturas ajenas sin decir por qué.

### Rechazos del servidor

- **`quantity.too_many_decimals`**: `invalidateResource(queryClient, 'stock')`, espera la relectura del Stock, marca `checked`, conserva el texto y no fija ningún `error`. Mientras se relee, Save está desactivado, no sale ningún pedido y no se ve ningún mensaje. Si la Unit cambió, al llegar la relectura el campo muestra su propio rechazo en la nueva Unit y el sufijo se actualiza; el lugar del formulario queda vacío. Si la Unit es la misma, no se ve ningún mensaje, Save vuelve a estar activo y un segundo toque manda otro pedido.
- **`stock.threshold_invalid`**: "Check the threshold entered" (`THRESHOLD_INVALID_MESSAGE`) en el lugar de mensajes del formulario, dentro de `SheetActions`, y solo mientras el campo no muestra un rechazo propio. Es su único uso. Un blur sin cambios lo conserva y tipear lo borra.
- Gone, sin conexión y los demás rechazos: como antes.
- **Riesgo aceptado por el PM**: si las tablas de decimales del front y del servidor llegan a diferir para la misma Unit, cada Save se rechaza sin mensaje. El criterio es "nunca un mensaje genérico o equivocado", no "nunca en silencio".

### Listas y e2e

- Sale de `web/src/mobile-standard/offenders/autocomplete.json` la entrada `VariedadUmbral / autocomplete / textbox:Warn when below`: el `QuantityInput` lleva `autoComplete="off"`.
- El e2e de flow (`flow.spec.ts`) sigue encontrando el campo por "Warn when below" (exacto). Ningún elemento viejo se vuelve a poner (D-69509906).
- Las listas de `quantityImports.test.ts` nunca crecen. No se agrega ninguna clave de copy.
- La Design capture es "not compared". El encaje a 320 px y con texto al 130 % se chequea a ojo, y el proyecto e2e móvil chequea el scroll lateral en VariedadUmbral. La computadora conserva el mismo formulario, sin pulido dedicado.
- El sufijo, la línea de rechazo y Save desactivado durante la relectura no tienen dibujo aprobado: siguen "el mismo estilo más una línea" y todavía no pasaron por la aprobación del dueño (regla del 2026-12-03).

## Stock entry (parte A de GH-1647)

Desde la parte 1 de GH-1647. Ninguna pantalla cambia: es la lógica, sin montar, que la parte B conecta en `web/src/screens/StockEntryForm.tsx` y en `web/src/screens/onboarding/StockStep.tsx`. Hasta entonces, el formulario de Stock entry y el paso de stock del Onboarding siguen tipeando y rotulando la cantidad en gramos (`parseGrams`, "Grams"), con las reglas de decimales de gram.

### Núcleo puro (`web/src/screens/stockEntryQuantity.ts`)

Un módulo sin React. Cada función recibe la Unit (o null) y el piso como argumentos y no deriva ninguno de los dos.

- `seedText(initialQuantity?)`: `formatQuantityFigure(hundredthsOfWire(q))`, o `''` cuando falta o no se puede leer (1e21 y 1.234 dan `''`). Una entrada de 1,25 kg se siembra como "1,25", y su valor de envío es "1.25".
- `refusalBeforeSave(text, unit, floor)`: `quantityRefusal(parseQuantityInput(text, unit), unit, floor)`, o `GENERIC_REFUSAL` cuando la Unit es null.
- `wireQuantity(text, unit, floor)`: `quantityToWire(hundredths)` solo con una Unit y una lectura aceptada; si no, null, así que no se puede armar ningún cuerpo de pedido.
- `costHundredths(text, unit)`: los centésimos leídos cuando son mayores que 0; si no, null.
- `isQuantityDirty(text, seed)`.
- `quantityServerRefusal(code, unit, floor)`: pasa `quantity.too_many_decimals` y `stock.grams_invalid` a las palabras de `quantityRefusal` para esa Unit y ese piso, o a `GENERIC_REFUSAL` sin Unit; null para cualquier otro código. Nunca devuelve el detalle de la API.
- Rechazos: 2,5 se rechaza en `unit` y 1,25 se acepta en `kilogram`; en `gram`, 12,5 se acepta y manda "12.5", y los decimales de más se rechazan con las palabras propias de `gram`, sin ningún camino aparte para gram. El 0 se rechaza con todo piso; un negativo se acepta solo con el piso `none`.

### Hook (`web/src/screens/useStockEntryQuantity.ts`)

- Recibe `quantityUnit` (la unión `QuantityUnit`), `floor` e `initialQuantity?`. Guarda `text`, `checked` y el rechazo del servidor junto con la Unit bajo la que llegó.
- Expone `setText(text, checked)`, `markChecked()`, `setServerRefusal(code)` y `clearServerRefusal()`.
- Deriva, solo a través del núcleo, el rechazo a mostrar (`GENERIC_REFUSAL` cuando está chequeado y no hay Unit lista; si no, el rechazo del servidor), el chequeo antes de guardar, el valor de envío, los centésimos del costo y dirty (false recién sembrado).
- El rechazo del servidor se borra solo cuando cambia el texto o la Unit bajo la que llegó.
- No calcula ni la Unit ni el piso.

### Unit del Product elegido (`quantityUnitOf`, en `stockEntryChoice.ts`)

- `UnitRows` lleva `fetchStatus` (`'fetching' | 'paused' | 'idle'`).
- Un Product que falta en la lista mientras la lista se está leyendo está cargando.
- Las filas archivadas cuentan como cargando solo cuando están pendientes y no inactivas; una lectura archivada pendiente e inactiva (desactivada) cuenta como sin filas, así que un Product que no está en ninguna lista ya resuelta es no encontrado, nunca queda cargando.
- Terminada una relectura con el Product presente, está listo. `entryVarietyChoice` no cambia.

### Lo que la parte B debe cumplir

- La Unit (de `quantityUnitOf`, chequeada con `isUnit` y nunca gram por defecto) y el piso (`floorFor(origin)`) se calculan una vez por render; el campo, el chequeo antes de guardar, el mapeo de rechazos del servidor, la línea de costo y la comparación de la línea de ayuda leen esos valores.
- Un solo lugar de rechazo de cantidad, debajo del campo; un rechazo de cantidad del servidor lo llena y nunca va a `formError`, y nunca muestra el detalle de la API.
- Sin Unit lista no se arma ningún cuerpo de pedido.
- El costo por unidad lo calcula solo `unitCost` y lo redacta solo `UNIT_TEXT[unit].nameLower()`.
- El campo nunca está dentro de un elemento label; su leyenda es un elemento aparte.
- Enter en el campo nunca manda el formulario y pasa el foco al control siguiente; actúa solo cuando el destino del evento es el campo.
- `onboarding/StockStep.tsx` nunca llama a `quantityUnitOf`, nunca lee Products ni importa `stockEntryChoice`; recibe la Unit solo por `lockedIntro(unit)` del formulario.
- Todo localizador e2e de la cantidad de la Stock entry pasa por `stockEntryQuantity(page, product)`, después de elegir el Product; la etiqueta Grams nunca se vuelve a poner (D-69509906).

### Test de arquitectura y listas

- `web/src/architecture/stockFormQuantity.test.ts` lee `onboarding/StockStep.tsx` en crudo y rechaza `COMMON_TEXT.grams`, `gramsToHundredths`, `parseGrams`, `parseSignedGrams`, `costPerGram`, `perGramPreview`, `formatGrams`, `quantityUnitOf`, `useQuery` y `stockEntryChoice`. `ALLOWED_UNTIL = { formatGrams: '#1376, delete confirmation' }`, y un test asegura que sus claves son un subconjunto de exactamente ese conjunto, así que la lista solo puede achicarse. `StockEntryForm.tsx` todavía no se escanea porque la parte B lo hace pasar, y `ALLOWED_UNTIL` nunca se amplía por él. El test se prueba sobre un ejemplo en línea que debe rechazar y otro que debe aceptar.
- `web/scripts/docs/front-exclude.json` lleva `stockEntryQuantity.ts` y `useStockEntryQuantity.ts`, todavía sin montar (D-62e6dc23); la parte B los saca.
- Nada se silencia: ni `ts-ignore`, ni `any`, ni lint-disable, tampoco en los módulos sin montar.

### Métricas

Los criterios de éxito del job de la Stock entry se miden, en esta parte, solo como lógica y tests: los tests del núcleo (incluido el caso de `gram`), del hook, de `quantityUnitOf`, del nombre vacío del `QuantityField` y el test de arquitectura en verde en el Gate. La prueba en pantalla (rechazo en el lugar del campo, nada enviado sin Unit, no encontrado en vez de cargando, gramos tan bien como antes) llega con la parte B.

## Formulario de retiro

Desde la parte 2 de GH-1516. Solo front: el servidor ya manda la `unit` de cada línea de retiro y la chequea con `Unit.check`. Esta sección rige sobre lo que todavía diga stock.md de "líneas de Product y gramos" en el formulario de retiro: cada línea es un Product y una cantidad en la Unit de ese Product.

![Take from stock](../assets/screens/RetiroStock.webp)

### Estado de una línea

- `LineState` lleva `quantityText` (antes `grams`) y `quantityChecked`. `varietyId` y `varietyName` conservan su nombre (ADR-0061). `sameForm` compara `quantityText`, así que la confirmación al salir y el chequeo de cambios siguen leyendo el texto tal como se tipeó.
- Una línea nueva arranca vacía y sin chequear.

### Props

- `QuantityField` con piso `positive`, `readOnly={false}` y sin `decreaseOnly`: la cantidad se tipea o se mueve con − / +, y tiene que ser mayor que 0.
- `productName` es el nombre de la línea; los nombres de los pasos salen de textos que ya existen en el Copy module (`STOCK_TEXT.oneLess`, `STOCK_TEXT.oneMore`).
- `enterKeyHint` sigue la regla que el formulario ya tenía: `next` en todas las líneas menos la última, `done` en la última.
- `unit` es la de `unitOfLine` (abajo). El sufijo sale de la abreviatura de esa Unit (`UNIT_TEXT[unit].abbr()`) y el teclado de `inputModeFor(unit)` (`numeric` en `unit`); ningún literal de Unit se escribe.
- Cada cambio llega como `onTextChange(quantityText, quantityChecked)`, que escribe los dos en la línea.

### Etiquetas

- El encabezado de las líneas dice "Product and quantity" y cada línea "Product and quantity N" (antes "Product and grams" y "Grams N"). En `copy/stock.ts` las claves `variedadYGramos` y `variedadYGramos0` conservan su nombre y solo cambian su texto (decisión del PM). `gramos0` y su entrada de `baselineArgs` se eliminaron, y `copy/en.baseline.json` se regeneró.
- El nombre accesible del campo es el del `QuantityField`, "Quantity of {product} in {unit plural}".

### La Unit de una línea

- La da la función pura `unitOfLine(productId, storedUnits, products): Unit | null`, en `goneLines.ts`: la Unit de la lista de Products cuando el Product está en ella; si no, la Unit guardada en la línea del retiro editado para el mismo id de Product; si no, null. Con las dos y distintas, gana la lista, incluso cuando la de la lista no se puede leer (entonces null). Cada Unit se lee solo con `isUnit`, y una línea sin Product elegido (id vacío) no tiene Unit.
- `storedUnits` se arma una sola vez a partir del retiro que se edita.
- Así, una línea cuyo Product se archivó después conserva una Unit legible (la guardada) y sigue siendo editable, de acuerdo con stock.md ("Editar un retiro que toca un Product archivado después").
- Con Unit null el campo queda de solo lectura, con la cifra a la vista, sin sufijo y sin rechazo; los pasos − / + siguen dibujados pero desactivados, y el campo usa su nombre accesible sin Unit. Nunca se suponen gramos y esa línea nunca se manda.
- En un retiro nuevo, una línea sin Unit está vacía, así que el formulario no está completo y el botón de guardar queda desactivado: el error genérico no llega a verse. En una edición, la cifra leída de vuelta completa el formulario, y guardar muestra el error genérico que ya existe y no manda nada. En los dos casos el vendedor elige otro Product para la línea o la quita.

### Cambiar el Product de una línea

- El texto queda exactamente como se tipeó, nunca recortado ni reformateado, y `quantityChecked` pasa a `quantityChecked || text.trim() !== ''`. Así el rechazo para la nueva Unit (1,25 al pasar de `kilogram` a `unit`) se muestra en el acto y una sola vez, y una primera elección en una línea vacía no muestra ninguno.

### Guardar

1. `onSubmit` chequea cada línea que tiene Unit con `quantityRefusal(parseQuantityInput(text, unit), unit, 'positive')` antes de cualquier relectura, confirmación o pedido.
2. Con algún rechazo, borra el error del formulario, marca todas las líneas como chequeadas y se detiene: cada línea rechazada muestra su oración, no hay confirmación, ni relectura de `/api/products`, ni pedido.
3. Una línea con Unit null fija el error genérico que ya existe y se detiene.
4. Solo entonces corre el camino de siempre, `recheckThenSend` / `proceed`, con su relectura de líneas sospechosas y su confirmación de edición. Una línea que ya no está (gone) sigue desactivando el botón de guardar.

- Una línea rechazada que además es sospechosa nunca dispara una relectura de `/api/products`; el manejo de la sospechosa corre en el próximo guardar.
- Una edición con una línea rechazada no muestra confirmación ni manda ningún pedido.

### Cuerpo del pedido

- `buildBody` manda cada cantidad como `quantityToWire(parse.value)`: 1,25 en `kilogram` sale como "1.25" y 12,5 en `gram` como "12.5". Nada se convierte entre Units.
- Devuelve null ante un rechazo o una Unit null, y `save()` muestra entonces el error genérico en lugar del viejo `GRAMS_INVALID`. El formulario ya no importa `parseGrams` ni `GRAMS_INVALID`, que sigue en `copy/stock.ts` para sus otros usos.

### Edición

- Al editar, cada línea se lee de vuelta con `quantityFieldTextOf(line.quantity)`, y con `String(line.quantity)` cuando el valor cae fuera de la grilla de centésimos (un 5.5 guardado se ve "5,5"). El mismo armado da el estado inicial y el formulario que se abre, así que abrir una edición nunca la deja modificada, y confirmar una edición sin cambios manda "5.5".
- La lógica de Products que ya no están ("That is gone.") y de líneas sospechosas no cambia.
- El detalle del retiro no cambia en pantalla.

### Mensajes

- Cada campo muestra un solo mensaje por vez: la oración compartida de `quantityRefusal`, con el Attention icon (FieldRefusal), al salir del campo o al tocar guardar, nunca mientras se tipea.
- Una falla de red o del servidor muestra el error genérico o el Offline notice de siempre, y las líneas tipeadas quedan.

### Tipos y fixtures

- `WithdrawalLine.unit` en `api/stock.ts` es obligatorio desde GH-1467 parte 2; esta parte actualizó su comentario, sin agregar un segundo fixture (stock.md, "Restricciones").

### Listas, e2e y Mobile check

- D-69509906: el helper de prueba `lineQuantity(n)` (`renderWithdrawals.tsx`) toma el n-ésimo grupo llamado /^Product and quantity/ y dentro el campo llamado /^Quantity of /; el helper de e2e `fillWithdrawalQuantity(page, n, text)`, en `e2e/helpers/stockVariety.ts`, hace lo mismo, chequea que el campo sea editable antes de llenarlo, y lo usan `withdrawals.spec.ts`, `withdrawalReasons.spec.ts`, `analysis.spec.ts` y `helpers/seed.ts`. No queda ningún 'Grams N' ni 'Product and grams' bajo `web/`, y ningún elemento viejo se vuelve a poner.
- El Mobile check gana el WalkState `withdrawal/line-quantity-refused` (un Product en `unit`, 2,5 tipeado y con blur, "Units take whole numbers only." a la vista) y ningún infractor nuevo.
- Las listas de `quantityImports.test.ts` nunca crecen; solo cambió la cadena de fixture de su línea 49. `formatGramsInput` se eliminó de `format/money.ts` con su prueba, y su caso de paridad en `format/quantity.test.ts` se reescribió contra cifras literales.

### Dibujo y aprobación del dueño

- El dibujo `RetiroStock.dc.html`, aprobado el 2026-11-02 (con sus versiones oscura y de computadora), ya dibuja el bloque de cantidad: los pasos − / + y la cifra con la abreviatura de la Unit como sufijo atenuado. El campo construido sale del mismo componente; no se copia el armado de un solo Product del dibujo ("Qué sale" / "Cuánto"): el formulario sigue con varias líneas.
- No están dibujados y siguen "el mismo estilo más una línea", pendientes de la aprobación del dueño (regla del 2026-12-03): las etiquetas de varias líneas ("Product and quantity N"), el rechazo, la línea de solo lectura sin Unit, la confirmación y la lectura de vuelta de una edición.
- Abierto para el dueño: la línea sin Unit no dice por qué es de solo lectura, el error genérico no nombra la línea culpable, y en un retiro nuevo el botón desactivado no da motivo. El trabajo se frena, no se corta; una línea de ayuda bajo el campo la decide el dueño.
- La Design capture se informa "not compared": en esta parte no se pudo tomar la captura lado a lado, así que el aspecto no está verificado. La computadora conserva el mismo formulario, sin pulido dedicado.

## A cargo del flip de GH-496

- El WalkState del rechazo de la fila de línea.
- El chequeo en el teléfono, antes de que la Sheet salga: a 360 px un nombre de 12 caracteres con un precio de 6 cifras comparte la línea con el campo; a 320 px sigue en una línea; a 246 px la fila se parte y el campo queda al final; un precio de 9 cifras nunca pisa el campo; un nombre de 60 caracteres queda entero y no hay scroll lateral. Las cifras largas quedan enteras. Este chequeo se hace con el ancho mínimo de 6 `ch`.
- El dibujo `NuevaVentaProductos.dc.html` muestra la fila de línea con una cifra de solo lectura y el precio en su propia columna a la derecha. El campo tipeado con sufijo de Unit lo pide el producto; el precio debajo del nombre es una diferencia con el dibujo que decide el dueño. El campo tipeado, la marca No price, la oración de rechazo y el detalle de línea no están dibujados y necesitan la aprobación del dueño antes del flip. Esta parte no declara coincidencia con el dibujo en el teléfono, y su Design capture se informa "not compared", nunca como un pase. No tiene Screen image.

## Fuera de esta capacidad

- La ruta de la Sheet de New sale y cualquier cambio a `NuevaVenta.tsx` (flip de GH-496).
- `VarietyPage.tsx` y las cifras de stock de la página de un Product.
- Las cantidades que todavía se muestran en gramos en otros lugares, con `formatGrams`: la Stock entry (#1515), la confirmación de borrado de una Stock entry (#1376), Home y "Warn me below 15 g" (#1377), Analysis (seguimientos de GH-1376 / #1377) y New sale (seguimientos posteriores). El texto de borrado de un Product y el Bulk minimum de las filas de precio ya se escriben en la Unit del Product desde la parte 2 de GH-1582.
- La Stock entry y el Opening stock del Onboarding (#1515).
- El servidor de los retiros, que ya manda y chequea la `unit` de cada línea.
- Un aviso de cantidad por encima del Stock.
- Un botón para sacar una línea desde la fila.
- Convertir cantidades entre Units, o cualquier gram por defecto.
- Las claves del Copy module, salvo `products:quantityField.nameWithoutProduct` ("Quantity"), que agrega la parte 1 de GH-1647 solo en inglés; las demás partes reutilizan las que ya existen.
- Elegir la Unit de un Product desde una pantalla.
- Los localizadores de e2e de New sale: hoy ninguno usa `nv-productos`. Si aparece uno, se migra en la misma tarea y el elemento nunca se vuelve a poner (D-69509906).
