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
- **Cuando** compro, cosecho, cuento o ajusto un Product, **quiero** tipear la cantidad en la Unit propia de ese Product, sea cual sea, y ver enseguida si la Unit acepta esa cifra, **para** que la Stock entry quede bien registrada a la primera y pueda confiar en la cifra de Stock y en lo que puedo ofrecer. (Parte 2 de GH-1649, la parte B de GH-1647: monta el `QuantityField` en las dos ramas del formulario de Stock entry, en la Sheet de Stock entry y en el paso de stock del Onboarding. Es el job de stock del BRIEF dicho para cualquier Unit; Assume nothing. Antes el formulario pedía "Grams" para todo Product y, para uno en otra Unit, la vendedora convertía de cabeza; una conversión mal hecha falseaba en silencio el Stock y el costo por unidad. Se usa primero en el teléfono: Phone first). Criterios de éxito propios:
  1. La leyenda y el sufijo nombran la Unit propia del Product ("Kilograms" con "kg", "Units" con "u"). Sin Product elegido, o mientras carga la Unit, la leyenda dice "Quantity". El formulario nunca supone gram.
  2. Una cifra que la Unit no admite (2,5 en `unit`) se rechaza una sola vez, en palabras, debajo del campo. No se guarda nada, lo tipeado nunca se reescribe y un toque de Save muestra a lo sumo un mensaje.
  3. La línea de costo y la línea de ayuda se redactan en la Unit del Product.
  4. Para un Product en gram, la cantidad registrada, las cifras que se ven y el costo que resulta son los mismos que antes.
- **Cuando** registro Stock de un Product, sea lo que ya tengo mientras armo el Business o lo que compro, cosecho o cuento después, **quiero** cargar la cantidad en la Unit propia de ese Product, con los campos en el orden en que lo pienso y, la primera vez, una línea que diga qué significa la cifra, **para** que la cifra de Stock quede bien sin convertir de cabeza ni adivinar qué espera el campo. (Parte 3 de GH-1649: el orden de campos que aprobó el dueño en el formulario abierto, y la rama bloqueada del paso Opening stock del Onboarding con la introducción de la Unit, el nombre del Product, la fecha de solo lectura y el estado de Product que ya no está. Es el job de stock del BRIEF; la Unit es del Product y nunca toma gram por defecto: Assume nothing. Antes, en el formulario abierto el Product venía después de la fecha y de la cantidad, y en el paso del Onboarding nada decía qué significaba la cifra salvo un sufijo corto como "kg" o "u"). Criterios de éxito propios:
  1. Una vendedora nueva termina el paso Opening stock del Onboarding en el teléfono sin preguntar en qué se mide la cifra: la introducción nombra la Unit del Product, y el nombre del Product y la cantidad se ven sin scroll.
  2. En los dos formularios la cantidad se tipea justo después de ver o elegir el Product, antes de Origin y del costo. El orden del formulario abierto es Date, Product, cantidad, Origin, Total cost, Note.
  3. Nada salta cuando se conoce la Unit, y nada se corta a 320 px ni con texto al 130 % (246 px CSS), en el paso de stock del Onboarding y en la Sheet de stock.

# Quantity field

## Qué es

El **Quantity field** (`QuantityField`, en `web/src/components/`) es el único control compartido para tipear o mover con − / + la cantidad de un Product en su propia Unit. Su par sin pasos es el `QuantityInput` (parte 1 de GH-1614), para un formulario que solo tipea una cantidad: etiqueta, campo, abreviatura de la Unit al lado y rechazo debajo. Los dos son controlados de la misma forma (la pantalla guarda `text` y `checked` y recibe cada cambio por `onTextChange`) y comparten `useQuantityText`, que lee el texto, elige el teclado, arma los atributos accesibles y es dueño del blur que reformatea una cifra aceptada y chequea el campo. Las reglas de lectura, pasos, rechazos, ancho mínimo y tope de dígitos viven en quantity.md ("Helpers de un campo de cantidad (front)" y "QuantityField (front)"). Este archivo no las repite: dice dónde está montado cada control y qué decide cada lugar que lo monta.

### Nombre accesible sin Product

