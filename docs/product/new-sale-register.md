## Jobs

**Cuando** estoy en la computadora y me llega por chat el pedido de un cliente, **quiero** agregar los Products, elegir el Customer (o ninguno) y cobrar la Sale desde una sola pantalla, con cada precio sacado de los precios vigentes en la fecha de la venta, **para** registrarla en menos de un minuto y nunca cotizar de memoria. (Parte 2 de GH-1630: la sirve el **New sale register**, la disposición de New sale para la computadora. Es el primer trabajo de BRIEF, "registrar un pedido en pocos toques con el total calculado", llevado a la computadora, que es secundaria (Phone first): no agrega ninguna capacidad que el teléfono no tenga. Ninguna vendedora lo ve hasta la parte que lo monta).

## Qué es

El **New sale register** es la disposición de New sale para la computadora. A la izquierda va la Tabla de resultados de Products de la computadora y a la derecha el panel de la **Sale in progress**: Customer, líneas, fecha, Shipping charged, Note y la barra con Collect. Es el componente `web/src/screens/ventas/NewSaleRegister.tsx`, con un `NewSaleRegister.css` mínimo de dos columnas simples, que usa solo tokens de diseño. No tiene pulido dedicado y nunca gana una decisión contra el teléfono (Phone first). Está construido a partir del dibujo aprobado `NuevaVentaClienteCompu`.

Las reglas de la Sale in progress (líneas, sin guardar, cómo se paga, fecha, dinero), de la Tabla de resultados de Products de la computadora, de la fila Date, shipping and note y de la barra de la venta están en sale-in-progress.md. El Re-pricing note está en re-pricing-note.md y la búsqueda de Customer en customer-search.md. Esta capacidad no las repite: dice solo cómo el register las arma en una pantalla.

Antes de esta parte, en la computadora New sale se abre desde el "+ New sale" de la barra lateral y usa el mismo formulario en su propio marco (Sheet). Si no, la vendedora usa el teléfono. Que no haya otro arreglo que valga la pena diseñar (como anotar el pedido y cargarlo después) es un supuesto de la entrevista. Si fuera distinto, esta parte no cambiaría.

## Sin ruta

- Hasta la parte que lo monta, ninguna ruta, entrada de navegación, bandera ni hook `data-*` llega al register. Se prueba solo con tests de componente (`NewSaleRegister.test.tsx`), con la API falseada a nivel de fetch y los anchos de `web/src/test-viewport.ts`.
- Figura en `web/scripts/docs/front-exclude.json` como `^src/screens/ventas/NewSaleRegister\.tsx$` (D-62e6dc23), junto a la entrada de CustomerTypeahead.
- La guarda `web/src/architecture/newSaleRegisterUnrouted.test.ts` tiene un solo checker, `importersOf(moduleName, files)`, que lee el árbol real de `src/` sin los comentarios. Tiene estas reglas, y cada una afirma primero que el archivo del módulo existe:
  1. El único importador que no es de test de ProductResultsTable es NewSaleRegister.
  2. El único importador que no es de test de CustomerTypeahead es NewSaleRegister.
  3. Ningún módulo que no es de test, salvo NewSaleSheetHost, importa NewSaleRegister.
  4. NewSaleSheetHost no tiene ningún importador que no sea de test.
- Qué cuenta el checker:
  - Cuenta un import estático (con o sin .tsx), un `export * [as x] from`, un `import()` dinámico y un `import.meta.glob` que nombra el módulo. En todos los casos tiene que haber un separador de path antes del nombre.
  - No cuentan un import de CSS, los módulos de test (`\.test\.tsx?$` o los que empiezan con `src/test/`), el módulo puro `sales/customerTypeahead` ni el nombre escrito dentro de un comentario.
  - Un glob que llega al módulo solo por un comodín tampoco cuenta.
  - El autotest tiene un caso por cada una de estas formas.
