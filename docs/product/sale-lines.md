## Jobs

- Cuando entrego un pedido y agrego o edito una línea en New sale, quiero que la cantidad que tipeo y los pasos − / + sigan la Unit propia de ese Product (unidades, kilogramos, litros o cualquier otra), así registro la venta en pocos toques y nunca se guarda una cantidad que esa Unit no admite. (Parte 2 de GH-1545. Es el job del BRIEF "When I hand over an order…" acotado a la cantidad de una línea, y sirve a "Assume nothing", criterio 4. Esta parte es la base: ninguna pantalla llama todavía a las funciones nuevas, así que el vendedor no ve nada distinto. El job se juzga cuando la parte switch de GH-1545 las conecte.) Criterios de éxito propios:
  1. Todo rechazo de cantidad de una línea de New sale sale solo de `lineQuantityOf`, mediante `quantityRefusal` o la clave `lineProductGone`. Ningún otro archivo arma ni cambia ese texto.
  2. El vendedor no ve ningún cambio: New sale se comporta como hoy, `saleDraft.lineEditOf` y `saleDraft.lineEditChanged` de dos argumentos siguen andando hasta la parte switch, y `NuevaVenta.tsx`, `pricing.ts` y los archivos de `web/src/mobile-standard/offenders` no cambian.
  3. El guard rompe el build si otro archivo que no es de test bajo `src/sales/` o `src/screens/ventas/` nombra `parseQuantityInput` o `stepQuantity`.
  4. Tests rápidos y autocontenidos fijan el comportamiento: rechazo y aceptación según la Unit, el rechazo con Unit null, `too_large`, la comparación de cantidades por valor leído, los resultados de los pasos y la `bulkBasisOf` exacta en el tope. La oración nueva pasa `copyLimits.test.ts`, dentro de `REFUSAL_AIM` o listada en `LONG_REFUSALS`.
- Cuando armo una venta en el teléfono y una de sus líneas no se puede cotizar, quiero que la lista de Products muestre en la fila de ese Product que no tiene precio y por qué, con las mismas palabras que usa la línea, así arreglo o saco la línea en vez de confiar en un precio que la venta rechazaría. (Parte 3 de GH-1545. Sirve al mismo job del BRIEF "When I hand over an order…": un precio en la lista que la Sale rechazaría es la misma falla de cotizar de memoria, en otro lugar. Ninguna ruta monta la Sheet de New sale hasta GH-496, así que todavía nadie lo ve.) Criterios de éxito propios:
  1. **Una sola respuesta**: todo precio de la lista para un Product que está en la Sale sale del único read de líneas (`lineRead`). Nunca se muestra un precio para una línea rechazada, y nunca se calcula con una conversión que no mira la Unit.
  2. **Una línea rechazada explica por qué**: con las lecturas listas, muestra "No price", sin + y nunca con la marca Loading. Debajo aparecen enseguida, sin tocar nada, el Attention icon y el texto del rechazo tal como lo da el read.
  3. **Las otras filas no cambian**: una línea rechazada no suma para el Bulk minimum, y las otras filas se cotizan como si no estuviera.
- Cuando fijo o muevo la cantidad de un Product en una venta en curso, quiero que la línea conserve exactamente lo que tipeé o moví, en la Unit propia de ese Product, así la cifra que reviso es la que se cotiza y se guarda. (Parte 4 de GH-1545, primera mitad: GH-1549 parte 1. Sirve al job del BRIEF "When I hand over an order…" y está escrito en cantidad y Unit, nunca en gramos, por "Assume nothing". Ninguna ruta monta la Sheet de New sale hasta GH-496, así que se juzga contra ese montaje.) Criterios de éxito propios:
  1. La fila muestra la cantidad exactamente como está guardada, sin recortarla, redondearla ni reformatearla nunca.
  2. − y + se mueven en la Unit propia del Product. Un control que no puede moverse se muestra desactivado, salvo donde la regla noPlus de siempre oculta el +. El − nunca saca una línea: una línea se saca solo con "Remove line" en el detalle de línea.
  3. Una cantidad que la Unit no admite se rechaza con el único texto de `lineQuantityOf`, y mientras alguna línea esté rechazada no hay Sale completa para guardar (`complete` es null).
  4. Nunca se supone una Unit: una línea cuyo Product ya no está (Unit null) muestra `lineProductGone` y ofrece Remove line, sin ninguna Unit por defecto.
- Cuando tipeo la cantidad de una línea en New sale, quiero que me digan que no es válida solo cuando terminé con ella (salgo del campo o toco Done), así termino el número sin que me interrumpan a mitad de camino y nunca se aplica a la Sale una cantidad que la Unit del Product no admite. (Parte 4 de GH-1545, segunda mitad: GH-1549 parte 2. Sirve al job del BRIEF "When I hand over an order…": una interrupción a mitad de un número, o un Done desactivado, cuesta justo los segundos que ese job cuenta. Ninguna ruta monta la Sheet de New sale hasta GH-496.) Criterios de éxito propios:
  1. Tipear pasando por estados a medio escribir (por ejemplo "0," y después "5") nunca muestra un rechazo en el camino, y cada cambio del campo de cantidad borra un rechazo que se esté mostrando.
  2. Después de salir del campo o de tocar Done, una cantidad inválida se rechaza con el único texto de `lineQuantityOf`, la Sheet queda abierta y no se aplica nada. Done siempre está activo. Vale también para un Product que ya no está: Done lo rechaza, deja la Sheet abierta y ofrece Remove line.
  3. Presionar Remove line o Close nunca hace parpadear el rechazo ni mueve el botón bajo el dedo.