Desde la parte 1 de GH-1647: con un `productName` vacío, el campo del `QuantityField` tiene el nombre accesible "Quantity" (`products:quantityField.nameWithoutProduct`), sea cual sea la Unit, y no lleva ninguna palabra de Unit, porque antes de elegir un Product no hay Unit que nombrar. Con un nombre de Product, el nombre accesible no cambia ("Quantity of {product} in {unit plural}"). Así el nombre accesible nunca tiene el lugar del Product vacío. Desde la parte 2 de GH-1649 la Stock entry es la primera pantalla que llega a este caso: en el formulario abierto, mientras el Product está pendiente o no hay Product elegido, el nombre accesible es exactamente "Quantity". Un llamador sin Product pasa también los nombres de − y + sin lugar de Product: esos nombres son del llamador, no del campo. La clave se agrega solo a la fuente en inglés; en-XA y la baseline salen solo de sus scripts.

### Nombre accesible con Product y Unit pendiente

Desde la parte 3 de GH-1649 (decisión 1 del humano): con un Product conocido y su Unit todavía pendiente, el nombre accesible es "Quantity of {product}" (por ejemplo "Quantity of Eggs", `products:quantityField.nameWithoutUnit`), sin ninguna palabra de Unit, porque todavía no hay Unit que nombrar y el nombre nunca la inventa. Cuando se conoce la Unit, pasa a "Quantity of {product} in {unit plural}". Es el caso de la rama bloqueada de la Stock entry, donde el Product está fijo desde el principio. No se agregó ninguna clave de copy.

## Dónde está montado

- **Fila de línea de la lista de Products de la Sheet de New sale** (`web/src/screens/ventas/NuevaVentaProductos.tsx`, desde la parte 4 de GH-1517): el `QuantityField`. Reemplaza al grupo hecho a mano de − / +, a la cantidad de solo lectura y al lugar vacío del paso; `lineStepOf` ya no existe. La Sheet de New sale sigue sin ruta hasta el flip de GH-496, y la ruta en vivo sale-new conserva `NuevaVenta.tsx`, que no cambia.
- **Formulario del Low-stock threshold** (`web/src/screens/varieties/ThresholdForm.tsx`, desde la parte 2 de GH-1614): el `QuantityInput`. Es la primera pantalla con ruta que monta un control de cantidad compartido, así que salen de `web/scripts/docs/front-exclude.json` `useQuantityText.ts`, `QuantityInput.tsx`, `useDeferredBlur.ts` y `copy/readers/quantityRefusal.ts` (D-62e6dc23).
- **Cada línea del formulario de retiro, "Take from stock"** (`web/src/screens/withdrawals/WithdrawalForm.tsx`, desde la parte 2 de GH-1516): el `QuantityField`. Es la primera pantalla con ruta que monta el `QuantityField`, así que salen de `web/scripts/docs/front-exclude.json` exactamente dos entradas, `QuantityField.tsx` y `domain/stepQuantity.ts` (`quantityRefusal` y `useDeferredBlur` ya habían salido con la parte 2 de GH-1614); esta parte no le agrega ninguna entrada a la lista (D-62e6dc23).
- **Formulario de Stock entry, en sus dos ramas** (`web/src/screens/StockEntryForm.tsx`, desde la parte 2 de GH-1649): el `QuantityField`, en la Sheet de Stock entry (`EntradaStock`) y en el paso de stock del Onboarding (`onboarding/StockStep.tsx`, que monta el mismo formulario con su Product fijo). Reemplaza a los dos campos "Grams". Salieron de `front-exclude.json` exactamente las cuatro entradas que esta parte monta y que todavía estaban en la lista: `stockEntryQuantity.ts`, `useStockEntryQuantity.ts`, `domain/unitCost.ts` y `copy/readers/unitCostPreview.ts`; no se agregó ninguna (D-62e6dc23). Desde la parte 3 de GH-1649 la rama bloqueada se dibuja en `web/src/screens/LockedStockFields.tsx`, con la ranura de `web/src/components/UnitIntroSlot.tsx`, y sale de la lista `copy/readers/openingStockIntro.ts`, que el paso del Onboarding monta ahora (D-62e6dc23). Ver "Formulario de Stock entry".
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

