## Jobs

**Cuando** estoy en la computadora y me llega por chat el pedido de un cliente, **quiero** agregar los Products, elegir el Customer (o ninguno) y cobrar la Sale desde una sola pantalla, con cada precio sacado de los precios vigentes en la fecha de la venta y con el total y Collect siempre a la vista por larga que sea la venta, **para** registrarla en menos de un minuto y nunca cotizar de memoria. (Parte 2 de GH-1630 y parte 2 de GH-1628: la sirve el **New sale register**, la disposición de New sale para la computadora. Es el primer trabajo de BRIEF, "registrar un pedido en pocos toques con el total calculado", llevado a la computadora, que es secundaria (Phone first): no agrega ninguna capacidad que el teléfono no tenga. Que el total y Collect queden fijos es una decisión del dueño del 2026-12-16, tomada del dibujo aprobado `NuevaVentaCompu.dc.html`, así que es un requisito y no pulido).

**Cuando** registro un pedido en la computadora, **quiero** agregar sus Products, elegir o crear el Customer y cobrar sin salir de la venta ni perder lo que tipeé, **para** que cada venta quede registrada tan completa, tan segura y a los mismos precios que en el teléfono. (Parte 3 de GH-1605: la sirve el **Anfitrión de New sale** que elige el register por ancho, con Create customer en el nivel 1 y el register inerte mientras algo lo tapa. Vale para una sola venta y para varias seguidas, que es el caso común. La meta es paridad con el teléfono, no velocidad: cualquier ganancia por ver la tabla y el panel juntos es un efecto, no una promesa).

**Cuando** estoy armando una venta y el ancho de la pantalla pasa los 900 px (giro una tablet o un teléfono grande, o cambio el tamaño de la ventana), **quiero** que cualquier formulario que tenía abierto sobre la venta se cierre y me deje en la venta misma, con todo lo que ya había cargado, **para** seguir sin empezar de nuevo. (Parte 4 de GH-871: la sirve el cierre de las Sheets apiladas en el cruce de 900 px del **Anfitrión de New sale**. Protege la primera historia de BRIEF, "una venta se registra desde el teléfono en menos de un minuto": un cruce nunca le cuesta a la vendedora la Sale in progress. No es un trabajo nuevo).

**Cuando** estoy por venderle a un Customer que ya estoy mirando en la app, **quiero** que New sale se abra con ese Customer ya elegido, **para** registrar la venta en pocos toques, a los precios que le corresponden, sin volver a buscarlo. (Parte 3 de GH-1687: la sirve la **apertura con el Customer de la entrada** del Anfitrión de New sale, en el teléfono y en el register, y en el register la **línea de Customer** (decisión 1 del humano en GH-1691, opción A). Sirve al trabajo de BRIEF "una venta se registra desde el teléfono en menos de un minuto". El orden de lo que protege: que la vendedora siempre vea quién está elegido y que ninguna venta se cotice ni se cobre para un Customer que no ve; que una lectura fallida nunca frene ni pierda en silencio la Sale in progress; y recién después la velocidad. Qué links de entrada pasan un Customer está en starting-place.md).

**Cuando** registro en la computadora un pedido con varios Products y cantidades, **quiero** ver y corregir la cantidad de cada línea y ver su total en la línea misma, **para** controlar el pedido contra lo que me pidieron y cobrar lo que corresponde sin abrir línea por línea. (GH-1787, decisión del dueño del 2026-12-22: la cantidad en la línea y el total de la línea. La sirve la **fila de línea del register**. Criterios de éxito: 1. la cantidad y el total de cada línea se leen sin abrir nada; 2. una cantidad se corrige en la línea, tipeando o con − / +, y el total de la línea y el de la venta la siguen; 3. la computadora acepta, rechaza y cotiza exactamente lo mismo que el teléfono).

## Qué es

El **New sale register** es la disposición de New sale para la computadora. A la izquierda va la Tabla de resultados de Products de la computadora y a la derecha el panel de la **Sale in progress**: Customer, líneas (cada una con su cantidad y su total), fecha, Shipping charged, Note y la barra con el total y Collect fija abajo. Es el componente `web/src/screens/ventas/NewSaleRegister.tsx`, con su `NewSaleRegister.css`, que usa solo tokens de diseño. No tiene pulido dedicado y nunca gana una decisión contra el teléfono (Phone first). Está construido a partir de los dibujos aprobados `NuevaVentaClienteCompu` y `NuevaVentaCompu`.

El register es una página, nunca un diálogo: no tiene `role=dialog`, ni fondo oscurecido, ni overlay, y su Close está en la fila del título "Sale".

Las reglas de la Sale in progress (líneas, sin guardar, cómo se paga, fecha, dinero), de la Tabla de resultados de Products de la computadora, de la fila Date, shipping and note y de la barra de la venta están en sale-in-progress.md. El Quantity field está en quantity-field.md, el Re-pricing note en re-pricing-note.md y la búsqueda de Customer en customer-search.md. Esta capacidad no las repite: dice solo cómo el register las arma en una pantalla y cómo lo monta el Anfitrión de New sale, el cruce de 900 px incluido, y desde la parte 3 de GH-1687 cómo el anfitrión abre con el Customer de la entrada en las dos disposiciones y cómo el register muestra al Customer elegido.

En el teléfono, agregar un Product que ya está no hace nada y solo el + de su fila lo sube; en el New sale register, Add o Enter sube su línea el mismo paso que su +.

Antes de GH-1787, la línea del register mostraba solo el Product y su precio por unidad: para ver o corregir la cantidad había que abrir el detalle de línea (la desviación del dibujo registrada en GH-868, que ya no rige).

Antes de la parte 4 de GH-871, un formulario apilado abierto (búsqueda de Customer, Create customer, Collect o detalle de línea) seguía abierto en un cruce de 900 px y tomaba la forma del ancho nuevo (parte 3 de GH-1605). Desde la parte 4 de GH-871 se cierra y deja a la vendedora en la venta.

Antes de la parte 3 de GH-1687, el campo de Customer del register era solo un cuadro de búsqueda que se vacía al elegir, así que no tenía dónde mostrar a quién estaba elegido; la línea de Customer (decisión 1 del humano, A) lo resuelve.

## En ruta

- Desde la parte 1 de GH-1750 (el flip de GH-496), `sale-new` monta `NewSaleSheetHost`, que dibuja el register a ancho computadora. Las vendedoras lo usan: todo cambio del register les llega al salir. Desde dónde se abre y adónde vuelve está en starting-place.md. Al register lo importa solo el anfitrión.
- `web/scripts/docs/front-exclude.json` ya no lista el register, el anfitrión ni `CustomerLine`, y la guarda `newSaleRegisterUnrouted.test.ts` ya no existe.
- Los tests de componente son `NewSaleRegister.test.tsx`, `NewSaleSheetHost.register.test.tsx`, `NewSaleSheetHost.register.create.test.tsx`, `NewSaleSheetHost.crossing.test.tsx` y `NewSaleSheetHost.opening.test.tsx`, con la API falseada a nivel de fetch y los anchos de `web/src/test-viewport.ts` (`renderWithViewport`, `flipViewport`; nunca un stub de `matchMedia`), y el test de fuente del CSS (`NewSaleRegister.css.test.ts`). Los casos ruteados usan `web/src/test/routedNewSale.tsx` (starting-place.md).
- La apertura con el Customer de la entrada se prueba mediante `web/src/test/newSaleHost.tsx`, cuyo `mountHost` acepta el estado de la entrada (`entry`, armado como `{ ...inAppState({ pathname: SALES }), ...entry }`) y un `seed` que llena la caché del `QueryClient` del anfitrión una sola vez, antes de su primer render (mediante `web/src/test/Seeded.tsx`), así un test arranca con un Customer ya en caché.
- Las filas del registro de pantallas de New sale están en starting-place.md. Todavía no hay una Screen image del register.

## Reglas

### Props

