# Design direction

La dirección de diseño de Apostrophe, escrita **a partir de lo que ya estaba definido**: la paleta Yerba, los dibujos aprobados y las reglas que el dueño ya dio. Describe; no inventa. Cada afirmación cita su fuente: un doc del repo, un dibujo aprobado o una regla del dueño dicha en GH-1295 o en el issue que cita su entrada.

Regla del dueño (2026-12-03, GH-1295, su fuente original): toda pantalla o estado que todavía no define un dibujo aprobado va al dueño para su aprobación antes de construirse. Los roles proponen; el dueño decide.

## Concepto

- El dueño pidió no repensar el aspecto del producto: "sigamos con lo que ya teníamos definido" (2026-12-03, GH-1295, owner's statement). Esta dirección solo ordena eso.
- La dirección es **Yerba**: minimalista y fino, con un fondo verdoso muy claro, tinta verde-negra y un solo verde usado con cuentagotas. Lo dice la sección "Dirección de diseño" del [README del sistema de diseño](design-system/README.md).
- La jerarquía la hace el tamaño, no el peso; se prefieren las líneas finas a las tarjetas; el color de acento es uno solo y sirve para la acción, el enlace y la ganancia; los rótulos van en minúscula y escritos como frases (el mismo README, "Dirección de diseño").
- La identidad es la Yerba mark, el Wordmark, la tipografía Geist y las Tabular figures; es del producto, nunca de un Business ([brand.md](brand.md)). La marca es fija para toda la instalación (brand.md, "Marca fija").
- Ningún estado se cuenta solo por color: va con una palabra, una señal o una forma (README, "Accesibilidad — no se negocia").
- El rediseño completo de celular y computadora es el objetivo de la épica #494; su índice es [docs/design/redesign/README.md](../design/redesign/README.md), y los dibujos viven en `pantallas/` ([README del sistema de diseño](design-system/README.md), "Comparar con lo construido").
- Un dibujo es una guía y la definición escrita manda cuando difieren ([drawing-as-guide.md](drawing-as-guide.md); DESIGN_STANDARDS.md, "Drawing as guide").
- El idioma de la app es el inglés hasta #317 ([product-language.md](product-language.md)); los dibujos están en castellano y son la referencia de estructura, no de palabras (README, nota "Language").

## Referencias

Los dibujos aprobados por el dueño. Cada entrada es un URL https; los de #1276 van fijados al commit `00e46bb6`.

- https://github.com/GonzaloZevallos/apostrophe/tree/master/docs/product/design-system/pantallas — la carpeta `pantallas/` en master: los dibujos del rediseño (épica #494), de Categorías y de los demás flujos ya aprobados; cada uno tiene su gemelo oscuro y su versión de computadora cuando existe
- https://github.com/GonzaloZevallos/apostrophe/blob/00e46bb61ee455edcf510ac2c4007a26c277d45f/docs/product/design-system/pantallas/VentaDetalle.dc.html — detalle de venta sin píldoras, aprobado para #1276 (2026-12-02, rama `design/sin-burbujas-2026-12-02`)
- https://github.com/GonzaloZevallos/apostrophe/blob/00e46bb61ee455edcf510ac2c4007a26c277d45f/docs/product/design-system/pantallas/VentaDetalleOscuro.dc.html — el mismo detalle en tema oscuro, aprobado para #1276
- https://github.com/GonzaloZevallos/apostrophe/blob/00e46bb61ee455edcf510ac2c4007a26c277d45f/docs/product/design-system/pantallas/VentaDetalleImpagaOscuro.dc.html — detalle de una venta impaga en oscuro, aprobado para #1276
- https://github.com/GonzaloZevallos/apostrophe/blob/00e46bb61ee455edcf510ac2c4007a26c277d45f/docs/product/design-system/pantallas/VentaDetallePagaOscuro.dc.html — detalle de una venta paga en oscuro, aprobado para #1276
- https://github.com/GonzaloZevallos/apostrophe/blob/00e46bb61ee455edcf510ac2c4007a26c277d45f/docs/product/design-system/pantallas/VentasOscuro.dc.html — la lista de Sales en oscuro, aprobada para #1276

Los cinco dibujos de #1276 llegan a master con #1276; hasta entonces solo están en esa rama (ver `## Decisiones`).

## Tokens

- Los valores viven en [tokens.css](design-system/tokens.css) y en [tokens.ts](design-system/tokens.ts): color de los dos temas, escala tipográfica, radios y espacios. Este archivo no copia ninguno, para que no se desfase.
- El README del sistema de diseño ([README](design-system/README.md)) dice cómo se usan: el tema lo fija el atributo `data-tema` y sigue al teléfono mientras no haya una elección guardada, y la tipografía es Geist.
- El contraste del texto sobre fondo se mide en la tabla de ese mismo README, sección "Texto sobre fondo: la tabla", que guarda ADR-0029 ([ADR-0029](../adr/0029-text-contrast-is-a-readme-table-checked-by-one-guard.md)). Si un color cambia, cambia su fila ahí, no acá.
- Los colores se usan solo por su token: la regla "sin colores hex literales fuera de los dos archivos de tokens" está en [brand.md](brand.md), "Reglas fijas".

## Prohibidos

Solo lo que las reglas del dueño ya prohíben; no se suma nada nuevo.

- **Píldoras (pill chips) para estados o marcas.** Regla del dueño, 2026-12-02: GH-1295 (owner's statement). La muestran los dibujos de #1276 fijados al commit `00e46bb6` (ver `## Referencias`). Alcance: solo estados y marcas. Excepción que dan sus fuentes: un chip que es una elección de un Fixed set declarado es una elección, no una marca, y sigue (ADR-0074; [selector.md](selector.md)).
- **Chips para opciones que pueden crecer.** Regla del dueño, 2026-11-04: GH-1295 (owner's statement); además la registran [DESIGN_STANDARDS.md](../../DESIGN_STANDARDS.md) ("Choosing from a set"), [selector.md](selector.md), [ADR-0074](../adr/0074-fixed-chip-sets-are-a-branded-type-declared-in-one-registry-the-native-select-is-banned-and-the-selector-is-the-only-control-for-a-growable-set.md), el párrafo "Chips o Selector" del [README del sistema de diseño](design-system/README.md) y [DECISIONS.md de campos personalizados](../design/campos-personalizados/DECISIONS.md). Excepción que dan sus fuentes: un Fixed set declarado en [fixedSets.ts](../../web/src/components/fixedSets.ts) con un motivo puede ser chips (por ejemplo Today · Week · Month). Nunca hay una prohibición general de los chips.
- **Botones extra en filas o tarjetas.** Estilo limpio: las acciones viven en el detalle. Regla del dueño, 2026-11-19: GH-1295 (owner's statement). Excepción que dan sus fuentes: "Collect" en la fila de un deudor de Customers y de Home, la única acción de fila ya definida (el glosario, entrada Payment, en [CONTEXT.md](../../CONTEXT.md); [customers.md](customers.md)). En el celular, la decisión del dueño del 2026-12-23 reemplaza esa excepción (ver `## Decisiones`).
- **Un marcador deshabilitado para una función oculta.** Lo que no existe se oculta, nunca queda como un control deshabilitado. Regla del dueño, 2026-11-19: GH-1295 (owner's statement); además la registran [sale-in-progress.md](sale-in-progress.md) (Desviaciones de dibujo de #940) y [varieties.md](varieties.md) ("Publish catalog" nunca se dibuja deshabilitado). Excepción: la regla es sobre una función que no existe; un control real puede tener su estado bloqueado, como el Selector de Phone country, que lo define [selector.md](selector.md) (no las dos fuentes de arriba).

## Componentes

- El chrome compartido (barra, riel, encabezados, confirmaciones) y el Selector se definen en [Componentes.dc.html](design-system/pantallas/Componentes.dc.html); de ahí toda otra pantalla lo copia tal cual ([README del sistema de diseño](design-system/README.md)).
- Las props de cada componente del sistema están en [componentes.ts](design-system/componentes.ts).
- El Selector: [selector.md](selector.md); la elección entre Selector y chips: [DESIGN_STANDARDS.md](../../DESIGN_STANDARDS.md), "Choosing from a set".
- Cómo se rotula cada control (solo ícono, solo texto o ícono + texto): [icon-and-text-rule.md](icon-and-text-rule.md).

## Gráficos

- Las series de un gráfico se rotulan directamente: es la regla 1 de "Accesibilidad — no se negocia" del [README del sistema de diseño](design-system/README.md), que lo dice con esas palabras ("las series de un gráfico se rotulan directamente").
- Los colores de las series son los tokens `--serie1` a `--serie5` de [tokens.css](design-system/tokens.css); sus valores no se copian acá.
- Lo que cada pantalla de Analysis dibuja está definido en [analysis.md](analysis.md) (sección "Gráficos": solo el acento y los tokens, cada barra lleva su cifra, nada se dice solo con el color), y los dibujos son [Analisis.dc.html](design-system/pantallas/Analisis.dc.html), [AnalisisOscuro.dc.html](design-system/pantallas/AnalisisOscuro.dc.html), [AnalisisCompu.dc.html](design-system/pantallas/AnalisisCompu.dc.html) y [AnalisisCompuOscuro.dc.html](design-system/pantallas/AnalisisCompuOscuro.dc.html).

## Decisiones

Registro con fecha. Las diez primeras son las reglas del dueño de GH-1295; cada una lleva la fecha que le dio el dueño y su fuente, "GH-1295 (owner's statement)", más el doc del repo que ya la registra cuando existe. No lleva ningún id `D-` inventado. Cada entrada posterior nombra su propia fuente.

- **2026-12-02 · Sin píldoras.** No hay chips en forma de píldora o burbuja para estados o marcas. GH-1295 (owner's statement); la muestran los dibujos de #1276 en `00e46bb6`.
- **2026-12-02 · Lo que se debe va primero.** GH-1295 (owner's statement).
- **2026-12-02 · El nombre de un producto nunca se corta.** GH-1295 (owner's statement).
- **2026-11-04 · Un Selector, nunca chips, para opciones que pueden crecer.** GH-1295 (owner's statement); registrada en [selector.md](selector.md), [DESIGN_STANDARDS.md](../../DESIGN_STANDARDS.md) y ADR-0074.
- **2026-11-19 · Estilo limpio: las acciones viven en el detalle, no en filas ni tarjetas.** GH-1295 (owner's statement); la única acción de fila definida es "Collect" en un deudor ([customers.md](customers.md)). En el celular, la decisión del 2026-12-23 reemplaza esa excepción.
- **2026-11-19 · El texto de un dibujo se publica en inglés hasta #317.** GH-1295 (owner's statement); registrada en [sale-in-progress.md](sale-in-progress.md) y en el glosario, entrada Product language ([CONTEXT.md](../../CONTEXT.md)). Es una regla sobre el texto de las pantallas, no sobre la documentación.
- **2026-11-19 · Lo oculto se oculta; nunca queda un marcador deshabilitado.** GH-1295 (owner's statement); registrada en [sale-in-progress.md](sale-in-progress.md).
- **2026-11-19 · Un estado sin dibujo es el mismo estilo más una línea.** GH-1295 (owner's statement).
- **2026-11-26 · El "+" redondo como alternativa en el encabezado del teléfono.** GH-1295 (owner's statement); registrada en [icon-and-text-rule.md](icon-and-text-rule.md) (regla del dueño del 2026-11-26, Q34) y en D-8ecb8c1d ([decisiones-del-dueño.md](decisiones-del-dueño.md)).
- **2026-12-03 · Toda pantalla o estado que un dibujo aprobado todavía no define va al dueño para su aprobación antes de construirse; los roles proponen, el dueño decide.** Su fuente original es GH-1295 (owner's statement).
- **2026-12-23 · Row actions by sliding: en el celular, "Collect" y "Remind" se muestran juntos al deslizar la fila, con "Collect" en el extremo derecho, y ninguno queda en la fila cerrada; en la computadora los dos siguen visibles.** GH-1890 y #1834, que lo va a construir; "Remind" lo sumó el dueño después, en GH-1890. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Nothing overlaps, is cut or touches an edge.** GH-1890. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Nothing shared moves.** GH-1890. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · One control, one look.** GH-1890. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Nothing as the browser draws it.** GH-1890. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Rows line up.** GH-1890. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Rows behave alike.** GH-1890; origen #1948. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Pinned main button.** GH-1890; origen #1947. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Order by dragging.** GH-1890; origen #1836. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Computer layout.** GH-1890. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Questions open in the middle.** GH-1890; origen #1894. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Composed as a whole.** GH-1890; origen #1899. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · A field looks like a field.** GH-1890; origen #1895. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Say it before saving.** GH-1890; origen #1896. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Quiet highlight.** GH-1890; origen #1895. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Say why a figure changed.** GH-1890; origen #1897. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · A word matches the data.** GH-1890. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Looked at, not assumed.** GH-1890. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **entre el 2026-12-22 y el 2026-12-24 · Newest first.** GH-1890; origen #1946. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).
- **hasta el 2026-12-26 · A price names its own Unit.** GH-2209. [Visual bar](../../DESIGN_STANDARDS.md#visual-bar).

**2026-12-03 · El conflicto de las píldoras.** Las píldoras prohibidas siguen dibujadas en lo ya construido y en los docs de master.

- La prohibición rige para el trabajo nuevo y para las pantallas de #1276.
- Hasta que #1276 llegue, las pantallas construidas conservan su definición escrita: la definición escrita gana sobre un dibujo ([drawing-as-guide.md](drawing-as-guide.md)).
- #1276 debe actualizar [payment-state.md](payment-state.md), [sales.md](sales.md) y [sale-detail.md](sale-detail.md), y revisar lo que dicen de los chips [payments.md](payments.md) y [stock.md](stock.md).
- Los dibujos de #1276 llegan a master con #1276.
- 2026-12-09 · Design 1 (GH-857): Where do the From and To date fields sit when Dates is the active view?: A — Under the View field on the Sales tab, shown only while Dates is active. The range stays in sight, the Sheet stays a plain pick-one list, and a valid range…
- 2026-12-09 · Design 1 (GH-1318): Where do the "Reminder copied" notice and the failure notice (with the copy-by-hand text) appear on the Customers phone screen?: B — Floating just above the bottom tab bar (the same floating spot the app's other transient notices use), so…
- 2026-12-10 · Design 1 (GH-1345): On a narrow phone row (Sales card, Customer account row) where the Product name and the quantity with its Unit do not both fit, what gives way?: A — The Product name wraps onto a second line in full (never cut); the quantity and Unit stay…
- 2026-12-13 · Design 1 (GH-1476): On a Product's page (and an Archived product's page), do we add a sold-out line such as "No grams since dd/mm" / "Out since dd/mm" to the state block?: A — No. The state block stays three rows and a sold-out Product shows only its status…
- 2026-12-14 · Design 1 (GH-1473): In the month header, where does the pending-cost marker ("and 1,5 kg · 3 u without cost") go when part of the Gift cost has no cost yet?: A — The header line stays short: "N sold · $ 1.200 given away · average margin". The marker goes on…
- 2026-12-16 · Design 1 (GH-1575): On a line row of the New sale Sheet, what does a long Product name do when it does not fit beside the field?: A — The name wraps onto more lines in full and is never cut. The quantity field stays at the row's end. This matches the owner's…
- 2026-12-16 · Design 1 (GH-1429): When the seller types in the Customer field, is the first match highlighted at once, as the approved drawing shows, or is nothing highlighted until an arrow key is pressed?: A — Nothing is highlighted after typing. The seller presses…
- 2026-12-19 · Design 1 (GH-1691): How does the computer's New sale register show the Customer it opened with (pending, named, or failed), given its field is only a search box?: A — Show the Customer as a line above the search box, in the same look as the phone Sheet's…
- 2026-12-23 · Design 1 (GH-1784): How should "Choose a customer" look under "Owing needs a customer…"? (On computer it closes Collect and puts the cursor in the Customer field.): A — A text link on its own line just below the sentence, like "Change" on the Customer line…
- 2026-12-23 · Design 1 (GH-1787): On a computer sale line, where do the price of one unit and the line's total go?: B — Name on top with the price of one unit in grey beside it, as on the Collect screen; below it, the − quantity + field at the left and the line total at…
- 2026-12-26 · Design 1 (GH-2111): On the Sale's page, where does the notice appear when the check after tapping "Void" fails (offline or other error)?: B — Just above the "Void" button, in the same notice style, so it appears next to where you tapped. A failed deletion's…
- 2026-12-26 · Design 1 (GH-2017): No drawing shows a crashed screen: how should Go to Home look under the card?: A — A secondary pill button with a home icon, centred just below the card. Reload stays the only green button inside the card.
- 2026-12-28 · Design 1 (GH-1998): No approved drawing shows a failed Sign out: how should "Something went wrong. Try again." look under the buttons on Your account?: A — The same amber notice box with the attention icon that the app already uses for server errors, in the…
- 2026-12-29 · Design 1 (GH-2344): Which soft fill marks a focused Customer row, for example when you come back from Record payment?: B — The soft green tint from the Yerba palette: still quiet, but you can see at a glance which Customer you were on, in light and dark.