Desde la parte 1 de GH-1647: la lógica que la parte 2 de GH-1649 (la parte B) monta en `web/src/screens/StockEntryForm.tsx` y, a través de él, en `web/src/screens/onboarding/StockStep.tsx`. Lo que ve la vendedora está en "Formulario de Stock entry".

### Núcleo puro (`web/src/screens/stockEntryQuantity.ts`)

Un módulo sin React. Cada función recibe la Unit (o null) y el piso como argumentos y no deriva ninguno de los dos.

- `seedText(initialQuantity?)`: `formatQuantityFigure(hundredthsOfWire(q))`, o `''` cuando falta o no se puede leer (1e21 y 1.234 dan `''`). Una entrada de 1,25 kg se siembra como "1,25", y su valor de envío es "1.25".
- `refusalBeforeSave(text, unit, floor)`: `quantityRefusal(parseQuantityInput(text, unit), unit, floor)`, o `GENERIC_REFUSAL` cuando la Unit es null.
- `wireQuantity(text, unit, floor)`: `quantityToWire(hundredths)` solo con una Unit y una lectura aceptada; si no, null, así que no se puede armar ningún cuerpo de pedido.
- `costHundredths(text, unit)`: los centésimos leídos cuando son mayores que 0; si no, null.
- `isQuantityDirty(text, seed)`.
- `quantityServerRefusal(code, unit, floor)`: pasa `quantity.too_many_decimals` y `stock.grams_invalid` a las palabras de `quantityRefusal` para esa Unit y ese piso, o a `GENERIC_REFUSAL` sin Unit; null para cualquier otro código. Nunca devuelve el detalle de la API.
- `formSlotRefusal` y `productStockHelp`: deciden si se dibuja el lugar de rechazo del formulario y la línea de ayuda de Stock.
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
- Desde la parte 3 de GH-1649 no cambia: una lista vieja en caché que todavía no tiene el Product fijo se monta como `fetching` o `paused`, así que cuenta como cargando y nunca como no encontrado.

### Test de arquitectura

- `web/src/architecture/stockFormQuantity.test.ts` lee en crudo `onboarding/StockStep.tsx` y, desde la parte 2 de GH-1649, también `StockEntryForm.tsx`, contra la lista prohibida `COMMON_TEXT.grams`, `gramsToHundredths`, `parseGrams`, `parseSignedGrams`, `costPerGram`, `perGramPreview` y `formatGrams`; a `StockStep.tsx` le prohíbe además `quantityUnitOf`, `useQuery` y `stockEntryChoice`. `ALLOWED_UNTIL` es exactamente `{ formatGrams: '#1376, delete confirmation' }`, y un test asegura que sus claves son un subconjunto de ese conjunto, así que la lista solo puede achicarse.
- Desde la parte 2 de GH-1649 también rechaza un `<label` que envuelva la fila de cantidad; `getByLabel('Grams')` y `getByLabel('Grams', { exact: true })` en `web/e2e` (no "Grams 1" ni sus parientes del formulario de retiro); y el texto "Quantity of" fuera de `web/e2e/helpers`.
- El test se prueba sobre un ejemplo en línea que debe rechazar y otro que debe aceptar.
- Nada se silencia: ni `ts-ignore`, ni `any`, ni lint-disable.

## Formulario de Stock entry

Desde la parte 2 de GH-1649; el orden de los campos y la rama bloqueada, desde la parte 3. Solo front: el servidor ya chequea la cantidad de una Stock entry contra la Unit de su Product. Esta sección rige sobre lo que todavía digan stock.md del formulario de Stock entry ("gramos", "It has N g today", el costo por gramo "siempre que haya un costo", Enter, el orden de los campos) y onboarding.md del paso 2, "Its opening stock" ("gramos", lo que muestra el paso): la cantidad es la del Product en su propia Unit. Ninguno de los dos archivos se reescribe en esta parte.

![Stock entry en el teléfono](../assets/screens/EntradaStock.webp)

![El paso de stock del Onboarding](../assets/screens/OnboardingStock.webp)

### Unit y piso