- `draft`, `customer`, `reads`, `pricing`, `repricingNote`, `lineRead`, `nameOf`, `recentCustomerIds`, `onChosen(customer|null)`, `onCreate(prefill: CustomerPrefill)`, `onOpenLine(productId)`, `onCollect(sale)`, `onClose` e `inert`. Usan los mismos tipos que NewSaleSheetHost y NuevaVentaSheet. Además, opcionales: `focusRequest` (`{ target: 'customer' | 'search'; n }`), `customerQuery`, `onCustomerQueryChange`, `queryEpoch` y `onCustomerFieldLeft()`.
- El register lee `draft`, `customer`, `reads` y `pricing` solo de sus props. Su estado local es si su fila "Date, shipping and note" está abierta y, sin dibujar nada, si el campo de Customer acaba de tener una elección. No calcula ningún precio, total, aviso ni rechazo, el total de cada línea incluido: toda cifra sale de `pricing` y de las funciones puras existentes (`saleBarState`, `saleLineStateOf`, `shippingRefusalOf`, y desde la parte 3 de GH-1687 `customerPriceLineOf` para la línea de precios de la línea de Customer y `customerNoticeOf` para el aviso de falla del Customer).
- La barra de la venta y cada línea las dibujan solo `SaleBar` y `SaleLine` (`web/src/screens/ventas/SaleLineRow.tsx`), compartidos con la Sheet de New sale del teléfono. Desde la parte 3 de GH-1687, la fila de Customer de la Sheet y la línea de Customer del register las dibuja solo `CustomerLine` (`web/src/screens/ventas/CustomerLine.tsx`), con props `customer: CustomerView`, `status`, `settings`, `action?` (el control propio de quien la monta: el Change de la Sheet; el register no pasa ninguno) y `between?` (lo que la Sheet dibuja entre la fila y el aviso de falla: su Re-pricing note). No deriva nada de las lecturas y conserva las clases `nv-cliente*`.
- Tiene dos efectos. Uno escucha en `customerWrap` el mousedown del punto siguiente. El otro es el de foco: actúa sobre un `focusRequest` a lo sumo una vez (por su `n`), ignora el que ya estaba al montar, nunca actúa mientras `inert` (uno pedido mientras está inerte actúa una vez cuando se va `inert`) y enfoca el primer campo dentro de su destino: el envoltorio del CustomerTypeahead (`'customer'`, `customerWrap`, que envuelve solo el typeahead y nunca la línea de Customer) o `.nv-register__products` (`'search'`).
- El CustomerTypeahead recibe `key={queryEpoch}`, `defaultQuery={customerQuery}` (siembra su texto una sola vez al montar) y `onQueryChange={onCustomerQueryChange}` (avisa cada cambio de su texto, el vaciado después de elegir incluido).
- `onCustomerFieldLeft` avisa que la vendedora dejó el campo de Customer sin elegir: el foco salió de `customerWrap`. No avisa mientras el register está `inert` (algo lo tapa, que no es dejar el campo), desde una elección hasta que el campo vuelve a tomar el foco desde afuera, ni cuando es la ventana del navegador la que perdió el foco (`armedAfterBlur`). Un mousedown dentro de `customerWrap` sobre algo que no es el input ni un botón se cancela: sobre el rótulo del campo, el navegador sacaría el foco a ningún lado y se leería como dejar el campo.

### Marco

- Usa la Sheet compartida con `computer`, `computerDialog={false}`, frame main, `computerClass="pantalla nv-register"`, `touched={isDirty(draft.state)}` (la única regla de "sin guardar"), `onClose` e `inert`. `inert` llega al frame main.
- No tiene `role=dialog` ni overlay: desde su primer render hasta que se abre Collect no existe ningún `role="dialog"`, y con Collect abierto existe exactamente uno.

### Disposición y contrato de alto

Decisión del dueño del 2026-12-16 (dibujo `NuevaVentaCompu.dc.html`): el total y Collect quedan fijos abajo del panel derecho, siempre a la vista, por larga que sea la venta. `NewSaleRegister.css` usa solo tokens de diseño y nunca `100vh`.

- **Marco de página.** `.pantalla.nv-register` lleva `box-sizing: border-box`, `height: 100dvh` y `overflow: clip`, y declara `--nv-register-search-block`.
- **Marco dentro de la disposición.** `.disposicion .pantalla.nv-register` lleva `box-sizing: border-box`, `height: calc(100dvh - var(--inset-arriba) - var(--inset-abajo))`, `min-height: 0`, `padding: 0`, `overflow: clip` y `flex: none`. El `flex: none` deja que el alto gane sobre el `flex: 1` del Shell en `.columna-principal`. Estos selectores ganan sobre los del Shell por especificidad, así que el orden de las hojas de estilo nunca decide. Deja afuera los dos insets: la columna rellena el de abajo por fuera del marco, y la barra queda al final del marco. `--inset-arriba` y `--inset-abajo` están en `styles/tokens.css`.
- **Cuerpo.** `.pantalla.nv-register > .cuerpo` declara a propósito su `display: grid`, `flex: 1`, `gap` y `padding` (reemplaza los del Shell) y es una grilla de dos columnas (`minmax(0, 1fr) minmax(0, 24rem)`) con una sola fila `minmax(0, 1fr)`, `align-items: stretch`, `min-height: 0` y `overflow: clip`. La regla suelta `.nv-register { display: grid }` y el `max-height: 100%` del panel ya no existen.
- **Panel.** `.nv-register__panel` es una columna flex con `min-height: 0`. La cabecera y `.nv-register__bar` llevan `flex-shrink: 0` y no se achican, así que el total y Collect siempre se ven.
- **Scroll.** Solo `.nv-register__scroll` (las líneas) y `.nv-register__products` (la tabla) scrollean, cada uno por su cuenta, con `overflow-y: auto`, `min-height: 0` y `overscroll-behavior: contain`. `.nv-register__products` suma `padding-inline` para dejar lugar al aro de foco del campo de búsqueda, que el scroller si no recortaría. La página nunca scrollea.
- **Área de líneas a todo el alto (GH-1787).** `.nv-register__scroll` lleva `flex: 1`, así que ocupa el alto libre entre la cabecera y la barra aunque la venta esté vacía, y un padding de abajo de `--espacio-lg` que separa su último control del divisor de la barra. Por eso, con la venta vacía, la lista que abre el cuadro de búsqueda de Customer se ve entera: el área con scroll no la recorta.
- **Búsqueda fija.** `.nv-register .prt__label` es `position: sticky` con `top: 0`, `box-sizing: border-box`, `z-index: 1` (así el `.prt__mark` de la fila elegida no se pinta encima), sobre el token de superficie y con `min-height: var(--nv-register-search-block)`. Así el campo de búsqueda de Products queda a la vista mientras la tabla scrollea.
- **Sin Product tapado.** `.nv-register__products` lleva `scroll-padding-top: var(--nv-register-search-block)`, así que un Product al que se llega con el teclado nunca queda tapado por la búsqueda.
- **Altura del bloque de búsqueda.** `--nv-register-search-block` vale `var(--alto-boton)` y se declara en `.pantalla.nv-register`. Es un piso: cubre el padding de `--espacio-md` arriba y abajo del input, su borde de 1px y su línea heredada de 16px por 1,5.
- **Ventanas bajas.** No hay caso especial: el contrato vale a cualquier alto y, en una ventana baja, el área de líneas cede primero. 1280x600 es el alto más chico que cubre el chequeo e2e.
- **Línea nueva en una venta larga.** Agregar una línea a una venta larga no scrollea el área de líneas hasta ella: el total fijo muestra que la venta cambió.

### Izquierda: Products

- `div.nv-register__products`, un grupo (`role="group"`) rotulado "Products" (`tableName`), con la Tabla de resultados de Products de la computadora (`ProductResultsTable`). La tabla recibe `customerTypeId={customerTypeIdOf(customer)}`, `lineRead`, `nameOf` y, desde la parte 3 de GH-1687, `addWhilePending`.
- **Agregar con el Customer pendiente (parte 3 de GH-1687).** Sin `addWhilePending`, mientras el tipo del Customer no se conoce (`customerTypeId === 'pending'`) ninguna fila agrega: Enter no hace nada y Add queda `aria-disabled`, como con No price. Con `addWhilePending`, que el register siempre pasa, una fila cuyo precio es todavía la marca de carga se agrega igual que una con precio (Add y Enter), y la línea muestra la marca de carga hasta que se conoce el Customer; una fila sin precio (No price) nunca agrega. La Sheet del teléfono pasa la misma prop a su lista de Products (`NuevaVentaProductos`), donde una fila pendiente ofrece su + mientras la lista ya llegó.
- La tabla recibe el borrador con su `addProduct` reemplazado por `addOrRaise(draft, id, productUnitOf(<el Product de reads>))`, siempre sobre el borrador original:
  - Add o Enter sobre un Product que ya está en la venta sube su línea el mismo paso que su +, en la Unit de ese Product, y nunca crea una segunda línea. La cantidad nueva se ve en la línea.
  - Dos Add seguidos suben dos pasos.
  - Una cantidad rechazada ("abc") deja la venta igual.
  - Un Product que falta en las lecturas no cambia nada y no lanza ningún error. La tabla no ofrece volver a cargar; la salida es elegir otro Product.
