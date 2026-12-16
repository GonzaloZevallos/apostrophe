## Jobs

**Cuando** cambio para quién es una venta en curso y eso cambia lo que cuestan algunas líneas, **quiero** una línea simple que me diga qué precios rigen ahora, **para** cotizar y guardar el total sin abrir cada línea para revisarla. (Parte 3 de GH-866, recorte de #1352 en GH-1419: la sirve el **Re-pricing note** de la Sheet de New sale. Es un caso de la primera historia de BRIEF, "una venta se registra desde el teléfono en menos de un minuto": un total que se mueve sin aviso hace que la vendedora frene a revisar o que lo cotice sin revisarlo. No es un trabajo nuevo, y ninguna vendedora lo ve hasta el flip de GH-496).

## Qué es

El **Re-pricing note** es una sola línea atenuada, debajo de la fila de Customer de la Sheet de New sale, que dice qué precios rigen después de un cambio real de Customer que movió el precio de alguna línea: "Prices for {type} applied" o "List prices applied". Es solo del front, vive en memoria mientras esa apertura de New sale está abierta y nunca se guarda.

Hoy, cuando la vendedora cambia el Customer, el total se mueve sin aviso: o no lo nota, o revisa las líneas a mano. El aviso es la única señal nueva; no hay marcas por línea, porque cada línea ya guarda su propia Pricing rule. Es un supuesto de la entrevista, no verificado; otro no cambiaría lo que se construye.

Hasta el flip de GH-496 ninguna ruta monta el Anfitrión de New sale ni la Sheet de New sale (siguen en `web/scripts/docs/front-exclude.json`, D-62e6dc23), así que el aviso se prueba solo con tests unitarios y del anfitrión a nivel de `fetch`. No hay ruta, constante de build, parámetro de consulta, bandera de ventana ni hook `data-*` solo para tests.

## Reglas

### Cambio real de Customer

- `isRealCustomerChange(prevId, nextId)`, pura y en `web/src/sales/newSaleView.ts`: verdadero para otro id (de ninguno a un Customer incluido) o para ninguno cuando había uno; falso para el mismo id otra vez y para ninguno a ninguno.
- Elegir un Customer por primera vez en una venta con líneas, o sacarlo mientras hay líneas, es un cambio real. Un cambio en una venta sin líneas no mueve ningún precio, así que no hay aviso.
- Elegir otra vez el mismo Customer no es un cambio: un aviso ya mostrado sigue ahí.

### Decisión

- La decide `repricingLatchStep(latch, input)`, un paso puro en `web/src/sales/newSaleView.ts`, sobre el estado `RepricingLatch`: `{kind:'idle'} | {kind:'waiting', before: PricedSale | null, key} | {kind:'shown', note} | {kind:'none'}`.
- El estado es del anfitrión (`useState` en `NewSaleSheetHost.tsx`): termina con esa entrada de ruta y ningún cierre de una Sheet apilada lo reinicia.
- El cambio real se detecta solo en `onChosen`, contra `committedRef`: el Customer, el precio y la clave del último render confirmado, nunca los de un closure. Así, un Customer guardado desde Create customer mientras la lectura de tipos sigue cargando se juzga contra el precio que la pantalla mostró por última vez.
- Un cambio real siempre arranca un `waiting` nuevo, que reemplaza a `shown` o `none`: un aviso anterior se va en el acto, y el aviso siempre describe el último cambio real.
- `before` es el precio calculado de ese último render confirmado (`pricing.sale` si estaba `priced`, si no `null`) y nunca se vuelve a calcular. `key` es `pricingKeyOf(draft.state)`, que no incluye al Customer.
- Mientras espera, una clave distinta (una edición de línea, de fecha o de cualquier otra cosa que cambie el precio) da `none`: la edición cancela la decisión.
- Mientras espera, cuando el Customer efectivo que da `useNewSalePricing` es `known` o ninguno, el precio está `priced` y ya se conoce el interruptor Customer types, decide una sola vez con `repricingNoteOf`: no nulo da `shown`, nulo da `none`. Un `before` nulo (el Customer anterior estaba pendiente) da `none`. En cualquier otro caso sigue esperando.
- `idle`, `shown` y `none` ignoran los cambios de clave y vuelven tal cual (la misma referencia).
- Si algún precio se movió lo decide solo `linesRepriced`, mediante `repricingNoteOf`; ningún componente multiplica, suma ni compara dinero.
- El anfitrión aplica el paso durante el render como un borde de estado: hace setState solo cuando el resultado no es el mismo valor, sin ningún efecto.

### Tipo desconocido y lectura fallida

- Mientras el tipo del Customer es `typePending` o `failed`, el aviso espera; nunca dice "List prices applied" como suposición.
- Mientras la lectura de Customer types está fallida no hay aviso: el estado de falla propio de la fila es la única señal.
- Si la lectura se recupera mientras el aviso sigue esperando y no se editó ninguna línea, decide entonces, contra el precio de antes del cambio. Eso no contradice la regla de sale-in-progress.md de que pasar de tipo desconocido a conocido no muestra aviso: sin un cambio real de Customer, la llegada de un tipo nunca arranca una decisión.
- Una lectura que nunca se asienta deja el aviso esperando; lo termina un nuevo cambio real o una edición de línea.

### Qué dice

- "Prices for {type} applied" para un Customer con Customer type, o "List prices applied" para uno sin tipo o sin cliente: nombra la fuente de precios del Customer con las palabras de la línea de precios de la fila.
- No promete que toda línea use esa fuente: las líneas con Bulk price (que gana un empate), Special price, Gift o List price (porque el tipo no tiene precio para ese Product) conservan su propia Pricing rule, y el aviso no las menciona. El Special price y el Gift se conservan en un cambio de Customer.
- Después de "No customer", "List prices applied" queda justo debajo de la línea "List prices" de la fila y casi la repite; se acepta así.
- Con el interruptor Customer types apagado nunca hay aviso.
- Con el Customer anterior pendiente el total puede moverse sin aviso: ahí el silencio no prueba que nada se movió, y la vendedora lo ve en los precios de las líneas.

### Cuánto dura

- Un aviso mostrado sigue ahí con las ediciones de línea y al abrir o cerrar la Collect Sheet; después de una edición grande puede leerse como viejo, y es lo especificado.
- Se va con el próximo cambio real de Customer, que muestra el suyo solo si movió un precio, y cuando se cierra esa New sale: una apertura nueva arranca sin aviso.

## En pantalla

- `NuevaVentaSheet` recibe la prop opcional `repricingNote` y la dibuja como un solo `<p class="nv-cliente__aviso" role="status">`, justo después de la fila de Customer, debajo de la línea de precios propia de la fila y sin reemplazarla nunca.
- Va a todo el ancho debajo de la fila, no en la columna de texto junto a "Change".
- Justo después del aviso van, cuando corresponden, los avisos de la lectura de Customer types de la fila: sin conexión (`SinConexion`) o error del servidor (`ErrorGenerico`). El Re-pricing note nunca los reemplaza ni los contiene; los dos juntos todavía no se vieron en un teléfono.
- Estilo: 14 px en `var(--tinta2)`, el mismo tamaño y token que la línea de precios de la fila, con `margin: 0`; solo tokens de diseño, igual en claro y oscuro.
- Es texto simple: sin pill, chip, ícono, Attention icon, botón, borde ni tarjeta; no recibe foco y no se puede tocar.
- Sin aviso no hay marcador ni hueco reservado: la fila se ve exactamente como antes. Mientras espera, también.
- Un nombre de tipo largo (hasta 40 caracteres) pasa a una segunda línea y nunca se recorta, y lo de abajo baja una línea: el aviso no es una de las líneas de la fila (no usa `.nv-cliente__linea`), así que la regla de puntos suspensivos de la fila no se le aplica. El nombre y la línea de precios de la fila conservan sus puntos suspensivos.
- La excepción del ajuste de línea cubre solo la regla de puntos suspensivos por nombre largo, nunca el scroll horizontal (`h-scroll`): el elemento del aviso envuelve con `overflow-wrap: anywhere`, así que un nombre largo sin espacios se parte donde haga falta y nunca desplaza la Sheet de costado.
- El aviso se inserta ya con su texto dentro de una región `role="status"`, así que algunos lectores de pantalla pueden no anunciarlo; queda anotado para la revisión del flip de GH-496.
- No tiene Design capture ni Screen image hasta el flip: el tamaño, el contraste, el ajuste y el Mobile check se miden recién en el teléfono en la revisión de GH-496. Ningún dibujo aprobado muestra el aviso, ni mostrado ni partido en dos líneas; el chequeo contra Human Design 1 (A) queda `unverified`, partirlo es decisión del PM y no una desviación, y el dueño todavía tiene que ver el estado sin dibujo antes del flip (su regla del 2026-12-03).

## Textos

- En `web/src/copy/sales.ts`, `SALES_TEXT.newSale.pricesForApplied(type)` "Prices for {type} applied" (BASELINE_ARGS `[['Regulars']]`, junto a los de `pricesFor`) y `SALES_TEXT.newSale.listPricesApplied` "List prices applied", en inglés y sin palabras de Unit, moneda ni tipo de producto.
- Sus líneas en `en.baseline.json` y sus entradas de copyLimits donde `copyLimits.test.ts` las pida.

## Fuera de esta capacidad

- Explicaciones por línea de qué regla fijó cada precio.
- Un aviso de falla dentro del Re-pricing note.
- Cualquier cambio a la línea de precios propia de la fila de Customer o a la línea de vista previa de la Customer search.
- Montar New sale en una ruta (flip de GH-496).

## Métricas

- Cambios reales de Customer que mueven al menos un precio y muestran exactamente un aviso con el texto correcto: 100 % en los tests del anfitrión (con tipo y con List) — criterio 1.
- Cambios que no mueven ningún precio y agregan algo en pantalla (aviso, marcador o hueco): 0 — criterio 2.
- Avisos equivocados (con tipo desconocido, con el Customer anterior pendiente o con Customer types apagado): 0 en los tests unitarios y del anfitrión — criterio 3.
- Avisos que reemplazan la línea de precios de la fila o que se pueden tocar: 0 — criterio 4.
- Avisos mostrados que desaparecen con una edición de línea o con Collect: 0; avisos que siguen tras un nuevo cambio real o al cerrar New sale: 0 — criterio 5.
- Tests: los de `isRealCustomerChange` y del paso en `newSaleView.test.ts`, y los del anfitrión en `NewSaleSheetHost.note.test.tsx` (con tipo y con List; sin aviso sin precios movidos, sin líneas, con solo Special price y Gift, con Customer types apagado o con el Customer anterior pendiente; un tipo que llega tarde; una edición de línea que cancela; un aviso que sigue tras una edición y tras abrir y cerrar Collect; una apertura nueva sin aviso; un nombre de 40 caracteres sin espacios con `overflow-wrap`; un guardado tardío desde Create customer que decide contra el último render confirmado), en verde en el Gate.
- Una venta registrada desde el teléfono en menos de un minuto (BRIEF) se mide recién después del flip de GH-496.