- En cada render se calculan una sola vez `quantityUnit = quantityUnitOf(productId, varietiesQuery, archivedQuery)` (con `productId` igual a `initial.product_id`, el Product fijo o el elegido) y `floor = floorFor(origin)`, y los dos se pasan a `useStockEntryQuantity`. El campo, el chequeo antes de guardar, el mapeo de rechazos del servidor, la línea de costo y la de ayuda leen esos valores. La Unit nunca toma gram por defecto.
- La lectura de archivados se activa cuando ese Product falta en una lista activa ya leída.
- `onboarding/StockStep.tsx` nunca llama a `quantityUnitOf`, nunca lee Products ni importa `stockEntryChoice`. Desde la parte 3 de GH-1649 solo le pasa al formulario `fixedVarietyName={target.name}` y `lockedIntro={(unit) => <p className="onboarding__porque">{openingStockIntro(unit)}</p>}`.

### Orden de los campos

Es el orden que aprobó el dueño (GH-1649, parte 3, decisión 1 del humano). La computadora tiene la misma columna única y el mismo orden en las dos ramas, sin disposición lado a lado ni pulido dedicado (Phone first).

- **Formulario abierto** (Sheet de Stock entry y su marco de computadora): Date (editable, hoy por defecto), Product (el Selector, o el aviso de falla de la lista, con su línea de ayuda), cantidad, Origin, Total cost ("Required for a purchase"), Note y Save. Enter en la cantidad pasa el foco al chip de Origin marcado y nunca envía.
- **Rama bloqueada** (paso Opening stock del Onboarding), de arriba abajo:
  1. La ranura de la introducción de la Unit (abajo).
  2. El nombre del Product: la leyenda "Product" (`COMMON_TEXT.variety`) y `fixedVarietyName`, o el nombre de la lista cuando falta; nunca vacío y se parte entero, sin cortarse. Debajo, la línea de ayuda con su regla de siempre.
  3. La cantidad, a todo el ancho. Mientras la Unit está pendiente, su nombre accesible es "Quantity of {product}" (ver "Nombre accesible con Product y Unit pendiente").
  4. Una fila de fecha de solo lectura: "Date" (`COMMON_TEXT.date`) y `formatDate(today, today)` como texto, sin input. La fecha guardada es hoy; quien quiera otra fecha edita después la Stock entry en el formulario abierto (ADR-0009).
  5. El chip fijo de origen "Initial stock".
  6. Total cost, con la ayuda de que el Lot cuesta $ 0 si se deja vacío. Enter en la cantidad pasa el foco acá y nunca envía.
  7. Save, en las acciones del formulario.
- La rama bloqueada la dibuja `web/src/screens/LockedStockFields.tsx`, un componente presentacional que solo recibe valores y nodos: no lee nada, no calcula la Unit y no cuenta ninguna carga. `StockEntryForm` decide todo eso una sola vez y se lo pasa.

### Ranura de la introducción

- `web/src/components/UnitIntroSlot.tsx`, con las props `unit` (la Unit lista, o null) y `render`. Dibuja una grilla de una celda (`.unit-intro`, `display: grid`, cada hijo en `grid-area: 1 / 1`) con un hijo por cada Unit de `UNITS`, cada uno con `render(unit)`; en el Onboarding es `openingStockIntro(unit)` ("Tell us how many kilograms you have right now.") con el estilo atenuado `onboarding__porque` del paso, no una tarjeta, un banner ni More info.
- Solo el hijo de la Unit lista no lleva `aria-hidden`; los otros seis, y los siete mientras la Unit carga, llevan `aria-hidden="true"`, y el CSS de `styles/app.css`, solo con tokens, los oculta únicamente por ese atributo (`visibility: hidden`). Así el alto es el de la introducción más alta, no depende de la Unit y nada se mueve cuando la Unit se conoce.
- Mientras carga la ranura queda vacía y conserva su alto, sin texto de relleno. Una vez a la vista, nunca se colapsa mientras se tipea.
- No se dibuja cuando el anfitrión no pasa `lockedIntro` ni cuando el Product ya no está.

### Producto que ya no está

