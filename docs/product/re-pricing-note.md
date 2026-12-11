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

### Decisión

- La decide `repricingLatchStep(latch, input)`, un paso puro en `web/src/sales/newSaleView.ts`, sobre el estado `{kind:'idle'} | {kind:'waiting', before: PricedSale | null, key} | {kind:'shown', note} | {kind:'none'}`.
- Un cambio real siempre arranca un `waiting` nuevo, que reemplaza a `shown` o `none`: un aviso anterior se va en el acto, y el aviso siempre describe el último cambio real.
- `before` es el precio calculado de la venta en el momento del cambio (`pricing.sale` si estaba `priced`, si no `null`) y nunca se vuelve a calcular. `key` es `pricingKeyOf(draft.state)`, que no incluye al Customer.
- Mientras espera, una clave distinta (una edición de línea, de fecha o de cualquier otra cosa que cambie el precio) da `none`: la edición cancela la decisión.
- Mientras espera, cuando el Customer efectivo que da `useNewSalePricing` es `known` o ninguno y el precio está `priced`, decide una sola vez con `repricingNoteOf`: no nulo da `shown`, nulo da `none`. Un `before` nulo (el Customer anterior estaba pendiente) da `none`.
- `shown` y `none` ignoran los cambios de clave.
- Si algún precio se movió lo decide solo `linesRepriced`, mediante `repricingNoteOf`; ningún componente multiplica, suma ni compara dinero.
- El anfitrión aplica el paso durante el render como un borde de estado: hace setState solo cuando el resultado difiere, sin ningún efecto.

### Tipo desconocido y lectura fallida

- Mientras el tipo del Customer es `typePending` o `failed`, el aviso espera; nunca dice "List prices applied" como suposición.
- Mientras la lectura de Customer types está fallida no hay aviso: el estado de falla propio de la fila es la única señal.
- Si la lectura se recupera mientras el aviso sigue esperando y no se editó ninguna línea, decide entonces, contra el precio de antes del cambio. Eso no contradice la regla de sale-in-progress.md de que pasar de tipo desconocido a conocido no muestra aviso: sin un cambio real de Customer, la llegada de un tipo nunca arranca una decisión.

### Qué dice

- "Prices for {type} applied" para un Customer con Customer type, o "List prices applied" para uno sin tipo o sin cliente: nombra la fuente de precios del Customer con las palabras de la línea de precios de la fila.
- No promete que toda línea use esa fuente: las líneas con Bulk price (que gana un empate), Special price, Gift o List price (porque el tipo no tiene precio para ese Product) conservan su propia Pricing rule, y el aviso no las menciona. El Special price y el Gift se conservan en un cambio de Customer.
- Con el interruptor Customer types apagado nunca hay aviso.

### Cuánto dura

- Un aviso mostrado sigue ahí con las ediciones de línea y al abrir o cerrar la Collect Sheet.
- Se va con el próximo cambio real de Customer, que muestra el suyo solo si movió un precio, y cuando se cierra esa New sale.

## En pantalla

- `NuevaVentaSheet` recibe la prop `repricingNote` y la dibuja como una sola línea atenuada con `role="status"`, justo debajo de la fila de Customer, debajo de la línea de precios propia de la fila y sin reemplazarla nunca, con el mismo estilo de texto chico y atenuado que ya usa la fila y solo con tokens de diseño.
- Es texto simple: sin pill, chip, ícono, botón ni tarjeta, y no se puede tocar.
- Sin aviso no hay marcador ni hueco reservado.
- Un nombre de tipo largo (hasta 40 caracteres) pasa a una segunda línea y nunca se recorta: el aviso no es una de las líneas de la fila, así que la regla de puntos suspensivos de la fila no se le aplica.
- La excepción del ajuste de línea cubre solo la regla de puntos suspensivos por nombre largo, nunca el scroll horizontal (`h-scroll`): el elemento del aviso envuelve con `overflow-wrap: anywhere`, así que un nombre largo sin espacios se parte donde haga falta y nunca desplaza la Sheet de costado.
- El aviso se inserta ya con su texto dentro de una región `role="status"`, así que algunos lectores de pantalla pueden no anunciarlo; queda anotado para la revisión del flip de GH-496.
- No tiene Design capture ni Screen image hasta el flip. El chequeo contra el dibujo aprobado (Human Design 1: A) del aviso partido en dos líneas queda `unverified`; partirlo es decisión del PM, no una desviación.

## Textos

- En `web/src/copy/sales.ts`, `SALES_TEXT.newSale.pricesForApplied(type)` "Prices for {type} applied" (BASELINE_ARGS `[['Regulars']]`, junto a los de `pricesFor`) y `SALES_TEXT.newSale.listPricesApplied` "List prices applied", en inglés y sin palabras de Unit, moneda ni tipo de producto.
- Sus líneas en `en.baseline.json` y sus entradas de copyLimits donde `copyLimits.test.ts` las pida.

## Fuera de esta capacidad

- Explicaciones por línea de qué regla fijó cada precio.
- Un aviso de falla dentro del Re-pricing note.
- Cualquier cambio a la línea de precios propia de la fila de Customer.
- Montar New sale en una ruta (flip de GH-496).

## Métricas

- Cambios reales de Customer que mueven al menos un precio y muestran exactamente un aviso con el texto correcto: 100 % en los tests del anfitrión (con tipo y con List) — criterio 1.
- Cambios que no mueven ningún precio y agregan algo en pantalla (aviso, marcador o hueco): 0 — criterio 2.
- Avisos equivocados (con tipo desconocido, con el Customer anterior pendiente o con Customer types apagado): 0 en los tests unitarios y del anfitrión — criterio 3.
- Avisos que reemplazan la línea de precios de la fila o que se pueden tocar: 0 — criterio 4.
- Avisos mostrados que desaparecen con una edición de línea o con Collect: 0; avisos que siguen tras un nuevo cambio real o al cerrar New sale: 0 — criterio 5.
- Tests: los de `isRealCustomerChange` y del paso en `newSaleView.test.ts`, y los del anfitrión en `NewSaleSheetHost.note.test.tsx`, en verde en el Gate.
- Una venta registrada desde el teléfono en menos de un minuto (BRIEF) se mide recién después del flip de GH-496.