- Cuando construyo, pruebo o reviso cómo toma su cantidad una línea de New sale, quiero que los docs funcionales en español describan lo que hace el código hoy, así confío en los docs por encima del código y nunca vuelvo a traer una regla que se sacó. (Parte 5 de GH-1545. La leen los roles agénticos que construyen, prueban o revisan New sale, y el dueño cuando juzga un cambio. Es solo de documentación: no cambia nada en pantalla.) Criterios de éxito propios:
  1. Ninguna regla retirada queda en sale-lines.md, sale-in-progress.md ni quantity.md: el agregado repetido que sube la cantidad, los pasos de una unidad entera con − que saca la línea desde 1, `typedQuantity`, el tope de 13 dígitos en el borrador y `lineEdited` con `quantityHundredths`.
  2. Cada regla vigente está una sola vez, en el doc que la posee: el `too_large` del parse, el paso que no sube más allá y el orden de `quantityRefusal` en quantity.md, "Helpers de un campo de cantidad (front)"; `lineEditOf` y `lineEditChanged` en `saleLines.ts` y las acciones `quantityWritten`, `saveAttempted` y `lineEdited` con `quantityText` en sale-in-progress.md, "Reglas → Líneas"; el resto de la cantidad de una línea, en este archivo. Los demás docs remiten al dueño en lugar de copiar.
  3. Los docs generados quedan sin tocar, y `web` y `vitest` pasan.
- Cuando armo una Sale in progress en el teléfono y ajusto la cantidad de una línea, tipeándola o moviéndola con − / +, quiero que lo que ingresé se conserve exactamente como lo ingresé y se chequee contra la Unit de ese Product, así guardo la venta confiando en la cantidad sin volver a ingresarla, aunque la fila se vuelva a dibujar mientras trabajo. (GH-1527 parte 1, base para cablear el `QuantityField` en la fila de una línea. Sirve al job del BRIEF "When I hand over an order…", juzgado por una Sale registrada desde el teléfono en menos de un minuto: una cantidad perdida o reformateada bajo el pulgar lo rompe. Ninguna pantalla monta el `QuantityField` y la Sheet de New sale no tiene ruta, así que el vendedor no ve nada nuevo hasta GH-1527 parte 2 y el flip de GH-496.) Criterios de éxito propios:
  1. Una cantidad ingresada en una línea sobrevive a que la fila se vuelva a dibujar (por ejemplo, al pasar entre la sección de la venta y los resultados de búsqueda), y la escritura de salir del campo ocurre exactamente una vez: nunca dos y nunca se pierde.
  2. Una línea que solo puede bajar se mueve solo con −: su cifra no se puede tipear ni se reformatea al salir, y el lugar vacío donde iría + deja la fila del mismo tamaño que una fila normal.
  3. Una cantidad cuenta como chequeada solo después de un intento de guardar, una edición de línea o una escritura que el campo marca como chequeada (salir del campo, o un paso dado después de eso); una escritura tipeada borra la marca. La Sale in progress nunca conoce Units ni hace cuentas con cantidades.
  4. Sin la opción nueva, el Quantity field se comporta exactamente como hoy; "todo fijo" (readOnly, o Unit null) conserva los dos pasos desactivados y nunca se supone una Unit.

# Líneas de New sale

## Qué es hoy

Una **Sale line** de la Sale in progress lleva un Product, el texto de su cantidad, un Gift y un Special price (sale-in-progress.md, "Líneas"). Desde la parte 2 de GH-1545, `web/src/sales/saleLines.ts` es el único módulo que lee, rechaza y mueve el texto de cantidad de una línea de New sale, y lo hace en la Unit del Product de esa línea (quantity.md, "Helpers de un campo de cantidad (front)").

Desde la parte 3 de GH-1545, la lista de Products de New sale (`NuevaVentaProductos` en el teléfono, `ProductResultsTable` en la computadora) se cotiza desde el único read de líneas, `lineRead` (`{ priced, refused }`, que da `useNewSalePricing`), y ya no desde la conversión propia del draft, que no miraba la Unit. `saleDraft.saleLineInputsOf` se borró, y el único que arma los inputs de precio es `saleLines.saleLineInputsOf`.

Desde la primera mitad de la parte 4 de GH-1545 (GH-1549 parte 1), la Sale in progress guarda en cada línea el texto que tipeó o movió quien vende (`quantityText`), ya no centésimos, y la conversión temporal de `useNewSalePricing` se borró. Los pasos − / + de la fila y el detalle de línea leen a través de `saleLines` con la Unit del Product de la línea. Se borraron `saleDraft.lineEditOf` y `saleDraft.lineEditChanged` de dos argumentos, `saleDraft.isQuantityHundredths`, `stepUp`, `stepDown` y `MAX_QUANTITY_HUNDREDTHS`. Ninguna ruta monta la Sheet de New sale hasta GH-496.

Desde la segunda mitad de la parte 4 (GH-1549 parte 2), el detalle de línea muestra el rechazo de cantidad recién al salir del campo o al tocar Done, Done siempre está activo, y `SALES_TEXT.lineQuantityInvalid` se borró.

Desde la parte 5 de GH-1545, sale-in-progress.md y quantity.md están de acuerdo con este archivo: sale-in-progress.md, "Reglas → Líneas", nombra las acciones del borrador y remite acá para leer, rechazar y mover la cantidad, y quantity.md, "Helpers de un campo de cantidad (front)", es el dueño del `too_large` del parse, del paso que no sube más allá y del orden de `quantityRefusal`.