- El register nunca lee `.unit` ni usa `stepQuantity` o `parseQuantityInput`: la Unit sale de `productUnitOf`, y leer y mover la cantidad es del Quantity field.
- Después de Enter o Add, la Tabla de resultados de Products borra su propio texto de búsqueda y el foco queda en el campo de búsqueda.

### Derecha: panel de la Sale in progress

`<section aria-label="Sale in progress" className="nv-register__panel">` tiene exactamente tres hijos:

1. **Cabecera** (`div.nv-register__head`): el título `h2` "Sale" (`shell:sale`), sin cantidad de artículos, y el botón redondo de ícono Close (`common:close`, D-8ecb8c1d), que llama a `onClose`. El dibujo lleva la cantidad ("La venta · 10 artículos"); el dueño aceptó esa desviación (desviación de dibujo #1 de GH-1630). La pregunta antes de tirar las líneas es del anfitrión, nunca del register.
2. **Área con scroll** (`div.nv-register__scroll`), que scrollea por su cuenta. Lleva, en este orden:
   - desde la parte 3 de GH-1687, la **línea de Customer** (decisión 1 del humano en GH-1691, opción A), arriba del cuadro de búsqueda de Customer y fuera de `customerWrap`. Es un `CustomerLine` sin `action`:
     - Se dibuja solo mientras la Sale in progress tiene un Customer: con nombre, con el nombre pendiente o con una lectura fallida (toda forma de `CustomerView` salvo `none`). Sin Customer no se dibuja nada ni se reserva lugar, y nunca dice "No customer": el cuadro de búsqueda vacío, tal como lo dibuja `NuevaVentaClienteCompu`, es el estado sin Customer del register. Así, abrir sin Customer, elegir "No customer" y un 404 del Customer de apertura terminan los tres en ese mismo estado dibujado.
     - Tiene el mismo aspecto que la fila de Customer de la Sheet de New sale del teléfono, porque es el mismo componente: el nombre en peso 600, en una sola línea con puntos suspensivos, y debajo la línea de precios que decide `customerPriceLineOf` ("List prices", "Prices for {type}", la marca compacta de carga o nada, con las mismas reglas que en el teléfono). Mientras el nombre está pendiente, o tras una lectura fallida que no trajo nombre, la marca compacta de carga ocupa el lugar del nombre.
     - Es una línea de estado, nunca un control: no tiene Change, porque el cuadro de búsqueda de abajo es el que elige a otro y su salida "No customer" sigue a mano.
     - Elegir una coincidencia en el cuadro de búsqueda, o guardar un Customer en Create customer, también la muestra con el nombre de ese Customer.
   - directamente debajo de la línea de Customer, el aviso de falla que da `customerNoticeOf(customer, status)`, igual que en la Sheet de New sale del teléfono: SinConexion (el Offline notice) para la causa `'network'` y ErrorGenerico para la causa `'server'`, los dos tal como ya existen, sin envoltorio y sin botón. Sin aviso no se dibuja nada ni se reserva lugar. No hay texto nuevo;
   - el CustomerTypeahead, con `onChosen`, `onCreate` y `recentCustomerIds`, tal como está construido (sus salidas "Create «query»" y "No customer" incluidas). Desde GH-1787 su rótulo "Customer" va en su propio renglón, arriba del campo, así que el campo enfocado no lo tapa. Elegir una coincidencia deja el foco en su campo y lo vacía;
   - `<p className="nv-cliente__aviso" role="status">` con "Prices for {type} applied" o "List prices applied", según `repricingNote`. Si se muestra lo decide el anfitrión (re-pricing-note.md); sin nota no se dibuja nada ni se reserva lugar;
   - una **fila de línea** por línea, con su cantidad y su total, en una lista (`ul.nv-register__lines`) que existe solo cuando hay líneas (ver "Fila de línea del register");
   - la línea guía "Products you add show up here." (`linesEmpty`) mientras no hay líneas;
   - la fila Date, shipping and note, con el título "Date, shipping and note" (`moreDetails`) y sin repriceNote. Reemplaza al link "Más datos" del dibujo.
     - Su `noteLoading` es `pricing.kind !== 'priced'`: la nota se ve cargando mientras no hay precio de la venta, también cuando el tipo del Customer sigue pendiente y alguna línea no tiene precio en la fecha.
     - Su `shippingRefusal` sale de `shippingRefusalOf(draft.state.shipping, money.format)`.
     - Arranca cerrada y, cerrada, muestra "Shipping {amount}" cuando hay envío.
3. **Barra** (`div.nv-register__bar`), fuera del área con scroll y fija abajo del panel, así que el total y Collect siempre están a la vista. Lleva SaleBar con el estado de `saleBarState`.
   - Collect se ofrece solo cuando `saleBarState` lo ofrece, y llama a `onCollect(sale)`. `saleBarState` es la única fuente: esta capacidad no lista por su cuenta los casos en que no se ofrece. Cuando no se ofrece no hay ningún botón Collect, de ningún tipo: se oculta, nunca se desactiva.
   - Cómo se paga se elige en el paso de cobro existente, no en el panel (desviación escrita del dibujo).
   - En el register no hay ninguna oración de re-cotización por fecha: mientras cargan los precios de una fecha nueva no se muestra ningún total viejo, y después se muestra el total nuevo sin ninguna oración.

### Fila de línea del register

(GH-1787, decisión del dueño del 2026-12-22. Reemplaza la desviación de GH-868, según la cual la línea se corregía solo en el detalle de línea).

- **Qué muestra.** El nombre del Product, un Quantity field en su Unit, el precio por unidad que rige y el total de la línea, también cuando la cantidad es 1. Un nombre largo pasa de renglón entero y nunca se corta, y las dos filas de la línea se parten cuando no hay lugar, así que todo se lee al ancho más angosto del panel.
- **Forma** (Design 1: B, decisión del humano en GH-1787; `SaleLine` con `layout="register"` en `web/src/screens/ventas/SaleLineRow.tsx`). Arriba, el nombre y, al lado, en gris, el precio de una unidad, sin sufijo de Unit; abajo, el Quantity field a la izquierda y el total de la línea a la derecha, en `--tinta`, peso 600 y Tabular figures. Un total que no entra junto al campo pasa al renglón de abajo, a la derecha, y nunca se corta. El "·" entre el nombre y el precio es decorativo y va pegado al final del nombre (`NameButton`).
- **Lector de pantalla.** Solo el nombre está dentro del botón "Edit «Product»"; precio, marcas y total quedan afuera porque su nombre accesible los taparía (`SaleLine`).
- **Aire.** Una línea fina (`--linea`) separa las líneas. Entre cualquier control de la cabecera, las líneas o la barra y el borde o el divisor más cercano quedan al menos 8px (`--espacio-sm`), a cualquier ancho (decisión del humano en GH-1787; `web/src/screens/ventas/NewSaleRegister.css`, y el caso de 1280x600 en `web/e2e/sales.spec.ts`). El botón Add de la tabla de Products todavía no cumple la regla (ver "Pendiente de GH-1787").
- **De dónde salen las cifras.** Precio y total salen del único `pricing` del anfitrión; la fila no calcula nada: lee el `LineState` de `saleLineStateOf` (`web/src/sales/newSaleView.ts`), cuyo `total` (`lineTotal`, `mark`, `quantityIsOne`) existe exactamente cuando la línea tiene precio. Cuando la Bulk basis llega al Bulk minimum, cada línea a la que le corresponde muestra su Bulk price y el total a ese precio.
- **Cómo se edita.** Tipear o usar − / + cambia la Sale in progress igual que el campo del teléfono, y el total de la línea y el de la venta la siguen. Mientras se tipea, el texto no se reescribe; al salir del campo, una cifra aceptada se formatea como en el teléfono (`useQuantityText` en `web/src/components/useQuantityText.ts`). Lo escribe `draft.writeQuantity` (`NewSaleRegister.tsx`).
- **−.** Queda desactivado cuando el paso llevaría la cantidad a 0 o menos, y nunca saca la línea, igual que en el teléfono (`QuantityField` con `floor="positive"`). Una línea se saca solo con Remove line, en su detalle.
- **Cantidad rechazada.** Los mismos rechazos que en el teléfono, debajo del campo y recién al salir de él (`QuantityField`). La línea muestra No price y ningún total desde que el texto deja de ser válido (`saleLineStateOf`).
- **Sin precio.** Muestra No price y ningún total, y la cantidad solo se puede bajar (`decreaseOnly` de `saleLineStateOf`).
- **Cargando.** La marca de carga ocupa el lugar del precio y no hay total; nunca se ve una cifra vieja (`PriceCell` en `SaleLineRow.tsx`).
- **Product que ya no está.** Con las lecturas listas (`ready`), No price y la oración que ya existe, debajo de la línea. Antes de eso, la marca de carga (`refusalShown` de `saleLineStateOf`).
- **Dónde van No price y la marca de carga.** Al lado del nombre, en el lugar del precio por unidad.
- **Gift.** Muestra "gift" en el lugar del precio por unidad y un total de $0 (el cero del Money format) (`total.mark` de `saleLineStateOf`). La marca es texto atenuado, no una píldora. Cambiar la cantidad conserva el Gift.
- **Special price.** Muestra "special" en el lugar del precio por unidad, con el mismo aspecto, y el total tipeado (`total.mark` de `saleLineStateOf`). Cambiar la cantidad no cambia ese total.
- **Customer con el tipo pendiente.** Una línea con Gift o Special price ya muestra su total, porque el tipo no la puede cambiar; las demás muestran la marca de carga.
- **Detalle.** El nombre sigue abriendo el detalle de línea con el botón "Edit «Product»", que llama a `onOpenLine` con el id de su Product. Usar el campo no lo abre. Marcar un Gift, poner un Special price y sacar la línea se hacen ahí.

## Anfitrión: elegir el register por ancho

Desde la parte 3 de GH-1605, `web/src/screens/ventas/NewSaleSheetHost.tsx` monta el register, y desde la parte 1 de GH-1750 está en ruta (ver En ruta). Las reglas generales del anfitrión (guarda de salida, Escape, salidas, Collect, detalle de línea) están en sale-in-progress.md, "Anfitrión de New sale"; acá va solo lo que agregan el register, el cruce de 900 px y la apertura con el Customer de la entrada.

### Ancho

- `NewSaleSheetBody` dibuja `NewSaleRegister` cuando `useViewport()` es `'computer'` y `NuevaVentaSheet` si no.
- Los dos reciben el mismo `draft`, `customer`, `reads`, `pricing`, `repricingNote`, `lineRead`, `nameOf`, `onOpenLine`, `onCollect` y `onClose={close}`. El register recibe además `recentCustomerIds` (`reads.recentCustomerIds ?? []`), `onChosen`, `onCreate={onCreatePrefilled}`, `inert={covered}`, `focusRequest`, `customerQuery`, `onCustomerQueryChange`, `queryEpoch` y `onCustomerFieldLeft`. El teléfono conserva su `onChangeCustomer`, que abre la búsqueda de Customer.
- El único efecto que lee el ancho es el del cruce de 900 px (ver "Cruce de 900 px con un formulario apilado"). Nunca reescribe por su cuenta la entrada abierta (`over`), el borrador ni la pila de Sheets: solo llama a `closeStacked()`. Collect y el detalle de línea siguen montados por el anfitrión.
- El anfitrión emite un `focusRequest` solo en el borde de cierre del nivel 1 de una entrada `create` que no cerró un cruce: al campo de búsqueda de Products si guardó, al CustomerTypeahead si no. Un cierre por un cruce no enfoca nada. La excepción es el recorrido que empezó en Collect con "Choose a customer" (ver `owes-it.md`): la acción cierra Collect y el anfitrión pide el foco en el CustomerTypeahead, y un Create customer que guarda durante ese recorrido no pide ningún foco, porque Collect se reabre.

### Apertura con el Customer de la entrada

(Parte 3 de GH-1687. Vale igual en el teléfono y en el register; en el teléfono el Customer se ve en su fila de Customer y en el register en la línea de Customer, las dos dibujadas por `CustomerLine`.)

- **Lectura de la entrada, una sola vez.** El anfitrión lee el id de apertura una sola vez, al montar (en el inicializador de `useState`), con `openingCustomerIdOf(location.state)` de `web/src/components/feedback.ts`, el único lector de ese id. Toma lo que da `readNewSaleState` y lo acepta solo si son dígitos sin signo ni cero inicial (`/^[1-9][0-9]*$/`) y un entero seguro (`Number.isSafeInteger`); ese es el id de apertura, que pasa como `customerId` inicial de `useSaleDraft`. Cualquier otro valor (ausente, no numérico, cero, negativo, decimal, con exponente, con espacios, con cero inicial o mayor que el entero seguro) abre sin Customer, sin hacer ninguna lectura y sin ningún mensaje. Un cambio posterior del estado de la entrada no cambia el Customer; después de abrir, solo lo cambia la elección de la vendedora. Ningún archivo salvo `inAppState.ts` escribe la marca inApp: los links de entrada arman su estado con `inAppState(...)`, y `newSaleFor` solo como su extra.
- **Sin guardar.** Abrir con un Customer y sin líneas no cuenta como sin guardar (`isDirty` es `lines.length > 0`, sale-in-progress.md), así que Close, Escape y el volver del teléfono salen sin preguntar.
- **Dónde vive el Customer.** El id del Customer vive solo en `draft.state.customerId`. Todo cambio o limpieza posterior al montaje, el 404 de la lectura de apertura incluido, pasa por `onChosen`, nunca por `draft.removeCustomer` ni `draft.chooseCustomer` desde un callback de lectura. `onChosen(picked, { keepQuery })` vacía el texto del cuadro de búsqueda de Customer salvo con `keepQuery`; ninguna llamada existente lo pasa, solo la limpieza del 404.
- **Lectura de apertura.** `useQuery(customerQueryOptions(String(openingId)))`, habilitada solo mientras `draft.state.customerId === openingId` y ningún registro elegido tiene ese id, y juzgada con `openingReadOf`. Hay un solo Customer derivado, `known = chosen (cuando su id es el del borrador) ?? openingRecord`, que usan `customerViewOf`, el `enabled` de la lectura de Customer types y la prueba de reintento dentro de `onChosen`. Un registro en caché sigue siendo el del Customer mientras su nueva lectura dice 404, así que el commit que ve el 404 todavía cotiza como el anterior y `onChosen` juzga la limpieza contra ese precio.
- **Mientras carga el nombre.** La vendedora puede agregar líneas (`addWhilePending`, ver Izquierda: Products): su precio muestra la marca de carga hasta que se conoce el Customer. El Customer se muestra como pendiente, con la marca de carga que ya existe (en el teléfono en su fila de Customer, en el register en la línea de Customer): nunca "No customer" ni un nombre viejo. Collect no se ofrece hasta que la lectura se asienta; lo decide `saleBarState` (el estado contando de la barra), así que se oculta, nunca se desactiva. Cobrar para alguien que la vendedora no ve registraría una venta, y quizá una deuda, a su nombre.
- **Llega el nombre.** El nombre se muestra, Collect se ofrece y las líneas se cotizan con la Pricing rule de ese Customer; el precio de Customer type rige solo con el interruptor Customer types encendido (pricing-settings.md). No hay Re-pricing note: `committedRef` arranca en el id de apertura, y abrir no es un cambio de Customer.
- **404 (Customer eliminado, o un id de otro Business).** Los dos casos son iguales, así que nada revela que exista un dato de otro Business (BRIEF, restricciones). Nadie queda elegido: el teléfono dice "No customer" en su fila, y el register saca la línea de Customer y queda con el cuadro de búsqueda en su estado sin Customer, conservando lo que la vendedora ya había tipeado en él. Las líneas van a List price, la venta sigue y Collect se ofrece. No hay mensaje propio: "List prices applied" se muestra solo cuando el precio de alguna línea se movió, según la regla del Re-pricing note (re-pricing-note.md).
- **Cómo se limpia ante un 404.** Es la única escritura que hacen las lecturas, y el comentario de cabecera del anfitrión dice sus cuatro reglas:
  1. su efecto se declara después del efecto que actualiza `committedRef`, así `onChosen` juzga el cambio contra el render que se confirmó y no contra el que produjo el 404;
  2. corre en un commit, nunca durante el render, una sola vez por id de apertura (el pestillo `clearedFor`) y solo mediante `onChosenRef.current(null, { keepQuery: true })`, nunca `draft.removeCustomer`, así que las reglas del Re-pricing note valen como para cualquier quitada;
  3. pasa `keepQuery`, así un 404 nunca cambia el texto tipeado en el cuadro de búsqueda;
  4. espera mientras algo tapa la venta (`covered`: Collect, el detalle de línea, Create customer o la pregunta de salida) y corre cuando se destapa, así una Collect abierta nunca se recotiza bajo las manos de la vendedora.
  Un 404 que llega después de que la vendedora eligió a otro Customer, o después de "No customer", no limpia nada.
- **404 de un Customer ya conocido por la caché.** Si el registro venía de la caché de Customers, una línea estaba cotizada al precio de su tipo y la nueva lectura responde 404, la línea pasa a List price y se muestra "List prices applied": es un cambio real desde un Customer conocido que movió un precio (glosario, Re-pricing note). Lo confirmó el PM el 2026-12-19. Si en ese momento Collect está abierta, el Customer sigue hasta que se cierra; guardar manda un solo `POST /api/sales`, el servidor responde 404 `sale.customer_not_found` sin guardar nada y la Collect Sheet muestra su rechazo existente de venta no guardada. Al cerrar Collect, el Customer se limpia y se muestra "List prices applied".
- **Falla de red o del servidor.** Solo un 404 limpia el Customer de apertura. Con una falla de red o del servidor el Customer sigue elegido pero pendiente (la forma `{ kind: 'nameFailed', cause }` de la vista), las líneas no se tocan y Collect no se ofrece; Enter en el cuadro de búsqueda de Customer o en la búsqueda de Products no manda ninguna venta. Los datos en caché ganan sobre una falla que no es 404, porque limpiar ante una falla pasajera cambiaría precios en silencio. El aviso va con `customerNoticeOf`: el Offline notice (SinConexion) para la red y ErrorGenerico para el servidor, sin botón y sin envoltorio; en el teléfono debajo de la fila de Customer (después del lugar del Re-pricing note), en el register directamente debajo de la línea de Customer. Elegir otro Customer o "No customer" devuelve Collect; volver a elegir al mismo Customer funciona como reintento.
- **Sin texto nuevo.** No hay ninguna clave nueva en el Copy module ni redacción nueva.

### Create customer en el nivel 1

- `Over` suma la clase `{ kind: 'create'; prefill: CustomerPrefill; token: number; saved: boolean }`.
- `createEntryOf(over)`, pura y local del anfitrión (vive en `NewSaleSheetHost.tsx`), da `{ floor, token, saved, close }` o null: `create` da el piso 1 y `close: 'one'`; el `customer` del teléfono con `creating` da el piso 2 (`CREATE_CUSTOMER_FLOOR`) y `close: 'all'`; cualquier otra cosa da null. Es la única fuente del piso de la guarda, del token contra guardados viejos y del paso de cierre de Create customer; nunca el ancho ni las constantes del nivel 2 del teléfono. Como un cruce cierra cualquiera de las dos entradas, sus reglas nunca llegan a la otra disposición.
- La guarda de salida la lee: `sheetFloor = entry?.floor ?? SALE_SHEET_FLOOR`, `sheetDirty = entry !== null && form.dirty && !entry.saved && crossing === null`, y queda armada por `saleDirty || (entry !== null && form.dirty)`. `crossing` es el id del cruce cuyo único cierre está pendiente, o null (ver el cruce de 900 px).
- `onCreatePrefilled(prefill)` sube el token, pone `savingRef` en false, hace `form.reset({ ...prefill, typeId: '' })` y abre `{ kind: 'create', ... }`. El `onCreate(query: string)` del teléfono conserva su firma y también arranca `savingRef` en false.
- `CustomerFormCore` se dibuja en `SheetLevel` 1 mientras `over.kind === 'create' && sheet.isOpen`. En la computadora usa el marco que ya tiene el formulario de Customer, sin diseño nuevo ni pulido dedicado. Su `onSavingChange` (en las dos formas de montarlo) escribe `savingRef` solo mientras el token de su apertura es el actual (`savingOf(token)`), así que el `finally` de un guardado viejo nunca suelta la retención de uno más nuevo.
- **Cierre.** Un formulario sin tipear cierra de inmediato con Close, Escape y volver. Uno tipeado pregunta una vez "Discard the customer?", nunca "Discard the sale?"; las dos respuestas conservan las líneas. Después de un Close, el CustomerTypeahead conserva su texto y tiene el foco. Un cruce de 900 px es la excepción: cierra sin preguntar y sin enfocar (ver abajo).
- **Guardado.** `onFormSaved` ignora un guardado salvo que `token === tokenRef.current` y `readDepth() >= entry.floor`. Si no lo ignora, llama a `onChosen(customer)`, sube `queryEpoch` y marca `saved`; después un efecto, atado al token, saca la entrada según `close`: `sheet.close()` para `create` (un paso, el register queda en pantalla) y `closeAll()` para el camino del teléfono. Con el interruptor Customer types encendido, las líneas se recotizan. El typeahead se remonta vacío, la línea de Customer muestra al Customer nuevo y el foco va al campo de búsqueda de Products del register, para agregar la línea siguiente, salvo en el recorrido que empezó en Collect con "Choose a customer": ahí se reabre Collect (ver `owes-it.md`). La siguiente lectura de Customers del typeahead (al volver a enfocarlo) ya lista al Customer nuevo; el anfitrión no invalida nada.
- **Guardado tardío.** Uno que llega después de cerrar (con Close o por un cruce) se ignora y no se muestra nada: la venta queda como la dejó la vendedora, y el Customer existe en el Business y se encuentra en Customer search como cualquier otro.

### Tapado

- `covered = (over.kind !== 'none' && sheet.isOpen) || <la pregunta de salida en pantalla>` es el `inert` del register. Lo pone solo el anfitrión, mediante la prop `inert` de la Sheet. Desde la parte 3 de GH-1687 también demora la limpieza del Customer de apertura ante un 404 hasta que se destapa.
- Mientras Collect, el detalle de línea, Create customer o la pregunta de salida están abiertos, el `main` del register lleva `inert` y el diálogo queda fuera de él. Al cerrarse, `inert` se va y Add vuelve a funcionar.

### Collect y detalle de línea

- Un guardado rechazado conserva las líneas y el medio elegido; el reintento manda exactamente un `POST /api/sales`, cuyo cuerpo es igual a `saleBodyOf`, sin Received ni Change.
- Una falla de red deja abierta la Collect Sheet con su propia oración "The sale was not saved"; no se pierde nada y la vendedora reintenta desde ahí.
- "Owes it" se ofrece siempre. Sin Customer, Collect dice que falta y ofrece "Choose a customer", y no manda ningún pedido. La acción cierra Collect y lleva al campo de Customer; cuándo Collect se reabre y cuándo no, lo dice `owes-it.md`.
- El detalle de línea se abre con un clic en el botón "Edit «Product»" de la línea; cerrarlo conserva todas las líneas y no pregunta nada.
- Abrir Collect pone `savingRef` en false antes de abrirla; solo el `onSavingChange` de Collect lo vuelve a escribir.

### Escape

- Con la lista del typeahead abierta, cierra solo la lista.
- Con la lista cerrada y líneas en la venta, pregunta "Discard the sale?".
- Close sin líneas sale de inmediato.

### Cruce de 900 px con un formulario apilado

(Parte 4 de GH-871. Reemplaza la regla de la parte 3 de GH-1605, según la cual la entrada abierta seguía abierta y tomaba la forma del ancho nuevo).

- **Qué se cierra.** La búsqueda de Customer, Create customer (sin tipear o tipeado, en el nivel 1 de la computadora o en el nivel 2 del teléfono), Collect y el detalle de línea. Cualquiera de ellos abierto en un cruce de 900 px, en cualquier sentido, se cierra, a profundidad 1 o 2 (Collect con su Selector de medio abierto incluido). Un solo cruce deja la profundidad del router en 0.
- **Dónde queda la vendedora.** En la venta tal como está, en la disposición nueva: el register a 900 px o más, la Sheet de New sale debajo. No se scrollea, enfoca ni resalta nada: después de un cruce que cierra Create customer en la computadora, el CustomerTypeahead no recibe el foco. El path no cambia.
- **Qué se conserva.** Las líneas, el Customer, la Note y la fecha de la Sale in progress quedan intactos, y no se crea ni se guarda nada. Un Customer que Create customer ya guardó sigue guardado, y sigue en la venta si ya estaba puesto en ella.
- **Qué se descarta, sin preguntar.** Lo tipeado en el formulario que se cierra y no confirmado se descarta: un Create customer a medio tipear, el texto de la búsqueda de Customer del teléfono y Received (que nunca se guarda). En el detalle de línea, un cruce se comporta como su Close y no confirma la edición: un cambio de cantidad no confirmado se pierde. Un cruce nunca muestra "Discard the sale?" ni "Discard the customer?", ni ningún aviso; si "Discard the customer?" ya estaba en pantalla en el cruce, se descarta y no queda ningún diálogo sobre la venta. Después del cruce, la guarda vuelve a ser la de siempre: abrir de nuevo Create, tipear y tocar Close pregunta "Discard the customer?". El CustomerTypeahead del register no es un formulario apilado: su texto (`customerQuery`, del anfitrión, que vacía todo `onChosen` sin `keepQuery`) sigue su regla y sobrevive al cruce, ida y vuelta; el estado abierto de su lista y de la fila Date, shipping and note no (la fila se dibuja cerrada, con la fecha y el envío del borrador intactos).
- **Collect guardando.** Mientras Collect guarda (`over.kind === 'collect' && savingRef.current`), un cruce no hace nada y Collect queda abierta: la Sale nunca queda a medio guardar ni se guarda dos veces. Si el guardado sale bien, la vendedora recibe el resultado de siempre ("Sale to {name} saved" con Undo), sin ningún cierre extra después. Si falla, Collect queda abierta con su error normal en la disposición nueva; desde ahí Close funciona como siempre y un cruce posterior la cierra como a cualquier otro formulario.
- **Cómo cierra, una vez por cruce real.**
  - Un solo efecto atado a `useViewport()` lee el ancho, con un pestillo `lastViewport`: si el pestillo ya es igual al ancho, vuelve; si no, escribe el pestillo primero y después llama a `closeStacked()` (mediante una referencia que un `useLayoutEffect` mantiene al día).
  - `closeStacked()` vuelve sin hacer nada mientras Collect guarda o cuando la profundidad ya es 0 (`readDepth() === SALE_SHEET_FLOOR`): sin estado y sin navegación. Si no, cuando la guarda retiene un cierre que solo cambia la Sheet (`blocker.state === 'blocked' && onlySheetChanges(location, blocker.location)`, es decir "Discard the customer?"), llama a `blocker.reset()`; un cambio de path retenido nunca se toca. Después sube el id del cruce (`crossing`), que apaga `sheetDirty` para ese único cierre.
  - Un segundo efecto, atado a `crossing` y con su pestillo `poppedFor`, hace el cierre en el commit siguiente: vuelve a mirar si Collect empezó a guardar o si la profundidad ya es 0, y en ese caso termina el cruce (`crossing` en null); si no, llama a `closeAll()`.
  - El borde de cierre del nivel 1 (`wasOpen`) limpia `crossing` y `over` como en cualquier cierre. Ningún efecto del cruce escribe `over` ni el borrador.
  - `useLeaveGuard` no cambia: Close, Escape y el gesto de volver conservan sus preguntas.
  - Así un cruce cierra una sola vez, aun bajo Strict Mode; un cruce sin formulario abierto no navega; ir y volver cierra de nuevo un formulario en el segundo cruce.
- **Sin texto nuevo.** No hay ninguna clave nueva en el Copy module.

### Teléfono

El teléfono conserva su New sale tal cual: la misma Sheet, con su fila de Customer que dice "No customer" cuando no hay nadie elegido, Create customer en el nivel 2 (`CREATE_CUSTOMER_FLOOR`), que al guardar cierra las dos Sheets con `closeAll()`, y las mismas preguntas, salvo tres cambios: el cierre de lo apilado en un cruce de 900 px, la apertura con el Customer de la entrada (parte 3 de GH-1687), que vale igual en las dos disposiciones, y el total de la línea (GH-1787). Desde la parte 3 de GH-1687 su fila de Customer es `CustomerLine`, montada siempre (`none` incluido), con su link Change como `action` y su Re-pricing note como `between`.

**Total de la línea en el teléfono (GH-1787).** La fila de línea muestra además su total cuando su cantidad no es 1.

- Se juzga sobre la cantidad leída (`total.quantityIsOne` de `saleLineStateOf`): "1,00" cuenta como 1 y 0,5 no.
- Va en su propio renglón al final de la fila, debajo del campo, alineado a la derecha, y fuera del botón "Edit «Product»", cuyo nombre accesible lo taparía.
- Sale del mismo `pricing` que el resto de la venta. Una línea rechazada, sin precio, cargando o cuyo Product ya no está no lo muestra.
- Las líneas con Gift o Special price siguen la misma regla, sin ninguna marca nueva: su celda de precio no cambia.
- La celda de precio que ya existe, la pista de stock, el Quantity field y los rechazos no cambian.

Esto rige sobre lo que quantity-field.md, sale-lines.md y sale-in-progress.md dicen de lo que muestra esa fila.

## Copy

- `NEW_SALE_REGISTER_TEXT` en `web/src/copy/sales.ts`:

  | Clave | Texto |
  |---|---|
  | `panelName` | 'Sale in progress' |
  | `tableName` | 'Products' |
  | `linesEmpty` | 'Products you add show up here.' |
  | `moreDetails` | 'Date, shipping and note' |

  El título del panel no está en la tabla: lee la clave `shell:sale`.

- `linesEmpty` vive en `sales.ts` y no en `emptyStates.ts`, porque describe un borrador en memoria y nunca una lista leída.
- La fila de línea del register (GH-1787) reusa las palabras que ya existen: los nombres accesibles y los rechazos del Quantity field, No price, la oración del Product que ya no está, "gift" y "special" (`ruleGift` y `ruleSpecial`).
- El anfitrión no agrega ninguna clave: reusa "Discard the sale?" y "Discard the customer?" (`CUSTOMERS_TEXT.discardTheCustomer`). El cruce de 900 px no agrega ninguna. La apertura con el Customer de la entrada y la línea de Customer tampoco: reusan el nombre del Customer, "No customer", "List prices", "Prices for {type}", "List prices applied", la marca compacta de carga, el Offline notice y ErrorGenerico.
- El baseline de i18n se regenera con `npm --prefix web run i18n:baseline -- --update` y nunca se edita a mano.
- Los imports de `sales.ts` figuran en `web/src/architecture/i18nOffenders/copyImports.json` (issue 351), el de `CustomerLine.tsx` incluido desde la parte 3 de GH-1687.

## Pendiente de GH-1787

La validación final de GH-1787 se hizo leyendo el código, los estilos y los tests: la app de muestra no arrancó, así que nadie recorrió estas pantallas ni las comparó con un dibujo ("not compared"). Quedan abiertos, sin frenar la entrega:

- **8px en el botón Add de la tabla de Products.** Su celda no tiene padding, así que el botón puede llegar a los divisores de la fila. La decisión del humano vale para cualquier control, a cualquier ancho: falta cumplirla acá.
- **Rótulo y campo de Customer.** Entre los dos hay 4px (`--espacio-xs`); el diseño pide 8px.
- **Lista de Customers y barra.** El diseño pide que la lista termine al menos 8px arriba del divisor de la barra a 1280x600. Su alto máximo es fijo (siete filas de 44px) y ningún test mide esa distancia.
- **Lista de Customers con un Customer ya elegido.** El cuadro de búsqueda arranca más abajo, debajo de la línea de Customer; nadie verificó que la lista se vea entera en ese caso.
- **Lugar de No price y de la marca de carga.** El diseño los pide a la derecha del campo; están al lado del nombre.
- **Peso del total en el teléfono.** El diseño pide peso 600; el estilo no fija ninguno.
- **− en el paso más chico.** El pedido decía que − saca la línea "como en el teléfono", pero en el teléfono queda desactivado. Se construyó lo que hace el teléfono; falta que el dueño lo confirme.

## Pendiente desde el flip de GH-496

Estos puntos se anotaron antes de que el register tuviera ruta. GH-1787 no revisó cuáles se cerraron con el flip: cada uno sigue acá hasta que alguien lo confirme.

- **Montaje.** El register se monta como la página entera, o como la pantalla directa de `.columna-principal` dentro de `.disposicion`, sin wrapper ni scrim y sin nada apilado arriba. Así el contrato de alto vale tal como está escrito.
- **Sin `aside`.** El register no lleva `aside`: la confirmación de salida y cada Sheet se dibujan fuera del marco, como hace `NewSaleSheetHost`, porque el marco es `overflow: clip`.
- **Aviso sin conexión.** El aviso en el flujo (`.aviso-sin-conexion`) suma alto arriba del marco, así que el anfitrión tiene que mantener el total y Collect a la vista mientras se muestra.
- **Chequeo e2e.** La barra fija y la búsqueda fija se verifican por e2e a 1280x600 con una venta larga. GH-1787 agregó en `web/e2e/sales.spec.ts` un caso con tres líneas (Collect a la vista y la página sin scroll) y otro con la lista de Customers abierta en una venta vacía, con cinco Customers. El chequeo completo pide:
  - el total y Collect a la vista;
  - la página sin scroll;
  - el campo de búsqueda a la vista mientras la tabla scrollea;
  - la fila elegida con ArrowDown nunca tapada por la etiqueta;
  - cada coincidencia de Customer (hasta 7) legible con la venta vacía;
  - lo mismo con el aviso sin conexión a la vista.
- **Captura de la apertura con Customer.** Hacer la Design capture lado a lado de los estados pendiente, fallido y limpiado por un 404, en las dos disposiciones, y recorrerlos en la app en marcha: en la parte 3 de GH-1687 se validaron solo leyendo el código.
- **Marco distinto del dibujo.** El marco de página del register difiere del dibujo, que muestra un panel de 880 px sobre un fondo oscurecido (scrim).
- **Nota de fecha en la computadora.** Una nota de fecha en la computadora necesitaría una instantánea que guarde el anfitrión, nunca el register.
- **Scroll a la línea nueva.** Scrollear hasta una línea recién agregada en una venta larga es un punto abierto para evaluar, no un requisito.
- **Fila Date, shipping and note en una venta larga.** Es la última fila del área de líneas, así que en una venta larga hay que scrollear para llegar a ella; el dibujo la muestra como un link arriba de Collect. Es un roce para evaluar.
- **Estilo del panel.** El panel construido es una caja de 24rem con borde completo y radio `--radio-campo`, una columna flex con el total y Collect fijos abajo. El dibujo `NuevaVentaCompu.dc.html` lo muestra como una columna de alto completo, de 340 px, separada de la tabla de Products solo por una línea a la izquierda (`border-left`). El dueño aceptó esa desviación el 2026-12-18 (marcada, parte 2 de GH-1628).
- **Fila de línea (GH-1787).** El dibujo `NuevaVentaCompu.dc.html` muestra la cantidad como texto ("2 × Café en grano … $11.800") y − / + solo en las tarjetas de Products; `NuevaVentaClienteCompu` ya dibuja − cantidad + y un monto en cada línea, con el − activo en 1. El campo tipeable con su Unit, el precio por unidad y el total en el renglón del campo son diferencias con el dibujo (la disposición es la decisión del humano, Design 1: B), y las marcas de gift y special no están dibujadas. El total de la línea en el teléfono no se comparó con ningún dibujo ("not compared"). Se informan al dueño.
- **Estados sin dibujo aprobado.** Van al dueño, por la regla del 2026-12-03: el panel vacío, la barra cargando, la línea sin precio, rechazada, cargando o de un Product que ya no está, la fila de detalles abierta en la computadora y el detalle de línea en la computadora.
- **Respuestas visibles sin chequear contra un dibujo (parte 3 de GH-1605 y parte 4 de GH-871).** Dónde va el foco después de un guardado, el marco de Create customer en la computadora, la pregunta de salida a ancho computadora, lo que muestra la computadora después de guardar una venta y lo que ve la vendedora después de un cruce de 900 px (la venta, sin formulario apilado). No hay dibujo aprobado de un cruce; si uno difiere, decide el dueño.
- **Apertura con el Customer de la entrada (parte 3 de GH-1687).** La línea de Customer con nombre, pendiente o fallida es la decisión 1 del humano (A) y no tiene un dibujo aprobado propio; el estado sin Customer (sin línea, solo el cuadro de búsqueda) coincide con `NuevaVentaClienteCompu`. El campo pendiente del teléfono, "No customer" después de un 404, Collect oculto mientras carga o tras una falla, el aviso de falla en las dos disposiciones y la nota de un 404 en caché quedan sin verificar, no como desviación. Si aparece un dibujo y difiere, decide el dueño.
- **Observaciones de la apertura con Customer (parte 3 de GH-1687).** Mientras carga el nombre, nada dice por qué Collect y el total están ocultos. Un 404 es silencioso a propósito, para no revelar datos de otro Business. Una falla de lectura no tiene control de reintento: volver a elegir al mismo Customer es el único reintento, y nada lo dice. En la Sheet, el Re-pricing note queda entre la fila de Customer y el aviso de falla; en el register no hay nada entre la línea y el aviso.
- **Cruce en la app en marcha.** El cierre en el cruce de 900 px no se recorrió en la app en marcha ni en un dispositivo; queda sin verificar, no fallado.
- **Lo descartado en un cruce, en silencio.** Una edición de línea no confirmada en su detalle, un Create customer a medio tipear o un texto de búsqueda se pierden sin aviso, y rehacerlos puede costar más que un toque. Es una observación: si resulta un problema, el arreglo es del Close propio de cada formulario, no del cruce.
- **Otras desviaciones del dibujo.** El pago se elige en el paso de cobro, no en el panel (el dibujo pone Paid/Owing y el medio en el panel; dónde va lo decide el dueño). La cabecera puede sumar la cantidad de artículos. Una falla de red en Collect muestra la oración propia de la Collect Sheet, no el Offline notice.

## Métricas

- **Cantidad y total en la línea (GH-1787).** No se construye ninguna medición de uso. Lo miden:
  - `NewSaleRegister.test.tsx`: la cantidad a la vista, tipeada y movida con − / +; el − desactivado en el paso más chico; la línea que se va al sacarla desde su detalle (en `NewSaleSheetHost.register.test.tsx`, que monta el detalle); el rechazo debajo de la línea; Gift y Special price en la línea; y el total de 5 unidades al Bulk price;
  - `NuevaVentaProductos.test.tsx`, en el teléfono: el total a la vista cuando la cantidad no es 1, ausente cuando es 1 y ausente en una línea rechazada, sin precio, cargando o cuyo Product ya no está;
  - `newSaleView.test.ts`: el total, la marca y si la cantidad es 1, derivados junto con el precio;
  - dos e2e a 1280x600 en `web/e2e/sales.spec.ts`: uno con tres líneas de cantidades distintas y los 8px de aire en el panel, y otro con la lista de Customers abierta en una venta vacía, entera y sin tapar la etiqueta;
  - el dueño, que registra en la computadora un pedido real de varias líneas sin abrir ningún detalle para ver o corregir una cantidad.
- **Registro en una sola pantalla y sin cotizar de memoria.**
  - Se cumple por estructura: el register no calcula ninguna cifra y la venta se arma y se cobra sin salir de la pantalla.
  - La vara de BRIEF en la computadora es menos de un minuto cronometrado.
- **Misma venta que en el teléfono (parte 3 de GH-1605).** Una venta de varios Products con un Customer elegido o recién creado se guarda con exactamente un `POST /api/sales`, cuyo cuerpo es igual a `saleBodyOf`, con los precios de Customer type cuando el interruptor está encendido, y nunca con Received ni Change. Lo verifican `NewSaleSheetHost.register.test.tsx` y `NewSaleSheetHost.register.create.test.tsx`.
- **Nada tipeado se pierde salvo en un cruce (parte 3 de GH-1605, acotada por la parte 4 de GH-871).** Ni un Close, ni un Escape, ni un guardado fallido pierden lo tipeado; "Discard the sale?" o "Discard the customer?" se pregunta solo por lo que se perdería, y solo la pregunta de eso. Un cruce de 900 px descarta sin preguntar solo lo no confirmado del formulario apilado que cierra, nunca lo que está en la Sale in progress. Lo verifican los casos Escape y Collect de `NewSaleSheetHost.register.test.tsx` y los de Create de `NewSaleSheetHost.register.create.test.tsx`.
- **Un cruce nunca cuesta la venta (parte 4 de GH-871).** Con cada formulario apilado abierto en el cruce (búsqueda de Customer, Create customer sin tipear y tipeado en el teléfono y en la computadora, Collect y detalle de línea), el formulario se cierra, la profundidad del router queda en 0, el path, las líneas, el Customer, la Note y la fecha quedan intactos, y ni "Discard the sale?" ni "Discard the customer?" aparecen, tampoco cuando "Discard the customer?" ya estaba en pantalla. Lo verifica `NewSaleSheetHost.crossing.test.tsx`, bajo `<StrictMode>` y con `renderWithViewport`/`flipViewport`.
- **Un cruce vuelve a la venta desde cualquier profundidad (parte 4 de GH-871).** Collect con su Selector de medio abierto (profundidad 2) vuelve a 0 en un solo cruce, e ir y volver cierra de nuevo en el segundo cruce. Lo verifica `NewSaleSheetHost.crossing.test.tsx`.
- **Un guardado nunca se interrumpe (parte 4 de GH-871).** Un cruce durante un guardado de Collect deja Collect abierta; si el guardado falla, Close funciona y un cruce posterior cierra una Collect reabierta. Un guardado de Create cortado por un cruce no elige al Customer cuando llega, y su `finally` viejo no suelta la retención de un guardado nuevo. Lo verifica `NewSaleSheetHost.crossing.test.tsx`.
- **Un cruce sin formulario no cambia nada (parte 4 de GH-871).** Un cruce a profundidad 0 no hace ninguna navegación, en ningún sentido. Lo verifica `NewSaleSheetHost.crossing.test.tsx`.
- **La guarda sigue igual fuera del cruce (parte 4 de GH-871).** Después de un cruce, reabrir Create, tipear y tocar Close pregunta "Discard the customer?"; un cruce no enfoca el CustomerTypeahead, y su texto ("Mar") sobrevive al cruce. Lo verifica `NewSaleSheetHost.crossing.test.tsx`.
- **Solo un id de apertura válido abre con Customer (parte 3 de GH-1687).** `openingCustomerIdOf` acepta '7' y da null para '0', '-3', '7x', 'abc', '1e1', ' 7', '7.0', '0x7', '07', un valor mayor que `MAX_SAFE_INTEGER` y un estado ausente. Lo verifica `feedback.test.ts`.
- **Abrir con el Customer de la entrada (parte 3 de GH-1687).** Con `newSaleFor('7')` se ve el nombre (en el register, en la línea de Customer), la línea agregada sale al precio del tipo, no hay Re-pricing note y Close sale sin preguntar. Lo verifican los tests del anfitrión (`NewSaleSheetHost.opening.test.tsx`) mediante `web/src/test/newSaleHost.tsx`, con fetch falseado.
- **La vendedora siempre ve quién está elegido en el register (parte 3 de GH-1687, decisión 1 del humano).** Con un Customer, la línea de Customer muestra su nombre y su línea de precios, o la marca de carga mientras está pendiente; elegir una coincidencia en el cuadro de búsqueda la muestra con ese nombre. Sin Customer (al abrir sin uno, después de "No customer" y después de un 404) no hay línea de Customer ni ningún texto "No customer" arriba del cuadro de búsqueda, y un `focusRequest` al Customer sigue enfocando el campo del typeahead. Lo verifican los tests del anfitrión a ancho computadora y `NewSaleRegister.test.tsx`.
- **Un 404 nunca frena la venta (parte 3 de GH-1687).** Un 404 mientras la lectura está pendiente, con una línea ya agregada, deja a nadie elegido, la línea a List price, sin nota y Collect alcanzable. Con el registro en caché, la línea al precio del tipo y una nueva lectura que responde 404, nadie queda elegido, la línea pasa a List price y se ve "List prices applied". Los dos casos pasan también bajo `<StrictMode>`.
- **Un 404 nunca pisa lo que hizo la vendedora (parte 3 de GH-1687).** Si eligió a otro Customer antes de que llegue el 404, no se limpia nada; un 404 viejo después de "No customer" no hace nada; un 404 seguido de una edición de línea no muestra nota; lo tipeado en el cuadro de búsqueda del register ("ana") sigue ahí después del 404. Con Collect, Create customer o el detalle de línea abiertos, el 404 espera a que se cierren; con Collect abierta y el Customer ya borrado en el servidor, se manda un solo `POST`, se ve el rechazo de venta no guardada y al cerrar Collect el Customer se limpia con "List prices applied". Lo verifica `NewSaleSheetHost.opening.test.tsx`.
- **Una falla que no es 404 nunca pierde nada (parte 3 de GH-1687).** Con una falla de red, el Offline notice está en el lugar en línea (en el register, debajo de la línea de Customer), el Customer sigue pendiente y Collect no se ofrece; Change → No customer devuelve Collect. Con una falla del servidor, lo mismo con ErrorGenerico. Con la lectura fallida, Enter en el typeahead o en la búsqueda de Products no manda ningún `POST /api/sales`.
- **Foco de una sola vez.** Lo verifica `NewSaleRegister.test.tsx`: un pedido actúa una vez, tapar y destapar no vuelve a enfocar, uno presente al montar no actúa y uno pedido mientras está inerte actúa una vez al irse `inert`.
- **Total y Collect siempre a la vista.** A 1280x600 con una venta larga se ven el total y Collect y la página no scrollea: solo scrollean las líneas y la tabla de Products.
  - Lo verifica `NewSaleRegister.css.test.ts`, que lee el CSS crudo (sin comentarios) y afirma:
    - ningún `@media`, `@supports` ni `@container`;
    - `.pantalla.nv-register` y `.disposicion .pantalla.nv-register` existen tal como están escritos, cada uno con `box-sizing: border-box`, `100dvh` y `overflow: clip`;
    - el marco dentro de la disposición lleva además `calc(100dvh - var(--inset-arriba) - var(--inset-abajo))`, `min-height: 0`, `padding: 0` y `flex: none`;
    - `100vh` ausente;
    - `.pantalla.nv-register > .cuerpo` lleva `display: grid`, `flex: 1`, `min-height: 0` y `overflow: clip`;
    - ninguna regla con el selector exacto `.nv-register` declara `display: grid`;
    - `min-height: 0` en el panel y en los dos scrollers;
    - `flex-shrink: 0` en `.nv-register__head` y `.nv-register__bar`;
    - `overflow-y: auto` aparece exactamente dos veces, una en `.nv-register__scroll` y otra en `.nv-register__products`, y cada una con `overscroll-behavior: contain`;
    - `.nv-register__scroll` lleva `flex: 1` y padding de abajo (GH-1787);
    - `.nv-register__line-total` no se parte dentro de la cifra (GH-1787);
    - `.nv-register__products` declara `padding-inline`.
  - En pantalla lo verifica el chequeo e2e (ver Pendiente).
- **Búsqueda a la vista.** Al mismo tamaño, el campo de búsqueda de Products queda a la vista mientras la tabla scrollea.
  - Lo verifica el test de fuente:
    - `--nv-register-search-block` está declarado en `.pantalla.nv-register` con el valor `var(--alto-boton)` y lo usan tanto `scroll-padding-top` como el `min-height` de la etiqueta;
    - `.nv-register .prt__label` lleva `position: sticky`, `top: 0` y `box-sizing: border-box`.
  - En pantalla lo verifica el chequeo e2e (ver Pendiente).
- **Agregar sin duplicar.** Lo verifican los tests de NewSaleRegister.test.tsx:
  - un Product repetido en gram y en una Unit de 2 decimales (texto de `raisedQuantityText`);
  - dos Add seguidos;
  - "abc" rechazado;
  - un Product ausente de las lecturas.
- **Agregar con el Customer pendiente (parte 3 de GH-1687).** Con `addWhilePending`, una fila con la marca de carga se agrega con Add y con Enter; sin la prop no agrega, y una fila sin precio nunca agrega. Lo verifica `ProductResultsTable.test.tsx`.
- **Collect solo cuando `saleBarState` lo ofrece.** Lo verifican los tests de NewSaleRegister.test.tsx:
  - la línea sin precio;
  - el envío "1,x";
  - el cambio de fecha con la lectura retenida (ningún total viejo y 0 botones Collect).

## Fuera de esta capacidad

- Cualquier cambio en las reglas de precios, totales, avisos o rechazos: el register solo los muestra.
- Sacar una línea con el −, y marcar un Gift o poner un Special price en la línea: se hacen en el detalle de línea.
- Contar cuántas veces se usa la cantidad en la línea o se abre el detalle.
- El flujo del teléfono, que no cambia salvo el cierre de lo apilado en un cruce de 900 px, la apertura con el Customer de la entrada y el total de la línea.
- Qué links de entrada pasan un Customer a New sale (starting-place.md).
- Cambios en las Pricing rules, en las reglas propias del Re-pricing note, en la Customer search o en la Collect Sheet.
- Un Change en la línea de Customer del register, o una línea "No customer" cuando no hay nadie elegido.
- Un control de reintento o un mensaje propio para una lectura fallida o un 404 del Customer de apertura.
- Cambiar la forma del panel.
- Un aviso para un guardado tardío de Create customer.
- Conservar el scroll, el foco o lo tipeado y no confirmado de un formulario apilado de una disposición a la otra, y cualquier aviso o texto sobre el cierre en un cruce.
- Dibujos nuevos o pulido de la computadora más allá de las dos columnas, la barra fija, la búsqueda fija y la cantidad y el total en la línea, que son decisión del dueño.