- `lockedGone` se calcula una sola vez desde el único `quantityUnit`: el formulario está bloqueado y la Unit es `notFound` o `failed`.
- `notFound` muestra solo el aviso genérico (`common:genericError`) en lugar del nombre del Product, sin acción. `failed` muestra el aviso de reintento del formulario abierto, con las palabras según la causa (`common:offlineRetry` si el error es de red, `common:genericError` si no); un toque relee la lista que falló.
- En los dos casos no se dibuja nada más: ni la introducción, ni la línea de ayuda, ni la cantidad, ni la fecha, ni el chip, ni Total cost, ni las acciones con Save. La salida es la del marco del paso del Onboarding (Atrás y Cerrar); esta parte no agrega ninguna acción ni redacción.
- Una lista vieja en caché sin el Product, seguida de una nueva que lo trae, muestra la introducción y nunca el aviso; lo mismo después de quedar sin conexión y volver con una lista nueva.

### La fila

- Un `div.campo` con su leyenda en un `span.campo__rotulo` aparte, nunca dentro de un label. La leyenda es `UNIT_TEXT[unit].pluralCapitalized()` ("Grams", "Kilograms", "Units"), o "Quantity" sin Unit, con la misma clave del nombre accesible sin Product (`products:quantityField.nameWithoutProduct`). Tocar la leyenda nunca cambia la cifra ni da el foco.
- Adentro, `QuantityField` con `unit`, `productName` (en la rama bloqueada, `fixedVarietyName` o el nombre de la lista), `text`, `checked`, `floor`, `readOnly={false}` y `enterKeyHint="next"`, y su `inputMode` según la Unit. Los nombres de − y + son los textos que ya existen (`STOCK_TEXT.oneLess`, `STOCK_TEXT.oneMore`). El `QuantityField` no recibe ninguna prop nueva.
- Reemplaza a los dos campos "Grams" (formulario abierto y Product fijo).
- Bajo Adjustment, − desde vacío da -1. Un negativo se rechaza fuera de Adjustment, y el 0 siempre; en la rama bloqueada (Opening stock) un negativo se rechaza siempre.
- Cambiar el Product o el origen vuelve a chequear el texto que ya estaba contra la nueva Unit o el nuevo piso, y borra el mensaje del formulario y el rechazo del servidor. Lo tipeado nunca se reescribe.
- Al editar, una entrada de 1,25 kg que se deja sin cambiar y se sale del campo no cuenta como cambio: el cambio pendiente de la cantidad es solo el `dirty` del hook (texto contra su siembra).

### El lugar del rechazo

- Un solo lugar bajo el campo, que se dibuja solo cuando `formSlotRefusal` no es null, con a lo sumo un nodo de rechazo. Su texto sale solo de `quantityRefusal` o del rechazo genérico, nunca del detalle de la API ni del mensaje del formulario.
- Un rechazo de cantidad nunca va al mensaje del formulario (`formError`).
- Hay dos aspectos: el rechazo propio del campo (2,5 en `unit`, 0, un negativo fuera de Adjustment) es la `FieldRefusal` del `QuantityField`, con el Attention icon; el del lugar del formulario (sin Product, Unit faltante o no encontrada, rechazo del servidor) es un `span.campo__error` con `role="alert"`, sin ícono. Nunca se ven los dos a la vez. La diferencia de aspecto no está dibujada y la decide el dueño (regla del 2026-12-03).

### Carga

- Un solo `useLoading(quantityUnit.kind === 'loading')`, y el `aria-busy` del `<form>` sale del mismo valor: mientras carga, `main` y el formulario llevan `aria-busy`, y después ninguno de los dos. `paused` cuenta como cargando: sin conexión y con los Products retenidos, el formulario está ocupado, el lugar del rechazo queda vacío, no se manda nada y el Offline notice es el único mensaje.
- Sin Unit: mientras carga, el lugar queda vacío, la ranura de la introducción también, Save se ve no disponible y ocupado (`aria-disabled` y `aria-busy`, con el desvanecido de siempre, sin cambiar de texto, tamaño ni lugar, y sin el `disabled` nativo, que sigue solo mientras se envía) y no se manda nada. Sin Product elegido en el formulario abierto, Save no cambia. Con el Product no encontrado o sin Unit, guardar muestra el rechazo genérico en el formulario abierto, y en la rama bloqueada solo se ve el aviso de "Producto que ya no está".

### Guardar, en este orden