Desde GH-1527 parte 1, la Sale in progress guarda la marca de chequeado que trae cada escritura de cantidad (`quantityWritten` con `checked`), el `QuantityField` tiene el modo `decreaseOnly` y `useDeferredBlur` corre una sola vez, al desmontar, el blur que tenía retenido. Es la base para montar el `QuantityField` en la fila de una línea (GH-1527 parte 2); todavía ninguna pantalla lo monta, y el vendedor no ve nada distinto.

Antes de la parte 2, la lógica de edición y de pasos de una línea no conocía la Unit: un Product por kilogramo y uno por unidad se trataban igual, 2,5 pasaba en `unit` y los pasos ignoraban los decimales de la Unit. Antes de GH-1527 parte 1, toda escritura de cantidad dejaba la línea sin chequear, así que la fila cableada habría mostrado una marca de chequeado siempre borrada o vieja, y una fila que se volvía a montar perdía la escritura de su blur.

## Reglas

### Cantidad de una línea: `lineQuantityOf`

- Es el único lugar que arma el texto de rechazo de la cantidad de una línea. Lee el texto con `parseQuantityInput(text, unit)` y lo rechaza con `quantityRefusal(parse, unit, 'positive')`, que le pasa `too_large` tal cual. Ningún componente ni hook arma o cambia ese texto.
- **Unit null**: una línea cuya Unit es null es una línea cuyo Product ya no se ofrece, por ejemplo porque se archivó, se eliminó o un cambio de fecha lo dejó afuera de la respuesta de products. Nunca es un Product sin Unit, porque todo Product tiene una Unit obligatoria (glosario: Unit). Se rechaza con la clave `sales:newSale.lineProductGone`, "This product is no longer available. Remove the line.", leída con `instanceText`. A esa línea nunca se le da una Unit por defecto, y `inputModeFor(null)` sigue siendo `'decimal'`.
- **Tope de tamaño**: no hay un chequeo propio de tamaño en la línea ni en el borrador. Lo cubre el `too_large` del parse compartido, con su texto y su lugar en el orden de `quantityRefusal` (quantity.md, "Helpers de un campo de cantidad (front)"). `MAX_QUANTITY_HUNDREDTHS` se borró en la parte 4; los tests usan `QUANTITY_CEILING_HUNDREDTHS - 1` de `domain/stockUnit` como la mayor cantidad admitida.
- Un estrechamiento de tipo inalcanzable (un parse que `quantityRefusal` aceptó y que no es un valor) tira `Error('quantityRefusal accepted a parse that is not a value')`; nunca muestra un texto.

### Borrador: `DraftLine`

- `DraftLine` es `{ productId, quantityText, quantityChecked, gift, specialPrice }`. `draftLineOf(productId)` es el único que la arma: siembra `'1'`, sin chequear, sin Gift ni Special price.
- `productAdded` agrega esa línea y no hace nada si el Product ya está en la Sale. El + de la fila es la única forma de subir una cantidad; agregar de nuevo el Product ya no la sube.
- `quantityWritten { productId, text, checked }` guarda el texto exactamente como llega (por ejemplo `'1,50'`, `'0,'` o vacío) y guarda `quantityChecked: checked` (desde GH-1527 parte 1; antes siempre la dejaba sin chequear). No hay otra acción que escriba una cantidad, y no hay acción `typeQuantity`.
- **`quantityChecked`**: lo pone un intento de guardar, una edición de línea o una escritura que el campo marca como chequeada (su blur, o un paso dado después de uno); lo borra una escritura tipeada. El reducer solo guarda lo que le llega: no decide la marca, no importa ninguna Unit y no hace cuentas con cantidades.
- `saveAttempted` marca chequeadas todas las líneas.
- `lineEdited { productId, edit: LineEdit }` escribe `quantityText`, `gift` y `specialPrice` del `LineEdit` y marca la línea chequeada. Conserva el chequeo de Gift con Special price y el de `isSpecialPrice`.
- `lineBufferOf` siembra el buffer del detalle con el `quantityText` tal como está guardado.
- `quantityText` nunca se recorta ni se reformatea en ningún lugar.
- `quantityChecked` solo se guarda: ninguna pantalla lo lee y nada llama todavía a `attemptSave`. Su primer lector lo decide GH-496.
- `saleDraft.ts` no importa nada de `format/quantity`, `copy/readers` ni `domain/units` (lo vigila el guard, regla 6), y sigue reexportando `isSpecialPrice`.
- `useSaleDraft` expone `writeQuantity(productId, text, checked)`, `attemptSave()` y `editLine(productId, LineEdit)`. `writeQuantity` despacha `quantityWritten` con los tres valores. No tiene acciones de paso ni de cantidad tipeada, no calcula pasos y no chequea ninguna Unit.
- **Quién pasa qué `checked`**: un llamador que da un paso (el − o el + de la fila) pasa el `quantityChecked` actual de la línea, así un paso nunca pone ni borra la marca por su cuenta; una escritura tipeada pasa false. No queda ningún llamador ni test con la forma de dos argumentos (tsc).

### Edición de una línea: `LineEdit` y `lineEditOf`