- Esta guarda reemplaza a `productResultsUnrouted.test.ts` y a `customerTypeaheadUnrouted.test.ts`, que se eliminaron en el mismo cambio. La parte que monta el register saca las dos entradas de front-exclude y la guarda.
- No tiene entrada en WalkState ni en `scripts/design/screens.json`. Por eso todavía no tiene Design capture ni Screen image, y la fila `NuevaVentaClienteCompu` del registro sigue capturando `NuevaVentaSheet`. Para la vendedora no cambia nada en pantalla.

## Reglas

### Props

- `draft`, `customer`, `reads`, `pricing`, `repricingNote`, `lineRead`, `nameOf`, `recentCustomerIds`, `onChosen(customer|null)`, `onCreate(prefill: CustomerPrefill)`, `onOpenLine(productId)`, `onCollect(sale)`, `onClose` e `inert`. Usan los mismos tipos que NewSaleSheetHost y NuevaVentaSheet.
- El componente no tiene `useState`, `useReducer` ni `useEffect`, y no calcula ningún precio, total, aviso ni rechazo. Toda cifra sale de `pricing` y de las funciones puras existentes (`saleBarState`, `saleLineStateOf`, `collectStateOf`, `shippingRefusalOf`).

### Marco

- Usa la Sheet compartida con `computer`, `computerDialog={false}`, frame main, `computerClass="pantalla nv-register"`, `touched={isDirty(draft.state)}` (la única regla de "sin guardar"), `onClose` e `inert`. `inert` llega al frame main.
- No tiene `role=dialog` ni overlay.

### Izquierda: Products

- `div.nv-register__products`, un grupo (`role="group"`) rotulado "Products" (`tableName`), con la Tabla de resultados de Products de la computadora (`ProductResultsTable`) sin cambios. La tabla recibe `customerTypeId={customerTypeIdOf(customer)}`, `lineRead` y `nameOf`.
- La tabla recibe el borrador con su `addProduct` reemplazado por `addOrRaise(draft, id, productUnitOf(<el Product de reads>))`, siempre sobre el borrador original:
  - Agregar un Product que ya está en la venta sube su cantidad un paso en la Unit de ese Product y nunca crea una segunda línea.
  - Dos Add seguidos suben dos pasos.
  - Una cantidad rechazada ("abc") deja la venta igual.
  - Un Product que falta en las lecturas no cambia nada y no lanza ningún error. La tabla no ofrece volver a cargar; la salida es elegir otro Product.
- El register nunca lee `.unit` ni usa `stepQuantity` o `parseQuantityInput`.
- El foco queda en el campo de búsqueda después de Enter.

### Derecha: panel de la Sale in progress

`<section aria-label="Sale in progress" className="nv-register__panel">` tiene exactamente tres hijos:

1. **Cabecera** (`div.nv-register__head`): el título `h2` "Sale" (`panelTitle`), sin cantidad de artículos, y el botón redondo de ícono Close (`common:close`, D-8ecb8c1d), que llama a `onClose`. El dibujo lleva la cantidad ("La venta · 10 artículos"); el dueño aceptó la desviación (desviación de dibujo #1) y la cantidad puede sumarse en la parte que monta el register. La pregunta antes de tirar las líneas es del anfitrión, nunca del register.
2. **Área con scroll** (`div.nv-register__scroll`), lo único que scrollea. Lleva, en este orden:
   - el CustomerTypeahead, con `onChosen`, `onCreate` y `recentCustomerIds`, tal como está construido (sus salidas "Create «query»" y "No customer" incluidas);
   - `<p className="nv-cliente__aviso" role="status">` con "Prices for {type} applied" o "List prices applied", según `repricingNote`. Si se muestra lo decide el anfitrión (re-pricing-note.md); sin nota no se dibuja nada ni se reserva lugar;
   - una SaleLineRow por línea, con el precio de `saleLineStateOf(...).price`, `stock={null}` y `nameRange={null}`. Un clic llama a `onOpenLine` con el id de su Product. No hay −/+, Quantity field ni oración de rechazo: la línea se corrige en el detalle de línea (desviación escrita del dibujo, GH-868);
   - "Products you add show up here." (`linesEmpty`) mientras no hay líneas;
   - la fila Date, shipping and note, con el título "Date, shipping and note" (`moreDetails`) y sin repriceNote. Reemplaza al link "Más datos" del dibujo.
     - Su `noteLoading` sale de `collectStateOf(pricing, nameOf).kind === 'loading'`.
     - Su `shippingRefusal` sale de `shippingRefusalOf(draft.state.shipping, money.format)`.
     - Arranca cerrada y, cerrada, muestra "Shipping {amount}" cuando hay envío.
3. **Barra** (`div.nv-register__bar`), fuera del área con scroll, así que Collect siempre está a la vista. Lleva SaleBar con el estado de `saleBarState`.
   - Collect se dibuja solo en el estado total y llama a `onCollect(sale)`. Cómo se paga se elige en el paso de cobro existente, no en el panel (desviación escrita del dibujo).
   - En cualquier otro estado no hay ningún botón Collect, de ningún tipo. Se oculta, nunca se desactiva:
     - vacío: "Add a product to collect";
     - una línea sin precio;
     - un Shipping charged rechazado (p. ej. "1,x");
     - mientras cargan los precios de una fecha nueva.
   - Mientras cargan esos precios no se muestra ningún total viejo. Cuando terminan de cargar, se muestra el total nuevo sin ninguna oración de "prices changed".

### Copy

- `NEW_SALE_REGISTER_TEXT` en `web/src/copy/sales.ts`:

  | Clave | Texto |
  |---|---|
  | `panelTitle` | 'Sale' |
  | `panelName` | 'Sale in progress' |
  | `tableName` | 'Products' |
  | `linesEmpty` | 'Products you add show up here.' |
  | `moreDetails` | 'Date, shipping and note' |

- `linesEmpty` vive en `sales.ts` y no en `emptyStates.ts`, porque describe un borrador en memoria y nunca una lista leída.
- El baseline de i18n se regenera con `npm --prefix web run i18n:baseline -- --update` y nunca se edita a mano.
- El import de `sales.ts` figura en `web/src/architecture/i18nOffenders/copyImports.json` (issue 351).

## Pendiente para la parte que lo monta

- **Estilo del panel.** El panel construido es una caja de 24rem con borde completo y radio `--radio-campo`. El dibujo lo muestra como una columna de alto completo, de 420 px, separada de la tabla por una sola línea a la izquierda. Al montarlo hay que alinearlo con el dibujo o llevarlo al dueño como desviación.
- **Estados sin dibujo aprobado.** Van al dueño antes de montar, por la regla del 2026-12-03: el panel vacío, la barra cargando, la línea sin precio, la fila de detalles abierta en la computadora y el detalle de línea en la computadora.
- **Desviaciones del dibujo para registrar al montar.** El pago se elige en el paso de cobro, no en el panel. La cabecera puede sumar la cantidad de artículos.

## Métricas

- **Registro en una sola pantalla y sin cotizar de memoria (criterio 1).**
  - En esta parte se cumple por estructura: el register no calcula ninguna cifra y la venta se arma y se cobra sin salir de la pantalla.
  - El minuto cronometrado en la computadora se mide en la parte que lo monta, con la misma vara de BRIEF: menos de un minuto.
- **Agregar sin duplicar (criterio 2).** Lo verifican los tests de NewSaleRegister.test.tsx:
  - un Product repetido en gram y en una Unit de 2 decimales (texto de `raisedQuantityText`);
  - dos Add seguidos;
  - "abc" rechazado;
  - un Product ausente de las lecturas.
- **Collect solo cuando se puede guardar (criterio 3).** Lo verifican los tests de:
  - la línea sin precio;
  - el envío "1,x";
  - el cambio de fecha con la lectura retenida (ningún total viejo y 0 botones Collect).

## Fuera de esta capacidad

- Montar el register o darle ruta, y sacar sus entradas de front-exclude y la guarda.
- Cualquier cambio en precios, totales, avisos o rechazos.
- El flujo del teléfono, que no cambia.
- Pulido de la computadora más allá de dos columnas simples.