1. Mientras la Unit carga, el envío vuelve apenas después de `preventDefault()`, antes de `markChecked()` y de cualquier cambio de estado. Si no, cuando `refusalBeforeSave` rechaza o la Unit no está lista (sin Product, no encontrado o lectura fallida), se llama a `markChecked()` y se vuelve antes de `save()` y antes de la confirmación de edición.
2. Después el costo: `tooManyDecimalsMessage` o `GENERIC_REFUSAL` van a `formError`, solo cuando la cantidad pasó.
3. Después se manda. La cantidad del cuerpo sale solo del valor de envío del hook (1,25 en `kilogram` sale "1.25"), y sin Unit lista no se arma ningún cuerpo; `buildBody` ya no tiene la rama del Product faltante. En la rama bloqueada la fecha del cuerpo es hoy.

Un toque de Save muestra a lo sumo un mensaje: sin Product, con un costo malo y con 2,5 tipeado, se ve un solo rechazo, en el lugar del campo, sin `formError` y sin pedido. En el paso del Onboarding, sin Unit lista no se guarda nada y no se llega a "Paso 2 hecho". Mientras carga, un toque de Save o Enter en Total cost no manda nada ni deja un rechazo para después; cuando llega la Unit, Save queda disponible, nada se envía solo y el siguiente toque guarda una vez. Vale igual en el formulario abierto y en el paso del Onboarding.

### Rechazos del servidor

- `quantity.too_many_decimals` y `stock.grams_invalid` van a `setServerRefusal` y se ven como el único rechazo del lugar.
- Con `quantity.too_many_decimals` se invalidan las lecturas de Products, de Products archivados y de Stock; si la relectura trae otra Unit, se ve un solo rechazo en la nueva Unit.
- Los demás códigos conservan `formError`.

### Enter

- El `onKeyDown` de la fila actúa solo cuando el destino del evento es el campo de la cantidad y no hay una composición en curso: llama a `preventDefault` y pasa el foco a la opción marcada de Origin en el formulario abierto, o a Total cost con el Product fijo. Enter en la cifra nunca guarda; quien guardaba con Enter ahora toca Save.
- Enter sobre − o + los sigue apretando, y Enter en Total cost se comporta como antes.

### Línea de costo

- `unitCostPreview` con `unitCost(toMinorUnits(cost, money.format.decimals), costHundredths)`, redactada con `UNIT_TEXT[unit].nameLower()`: "It comes to $ 8.500 per gram" en gram, "… per kilogram" en kilogram, a los decimales del Money format.
- Va en el pie de acciones, junto a Save, en el mismo lugar que tenía la línea por gramo. La pantalla aprobada la pone debajo de Total cost: es una diferencia visible que decide el dueño.
- No hay línea con un resultado null, sin Unit, sin costo, con un costo demasiado chico o con una cantidad rechazada o que no supera 0.
- El formulario deja de usar `costPerGram`, `perGramPreview` y `GRAMS_INVALID`. `costPerGram.ts` y sus tests se eliminaron en GH-1664 (decisión humana) y `perGramPreview` en GH-1666, junto con `costPerGram.vectors.json`; `stockFormQuantity.test.ts` vigila que ninguno vuelva (`findPerGramPreviewUses` y `presentOf`). `GRAMS_INVALID` sigue en `copy/stock.ts` para el formulario de precio (el rechazo del mínimo del Bulk), no para el de stock.

### Línea de ayuda

- `productStock` (antes `varietyGrams`), calculada por `productStockHelp(stockQuery.fetchStatus, …)`: "It has {formatQuantity} today" (`onHandHelp`) en la Unit de la fila, debajo del Product (el Selector, o el nombre del Product de la rama bloqueada).
- Se muestra solo cuando la lectura de Stock está en reposo y la Unit de su fila pasa `isUnit` y es igual a la Unit lista del campo. No se muestra con Units distintas, con una Unit de fila desconocida ni mientras el Stock está retenido después de un cambio de Unit; aparece después.
- Toda etiqueta que repite la cantidad la escribe con `formatQuantity` en la Unit del Product. La confirmación de borrado de una Stock entry sigue en gramos con `formatGrams` hasta #1376.

### Copy