- `LineEdit` es un tipo marcado `{ quantityText, gift, specialPrice }` que solo arma `lineEditOf`; nunca se castea, tampoco en el soporte de tests.
- `lineEditOf(buffer { quantityText, gift, specialText }, unit: Unit | null, format)` da `{ ok: true, edit }` o `{ ok: false, refusal }`, con un solo rechazo:
  1. `{ kind: 'quantity', text }`: la cantidad no pasa `lineQuantityOf`, y el texto es el que da `lineQuantityOf`;
  2. `{ kind: 'giftWithSpecial' }`: Gift con cualquier texto de Special price no vacío;
  3. `{ kind: 'specialZero' }`: un texto de Special price no vacío que no se lee como dinero o que da 0 o menos.
- La parte de Gift y Special price la decide `giftAndSpecialOf(buffer, format)`, compartida por `lineEditOf` y `lineEditChanged` y exportada desde GH-1549 parte 2 para que el detalle de línea muestre el rechazo de Special price aparte del de cantidad, sin cambiar su comportamiento.
- Reusa `isSpecialPrice`, definido en `saleLines.ts`. Un texto de Special price vacío es ningún Special price, no un rechazo.
- Ejemplos: 2,5 se rechaza en `unit`, 1,25 pasa en `kilogram`, y `10000000000000` en `unit` se rechaza con el texto de `quantityRefusal({kind:'too_large'}, 'unit', 'positive')`.

### ¿Cambió la línea?: `lineEditChanged`

- `lineEditChanged(line { quantityText, gift, specialPrice }, buffer, unit | null, format)` dice si lo tipeado en el detalle de línea difiere de la línea.
- Un buffer rechazado cuenta como cambio.
- Las cantidades se comparan por valor leído en la Unit de la línea: 1,5 y 1,50 en `kilogram` son iguales, así que pasar de una a la otra no pide descartar.
- Con Unit null, cualquier texto distinto del de la línea cuenta como cambio; con el mismo texto, la Unit null no cuenta como cambio por sí sola; deciden el Gift y el Special price.

### Pasos: `lineStepOf`

- `lineStepOf(text, unit: Unit | null)` da `{ up: string | null; down: string | null }`.
- Los dos son null cuando `lineQuantityOf` rechaza el texto: eso cubre una Unit null, un texto vacío y 0.
- Si no, usa `stepQuantity(parse, 'positive')` y escribe cada resultado permitido con `formatQuantityFigure`. Un paso mueve exactamente 1 en la Unit del Product y nunca deja una línea en 0 ni la saca: `lineStepOf('1', 'unit')` da `{ up: '2', down: null }`. Un + que pasaría el tope del parse no da paso (quantity.md, "Helpers de un campo de cantidad (front)").

### Fila de una línea en el teléfono (`NuevaVentaProductos`, lineRow)

- La Unit de la fila es la del Product en la respuesta de products, o null si ya no viene; `lineStepOf(line.quantityText, unit)` se llama una vez por render.
- **−**: siempre está. Se desactiva exactamente cuando `down` es null (por ejemplo en 1 o en una línea rechazada) y, activo, escribe `down` con `writeQuantity(productId, down, line.quantityChecked)`. Nunca saca una línea.
- **+**: la regla noPlus de siempre (línea sin precio o rechazada) lo oculta y deja el espacio vacío `nv-productos__paso-vacio`. Donde se muestra, se desactiva exactamente cuando `up` es null y, activo, escribe `up` con `writeQuantity(productId, up, line.quantityChecked)`.
- **Cifra**: la fila imprime `line.quantityText` exactamente como está guardado ("1,50", "0,"), sin recortar, redondear ni reformatear, dentro de `cifra-n` para que siga en Tabular figures.
- La línea de rechazo de la parte 3 bajo una fila rechazada no cambia.
- Ejemplo: después de un + que deja "2" y un cambio de fecha que saca el Product de la respuesta, el − queda desactivado, el lugar del + queda vacío y la fila sigue imprimiendo "2".

### Base para el `QuantityField` en la fila (GH-1527 parte 1)

Las reglas generales del `QuantityField` y de `useDeferredBlur` viven en quantity.md, "QuantityField (front)". Esta parte les suma dos cosas que la fila de una línea necesita, sin que ninguna pantalla las monte todavía.

- **`decreaseOnly`** (prop opcional de `QuantityField`, false por defecto). Con la prop puesta:
  - el input es readOnly y el blur no hace nada: la cifra no se puede tipear ni se reformatea al salir;
  - − se activa según `stepQuantity(parse, floor).down` y escribe por `onTextChange`, conservando el checked actual;
  - + se reemplaza por `<span className="quantity-field__step-empty" aria-hidden="true" />`, del mismo tamaño de 44x44 que un paso; su regla vive en `web/src/styles/app.css` junto a `.quantity-field__step`, solo con tokens, así la fila mide lo mismo que una fila normal y nada se corre bajo el pulgar.
  - `readOnly` conserva su sentido (todo fijo, los dos pasos desactivados) y una Unit null sigue todo fija; nunca se supone una Unit.
  - Sin la prop, el `QuantityField` se comporta exactamente como antes.
  - El componente sigue siendo genérico: no importa nada de `web/src/sales` ni de `web/src/screens`.
  - Qué línea recibe el modo y por qué lo decide la parte que lo conecta, contra esta definición.
- **Flush de `useDeferredBlur` al desmontar**: si al desmontar hay un blur retenido (un listener de liberación o un frame pendiente), los descarta y corre una sola vez, de forma sincrónica, el último callback; nunca lo vuelve a correr después. Antes solo los descartaba, así que una fila que se vuelve a montar (se dibuja en la sección de la venta y en los resultados de búsqueda) perdía la escritura de su blur.
- **front-exclude**: `QuantityField` conserva su entrada en `web/scripts/docs/front-exclude.json`; la saca la parte que lo conecta (D-62e6dc23).
- **Dibujo**: el lugar vacío de 44x44 es una regla del componente y no se ve en ninguna pantalla. La primera pantalla que lo muestre lleva el chequeo contra el dibujo, y cualquier diferencia va al dueño entonces.

### Detalle de línea (`LineDetailSheet`)

- Recibe `unit: Unit | null`, y su `inputMode` es `inputModeFor(unit)`. `NewSaleSheetHost.tsx` le pasa la Unit del Product de la línea según la respuesta de products, o null, y nunca una por defecto.
- Arma y compara con `saleLines.lineEditOf(buffer, unit, format)` y `saleLines.lineEditChanged(line, buffer, unit, format)`, y aplica con `editLine`. `lineEditOf` es la única compuerta de Done.
- Los dos rechazos se calculan por separado, así una cantidad mala todavía no tocada no tapa un rechazo de Special price:
  - el de cantidad sale de `saleLines.lineQuantityOf(buffer, unit)`: 2,5 se rechaza en `unit`, 1,25 pasa en `kilogram`, y una línea con Unit null muestra `lineProductGone` y ofrece Remove line;
  - el de Special price sale de `saleLines.giftAndSpecialOf(buffer, format)` cuando su rechazo es `specialZero`, con el texto `SALES_TEXT.specialPriceAboveZero`.
  - Cada rechazo tiene su propio id: el `aria-invalid` y el `aria-describedby` de cada campo apuntan solo a su propio rechazo, así que con los dos rechazados cada uno queda bajo su propio campo.
- **Cuándo se ve el rechazo de cantidad** (desde GH-1549 parte 2):
  - El rechazo (`FieldRefusal` bajo "Quantity", con `aria-invalid` y `aria-describedby`) se muestra solo mientras está puesta la marca local `quantityTouched`.
  - La marca se pone en el `onBlur` del campo de cantidad y al tocar Done, y cada `onChange` del campo la borra. Así, tipear "0," y después "5" nunca muestra un rechazo.
  - La marca vive solo mientras la Sheet está abierta: cada apertura del detalle arranca sin rechazo a la vista.
  - Una línea cuyo Product ya no está (Unit null) se abre callada. Su `lineProductGone` aparece después de un blur o de Done, y Remove line siempre está en pantalla.
- **Done**:
  - Siempre está activo.
  - Con cualquier rechazo (de cantidad o de Special price), pone la marca, no aplica nada, no llama a `onDone` y deja la Sheet abierta.
  - Si no hay rechazo, aplica la edición, o se cierra con null cuando nada cambió. Done y Remove line cierran la Sheet una sola vez: el primero que llega gana, y un segundo toque no dispara nada.
  - Después de un Done rechazado no se mueve el foco.
  - Enter o Go del teclado no tienen ningún comportamiento nuevo.
- **Special price**:
  - Su rechazo se sigue mostrando en vivo, como antes.
  - Con los dos rechazados, Done muestra el rechazo de cantidad al lado del de Special price.
- **Salir sin parpadeo** (ref `leaving`):
  - Close, Remove line y Done van cada uno dentro de un span con clase `linea-detalle__salida`. El span tiene `display: contents` (en `app.css`, junto a los estilos de la Sheet, así que no dibuja nada y cada botón conserva su disposición y su área tocable) y un `onPointerDownCapture` que pone `leaving` en true.
  - Mientras `leaving` es true, el `onBlur` no pone la marca. Así, presionar uno de esos botones no hace parpadear el rechazo ni mueve el botón bajo el dedo. Una presión en Done con una cantidad rechazada muestra el rechazo recién al soltar, por el propio Done.
  - `leaving` se reinicia en el `onChange` y el `onFocus` del campo, al cerrarse la Sheet (settle) y en Done; nunca al soltar el puntero.
  - Una presión que se va del botón, seguida de un nuevo foco en el campo y un blur, sí muestra el rechazo.
  - Pasar con Tab del campo a Remove line muestra el rechazo y mueve el botón; el foco se mueve con él. Es conocido y aceptado.
  - `Boton` no cambia.
- **Sin cambios**:
  - Las etiquetas "Quantity" y "Remove line".
  - La confirmación de descarte de Close (`touched={changed}`): un buffer rechazado sigue contando como cambio.
- **Dibujo**: el momento del rechazo y el Done siempre activo no tienen dibujo aprobado contra el cual compararse (ver "Pantalla"). Son lo que el dueño ve al aprobar el dibujo del detalle de línea antes de GH-496. Cualquier diferencia que se encuentre entonces va al dueño como desvío, y ningún rol la resuelve. Con el teclado del teléfono abierto, el rechazo después de un Done rechazado puede quedar fuera de la vista; el manejo de foco o de scroll queda afuera de esta capacidad hasta entonces.

### Lista de Products de New sale, cotizada desde `lineRead`