- No se agrega ninguna clave: la leyenda "Quantity" reutiliza `products:quantityField.nameWithoutProduct`, el nombre pendiente `products:quantityField.nameWithoutUnit`, la línea de costo `unitCostPreview`, la de ayuda `onHandHelp`, la introducción `openingStockIntro`, la fila de fecha `COMMON_TEXT.date` y las palabras de la Unit `UNIT_TEXT`. Una clave nueva iría solo a las fuentes en inglés; en-XA y `en.baseline.json` salen solo de sus scripts. Ninguna redacción fija un tipo de Business (Assume nothing).

### Listas, e2e y Mobile check

- D-69509906: todo localizador de Testing Library "Grams" pasa al nombre accesible del campo (`EntradaStock.test.tsx`, `StockEntryForm.test.tsx`, `StockEntrySheet.test.tsx` y las pruebas de stock del Onboarding), por medio de `readyQuantity(product)` del arnés `stockEntryFormHarness.tsx`, que espera el campo llamado `^Quantity of {product} `. `web/e2e/helpers/stockEntryQuantity.ts` espera el Product y devuelve el textbox llamado `^Quantity of {product} `; los specs llegan a la cantidad solo por él, después de elegir el Product. "Grams" nunca vuelve como etiqueta fija; las etiquetas "Grams N" del formulario de retiro no se tocan.
- Desde la parte 3 de GH-1649, `onboarding.spec.ts` comprueba la introducción con un filtro de visibilidad (exactamente una línea "Tell us how many … you have right now." visible) y nunca cuenta el nombre de la Unit en toda la página. `scripts/e2e_screen_specs.json` suma `LockedStockFields` con los specs que recorren el formulario de stock.
- Las pruebas de la parte 3 están en `web/src/screens/onboarding/StockStep.quantity.test.tsx` (anfitrión `step` del arnés), `web/src/components/UnitIntroSlot.test.tsx` y `StockEntryForm.quantity.test.tsx` (el orden Date, Product, cantidad, Origin del formulario abierto).
- En el registro de pantallas, el paso de `OnboardingVariedad` llena el campo "Quantity of Mango Bomb in grams" en lugar de "Grams", y "Mango Bomb" pasa a los nombres de muestra de `web/src/design/screens.test.ts` (decisión humana); `ENTRIES` de `screenImagesLabels.real.test.tsx` no cambia.
- El PR muestra la cantidad de infractores del e2e móvil de la Sheet de stock y del paso de stock del Onboarding, a 320 px y a 246 px con los Products retenidos. Un hallazgo de corrimiento o de texto oculto se arregla en el CSS y nunca se lista.

### Dibujo y aprobación del dueño

- En la parte 2 de GH-1649 la Design capture fue "not compared", porque la app de muestra no estuvo lista. En la parte 3 se tomaron las nueve capturas sobre el head entregado, todas sin reintentos: OnboardingStock (claro, oscuro, computadora claro y oscuro, y texto al 130 % a 320 px) y EntradaStock (claro, oscuro, computadora claro y oscuro). Las dos pantallas se leen como su dibujo, en el orden pedido, y a 130 % y 320 px la introducción, el nombre del Product y la cantidad se ven en la primera vista, sin cortes ni scroll lateral.
- Diferencias ya decididas por reglas escritas: los chips de Product del dibujo pasan a ser el Selector (ADR-0074), el paso a paso pasa a ser el `QuantityField` y la fecha va primero en el formulario abierto (el orden aprobado por el dueño). En la rama bloqueada el campo "Gramos" del dibujo ya no existe (D-69509906).
- Quedan para el dueño, no para un rol:
  - el subtítulo del paso (`steps.ts`, `why`), que sigue diciendo "grams" encima de la introducción de la Unit: para un Product en gram la repite y para uno en kilogram o unit la contradice;
  - la leyenda de la cantidad, que con la Unit ya conocida es el plural de la Unit ("Grams" en un Product en gram), mientras el formulario abierto muestra "Quantity" en el mismo lugar. Sale de la Unit, no es la etiqueta fija retirada, pero se le parece;
  - el aspecto de la fila de fecha de solo lectura, sin ícono de calendario ni "Today", contra el campo dibujado;
  - el chip de Opening stock en forma de píldora, que se conserva hasta #1276;
  - la ranura de la introducción y los estados de carga, de Product que ya no está y de rechazo, que no tienen dibujo y se informan "not compared";
  - de la parte 2: el campo simple de los dibujos convertido en − / cifra / + con sufijo de Unit, la Sheet a pantalla completa contra la hoja inferior del dibujo, la línea de costo en el pie y no bajo Total cost, y los dos aspectos del rechazo. Siguen "el mismo estilo más una línea" (regla del 2026-12-03).