- **Una sola respuesta**:
  - `readLinesOf` lee las `DraftLine` directamente, sin ninguna conversión de centésimos a texto.
  - `pricedDraftLines` recibe `lines: readonly PricedLine[]` y las cotiza con `saleLines.saleLineInputsOf`.
  - `pricedRows` recibe `lineRead: LineRead` y `nameOf`, ya no el draft, y no tiene ningún parámetro `draftIds`. Saca los ids de la Sale solo del `lineRead`: primero los de `priced`, después los de `refused`. Arma una fila por cada uno, con el nombre que da `nameOf` (el último conocido) y el Stock en null si la vista de Stock no tiene fila, y después una fila por cada Product listado, sin archivar y que no está en la Sale. El orden lo decide después `visibleRows`, por nombre.
  - `NuevaVentaProductos` recibe `lineRead` y `nameOf`, y saca sus `priceInputs` de `saleLineInputsOf(lineRead?.priced ?? [])`. Los precios de las líneas de la Sale siguen saliendo de `pricing.sale.lines`.
  - `ProductResultsTable` recibe `lineRead: LineRead | null` y `nameOf` por props, y nunca llama a `readLinesOf`. Mientras `lineRead` es null muestra su línea de carga de siempre, que no es un estado nuevo: `lineRead` es null solo mientras los Products no cargaron. Un Enter o un Add sobre un Product que ya está en la Sale no hace nada: la línea sigue en "1".
  - `NuevaVentaSheet.tsx` y `NewSaleSheetHost.tsx` pasan el `lineRead` y el `nameOf` de `useNewSalePricing`.
  - Se da por hecho que toda línea del draft viene de un Product que la lista mostró, así que `nameOf` siempre lo conoce.
- **Línea rechazada**:
  - Un Product cuya línea está en `lineRead.refused` tiene `pricing: null` sea cual sea el Customer type, aunque el tipo esté pendiente.
  - En el teléfono, una vez que las lecturas están listas (`status` `ready`), su fila muestra la marca "No price" con su Attention icon, sin + y nunca con la marca Loading. Conserva el último nombre conocido del Product, que da `nameOf` y reemplaza al nombre de respaldo `common:noLongerAvailable`.
  - Debajo, enseguida y sin tocar nada, va una línea `FieldRefusal` con el Attention icon. Su texto es el `refusal` de la entrada en `lineRead.refused`, impreso tal cual. Ese texto lo arma solo `lineQuantityOf`.
  - La línea va dentro del `li` de la fila, en su propio bloque. La fila es una columna (`nv-productos__fila--linea`), y el nombre, el precio y el stepper van en su propia línea flex (`nv-productos__linea`), con 44 px de alto tocable. La línea de rechazo nunca comparte renglón con el nombre, ocupa todo el ancho y se parte en varios renglones si hace falta.
  - Un Product que la respuesta de products ya no trae, por ejemplo después de un cambio de fecha, se lee "This product is no longer available. Remove the line.".
  - La fila muestra dos Attention icons, uno en "No price" y otro en la línea de rechazo. Que queden los dos lo decide el dueño.
- **Mientras llega la respuesta de una fecha**: con las lecturas refrescando (`status` distinto de `ready`), una línea rechazada muestra la marca Loading, sin + y sin el texto del rechazo, porque el read puede cambiar con la respuesta. El texto aparece cuando las lecturas vuelven a estar listas.
- **Línea con precio sin respuesta**: una línea que está en `priced` y que el cálculo de precio dejó sin respuesta sigue tirando un error en `pricedRows`. Nunca se muestra como "No price".
- **Controles**: una fila rechazada pierde su +, en lugar del cual queda un espacio vacío (`nv-productos__paso-vacio`), y su − se muestra desactivado porque `lineStepOf` no da paso para un texto rechazado. Una línea sin precio en 1 tampoco tiene paso en la fila: el − está desactivado y el + oculto, así que la salida es el detalle de línea. El toque que abre el detalle de la línea queda como está, y no se agrega ningún control.
- **Otras filas**: las filas que no están en la Sale conservan `rowPrices` sobre la Bulk basis de las líneas con precio, y solo de ellas. Una línea rechazada no suma nada para el Bulk minimum, así que dos líneas que llegan al Bulk minimum solo junto con ella se cotizan a precio de lista, igual que después de sacarla.
- **Cargando**:
  - En el teléfono, una línea de la Sale que todavía no tiene resultado muestra la marca Loading compacta en la celda del precio y conserva su +, salvo que esté rechazada. Nunca se muestra un precio "por ahora".
  - Mientras `lineRead` es null, las filas que no están en la Sale muestran su precio como si ninguna línea contara para el Bulk minimum, y pueden pasar al Bulk price cuando el read responde.
- **Búsqueda y orden**: una fila rechazada sigue las reglas normales de búsqueda y orden de la lista y no queda fija arriba. Con una búsqueda activa, también son candidatas las líneas cuyo Product ya no viene en la respuesta de products: se buscan por su último nombre conocido y se muestran como fila de línea, nunca entre los más vendidos. No hay conteo ni resumen de rechazos: cada fila y cada línea explican lo suyo.

### Guardar

- El cuerpo de una Sale se arma solo con `pricing.complete.lines`, y `complete` es null mientras alguna línea esté rechazada, así que una Sale con una línea rechazada (una Unit null incluida) no se puede guardar hasta sacar esa línea. Es la red de seguridad: aunque un rechazo no se esté mostrando, una cantidad inválida nunca se guarda.
- El cuerpo manda el valor leído de la cantidad (una línea tipeada `'1,50'` en `kilogram` manda 1.5), nunca el texto.
- La Bulk basis se sigue calculando exacta en el tope: dos líneas de `9999999999999,99` dan una `bulkBasisOf` de 1999999999999998.

### Guard de arquitectura (`web/src/architecture/newSalePricingGuard.ts`)

- **Regla 6** (desde GH-1549 parte 2):
  - Después de `withoutComments`, `sales/saleDraft.ts` no tiene ningún especificador de módulo (un texto entre comillas simples, dobles o invertidas) que termine en `/format/quantity`, `/copy/readers`, `/copy/readers/<x>` o `/domain/units`. Vale para un `import`, un `import type`, un `export … from`, un import de varias líneas, un `import()` dinámico y un `require()`. El infractor se informa como `src/sales/saleDraft.ts: quantity module import in saleDraft`.
  - Casos infractores: un import de `formatQuantityFigure` desde `'../format/quantity'`, un `import type` de `Unit` desde `'../domain/units'`, un export de `quantityRefusal` desde `'../copy/readers/quantityRefusal'`, un import de varias líneas desde `'../format/quantity'` y un `import('../domain/units')` dinámico.
  - Caso limpio: el código real de `saleDraft`.
- **Regla 7**:
  - En un archivo que no es de test bajo `src/sales/` o `src/screens/ventas/`, `parseQuantityInput`, `stepQuantity` y `formatQuantityFigure` (el texto de un paso) aparecen solo en `sales/saleLines.ts`. Los archivos de test (`*.test.*`) y `src/test/` quedan exentos.
  - `useNewSalePricing.ts` no tiene excepción: un código de `useNewSalePricing.ts` que nombra `formatQuantityFigure` es un caso infractor.
- El cast `as PricedLine`, y cualquier cast a `LineEdit`, aparece solo en `sales/saleLines.ts`, tests incluidos, y `readLinesOf(` se llama fuera de los tests solo en `sales/useNewSalePricing.ts` y `sales/saleLines.ts`.

### Texto

- La única oración propia de esta capacidad es `sales:newSale.lineProductGone`, "This product is no longer available. Remove the line.". Vive en los catálogos `en` y `en-XA` del Copy module y en la línea de base que el Copy module exige para las claves de `sales`. Nunca va a `copy/refusalKeys.json` ni a las líneas de base de `refusals`, porque no es un código de rechazo del backend.
- Sigue los Writing standards. Si supera `REFUSAL_AIM`, va a `LONG_REFUSALS` con sus dos oraciones, sin acortarla.
- Desde la parte 3 se muestra bajo la fila de un Product rechazado en la lista de Products, con el Attention icon, y la lista reusa "No price". El detalle de línea muestra el rechazo de cantidad que da `lineQuantityOf` (`lineProductGone` incluido).
- Desde GH-1549 parte 2, `SALES_TEXT.lineQuantityInvalid` no existe: se borraron la clave, su entrada en la lista de ayuda de `copy/sales.ts` y su línea en `web/src/copy/en.baseline.json`, y ningún archivo que no sea de docs la nombra. No se agrega ni se cambia ninguna oración.
- GH-1527 parte 1 no agrega ni cambia ninguna clave de copy: el lugar vacío de `decreaseOnly` es `aria-hidden` y no tiene texto.

### Pantalla

`NuevaVentaProductos` tiene `route: null` en el registro de pantallas hasta GH-496, así que no tiene Screen image ni Design capture lado a lado. Tres estados no tienen dibujo aprobado y van al dueño antes de GH-496, según la regla del 2026-12-03: la marca Loading por fila, "No price" sin + y la línea de rechazo bajo la fila. El detalle de línea no tiene fila en el registro de pantallas ni dibujo aprobado, y su aprobación también se le debe al dueño antes de que GH-496 lo monte. Esa aprobación incluye el momento del rechazo de cantidad (al salir del campo o con Done) y el Done siempre activo. Mientras tanto quedan sin verificar contra un dibujo.

El dueño aceptó el 2026-12-15 (GH-1549, decisión 1) dos diferencias con `docs/product/design-system/pantallas/NuevaVentaProductos.dc.html`:
1. La fila imprime el texto de cantidad tal como se tipeó o se movió ("1,50", "0,"), donde el dibujo muestra una cifra formateada.
2. El − siempre se muestra, desactivado cuando no puede moverse y sin sacar nunca la línea; el + queda detrás de un espacio vacío en una línea sin precio o rechazada y, donde se muestra, se desactiva cuando no puede moverse.

El lugar vacío de `decreaseOnly` (GH-1527 parte 1) no se ve en ninguna pantalla; la primera que lo muestre lleva el chequeo contra el dibujo.

## Fuera de esta capacidad

- El título del detalle de línea en `NewSaleSheetHost.tsx`, que todavía usa el respaldo `noLongerAvailable`.
- El primer lector de `quantityChecked` y llamar a `attemptSave`: los decide GH-496.
- Montar el `QuantityField` en la fila de una línea y decidir qué línea recibe `decreaseOnly`: GH-1527 parte 2.
- Montar la Sheet de New sale en una ruta: es de GH-496. No se agrega nada a la Navigation.
- Cualquier comportamiento de Enter o de foco en el detalle de línea, cambios al flujo de descarte, y que el rechazo de Special price espere al blur.
- `NuevaVenta.tsx`, `pricing.ts`, `Boton.tsx` y `web/src/mobile-standard/offenders` no cambian.
- No hay otros casos de Unit desconocida, ni textos o controles nuevos, ni un resumen de rechazos.
- Qué muestra la barra "Ver la venta" mientras hay una línea rechazada.

## Métricas