- Mientras tanto gana la definición escrita del Quantity field (Drawing as guide).

### Métricas

- Criterios 1 a 4 del job de la parte 2 de GH-1649: las pruebas de `StockEntryForm.quantity.test.tsx` (anfitriones abierto y Sheet; `unit`, `kilogram` y `gram`; carga, sin conexión y sin Unit; Enter; línea de costo y de ayuda) en verde en el Gate.
- "Nunca supone gram": el test de arquitectura extendido en verde, con `ALLOWED_UNTIL` exactamente `{ formatGrams }`.
- Phone first: la cantidad de infractores móviles de la Sheet de stock antes y después en el PR, sin crecer.
- Sin regresión: web, vitest, docs, e2e-shard y e2e en verde, sin ningún localizador "Grams" de la Stock entry.
- Criterio 1 del job de la parte 3: las pruebas de `StockStep.quantity.test.tsx` en verde. La introducción se ve para kilogram y para gram por su único hijo visible, ninguna se ve mientras carga ni con el Product no encontrado, y los casos de lista vieja seguida de una nueva, en línea y sin conexión, muestran la introducción y nunca el aviso genérico. En la Design capture a 130 % y 320 px, la introducción, el nombre y la cantidad están en la primera vista.
- Criterio 2 del job de la parte 3: el orden del DOM comprobado en las pruebas (Date, Product, cantidad, Origin en el formulario abierto; la cantidad antes de la fila de fecha en la rama bloqueada, con la fecha guardada igual a hoy).
- Criterio 3 del job de la parte 3: la ranura de una celda con los siete hijos (`UnitIntroSlot.test.tsx`), y los infractores móviles del paso de stock del Onboarding y de la Sheet de stock, a 320 px y a 246 px, sin ningún hallazgo nuevo de corrimiento ni de texto oculto.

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
- Las cantidades que todavía se muestran en gramos en otros lugares, con `formatGrams`: la confirmación de borrado de una Stock entry (#1376), Home y "Warn me below 15 g" (#1377), Analysis (seguimientos de GH-1376 / #1377) y New sale (seguimientos posteriores). El texto de borrado de un Product y el Bulk minimum de las filas de precio ya se escriben en la Unit del Product desde la parte 2 de GH-1582.
- Reescribir stock.md y onboarding.md para la Stock entry en la Unit del Product: mientras tanto rige "Formulario de Stock entry" de este archivo.
- El subtítulo del paso de stock del Onboarding (`steps.ts`, `why`), que sigue nombrando gramos: lo decide el dueño (#328 / #330).
- Una fecha editable en la rama bloqueada, un texto de relleno, un colapso o un tratamiento de More info para la introducción, y una disposición lado a lado en la computadora.
- El servidor de los retiros y de las Stock entries, que ya chequean la cantidad contra la Unit del Product.
- Las etiquetas "Grams N" del formulario de retiro (ya son "Product and quantity N").
- Un aviso de cantidad por encima del Stock.
- Un botón para sacar una línea desde la fila.
- Convertir cantidades entre Units, o cualquier gram por defecto.
- Las claves del Copy module, salvo `products:quantityField.nameWithoutProduct` ("Quantity"), que agrega la parte 1 de GH-1647 solo en inglés; las demás partes, las partes 2 y 3 de GH-1649 incluidas, reutilizan las que ya existen.
- Elegir la Unit de un Product desde una pantalla (GH-390); el Onboarding nunca pide una Unit.
- Los localizadores de e2e de New sale: hoy ninguno usa `nv-productos`. Si aparece uno, se migra en la misma tarea y el elemento nunca se vuelve a poner (D-69509906).