- **Éxito del job** (se mide cuando GH-496 monta la Sheet): una Sale se sigue registrando desde el teléfono en menos de un minuto (BRIEF), y ninguna Sale line guardada tiene una cantidad que la Unit de su Product no admite.
- **Parte 2**: cero lugares, fuera de `sales/saleLines.ts`, que lean, rechacen o muevan una cantidad de línea bajo `src/sales/` o `src/screens/ventas/` (lo cuenta el guard, regla 7). Todos los tests de `saleLines.test.ts` y del guard en verde, y `copyLimits.test.ts` en verde con la oración nueva.
- **Parte 3**:
  - Cero precios en la lista de Products para un Product de la Sale que no salgan de `lineRead.priced`, y cero llamadas a `readLinesOf(` fuera de `useNewSalePricing.ts` y `saleLines.ts`.
  - Con las lecturas listas, toda línea rechazada muestra "No price" y su rechazo sin tocar nada, y nunca la marca Loading (test de pantalla "a date change that drops a Product refuses its line", que cubre también el paso por el refresco).
  - Con una línea rechazada, las otras filas dan el mismo precio que sin ella (`productRows.test.ts`).
- **Parte 4, primera mitad**:
  - Cero conversiones de centésimos a texto de cantidad en New sale: `quantityText` se guarda y se imprime tal cual (`saleDraft.test.ts`: `'1,50'`, `'0,'` y vacío se conservan exactos).
  - Cero formas de sacar una línea con el −, y cero formas de subir una cantidad fuera del + de la fila (`NuevaVentaProductos.test.tsx`: − desactivado en 1, + de '1' a '2'; `saleDraft.test.ts`: dos `productAdded` dejan '1' y una línea).
  - Cero textos de rechazo de cantidad fuera de `lineQuantityOf` en el detalle de línea (`LineDetailSheet.test.tsx`: 2,5 rechazado en `unit`, 1,25 aceptado en `kilogram`, Unit null con `lineProductGone` y Remove line), y cero Units por defecto en `NewSaleSheetHost.tsx`.
- **Parte 4, segunda mitad**:
  - Cero rechazos de cantidad a mitad de tipeo. `LineDetailSheet.test.tsx` lo cubre con estos casos:
    - después de un blur, "0," y después "5" no muestran rechazo y Done lo aplica;
    - vaciar el campo y salir muestra "Enter a quantity above 0.", ligado al campo;
    - un Product que ya no está se abre callado, rechaza 1 después de Done, deja la Sheet abierta y ofrece Remove line;
    - con un Special price rechazado, Done no llama a `onDone`;
    - con una cantidad mala sin tocar y un Special price malo, el de Special price se ve enseguida y, después de Done, los dos, cada uno con su propio id.
  - Cero parpadeos al salir: una presión de `userEvent.pointer` en Remove line, un blur y la suelta no muestran rechazo y llaman a `onRemove` una vez. Una presión que se va del botón, un nuevo foco y un blur sí lo muestran. Una presión en Done con una cantidad rechazada no muestra nada antes de soltar y, al soltar, muestra el rechazo sin llamar a `onDone`.
  - Cero referencias a `lineQuantityInvalid` en archivos que no son de docs.
  - Guard en verde: la regla 6 con sus casos infractores y el caso limpio, y la regla 7 con el caso infractor de `formatQuantityFigure` en `useNewSalePricing.ts`.
- **Parte 5** (solo docs):
  - Cero menciones de las reglas retiradas en sale-lines.md, sale-in-progress.md y quantity.md: `typedQuantity`, `quantityTyped`, `stepUp`, `stepDown`, `quantityHundredths` en `lineEdited`, el agregado repetido que sube la cantidad, el − que saca la línea desde 1 y el tope de 13 dígitos en el borrador.
  - Cada regla de la cantidad de una línea aparece una sola vez, en su doc dueño; los demás remiten.
  - Cero cambios en `docs/architecture/generated/**`, `docs/api/**` y `docs/architecture/decisiones.md`, y `web` y `vitest` en verde.
- **GH-1527 parte 1** (base, sin montar), medida con vitest, Testing Library, tsc y búsqueda en el repositorio:
  - criterio 1: con un blur retenido bajo un puntero y después un desmontaje, llamadas al callback durante el desmontaje: exactamente 1; llamadas posteriores (después de `pointerup`, `click`, `pointercancel` o del frame pendiente): 0 (test de `useDeferredBlur`);
  - criterio 2, con `decreaseOnly`: botones + en el DOM: 0; lugares `quantity-field__step-empty`: 1; inputs no readOnly: 0; blurs que reformatean la cifra: 0; el − mueve según `stepQuantity(parse, floor).down` y conserva el checked actual (`QuantityField.test.tsx`); diferencias de ancho o alto entre el lugar vacío y un paso: 0 (`QuantityField.css.test.ts`);
  - criterio 3: tests del reducer en verde (checked true se guarda, false lo borra, pasar el checked actual lo conserva); imports de Unit o de módulos de cantidad en `saleDraft.ts`: 0 (guard, regla 6); llamadores o tests de `writeQuantity` con dos argumentos: 0 (tsc);
  - criterio 4: tests de `QuantityField` existentes cambiados por esta parte: 0, todos en verde; campos readOnly o con Unit null con algún paso activo: 0; imports desde `web/src/sales` o `web/src/screens` en `QuantityField.tsx` o `useDeferredBlur.ts`: 0;
  - alcance: archivos cambiados en `NuevaVenta.tsx`, `web/src/mobile-standard/offenders`, docs generados y claves de copy: 0; entradas de `QuantityField` sacadas de `front-exclude.json`: 0; pantallas que montan `QuantityField`: 0.
