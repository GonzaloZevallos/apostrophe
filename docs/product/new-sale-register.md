## Jobs

**Cuando** estoy en la computadora y me llega por chat el pedido de un cliente, **quiero** agregar los Products, elegir el Customer (o ninguno) y cobrar la Sale desde una sola pantalla, con cada precio sacado de los precios vigentes en la fecha de la venta, **para** registrarla en menos de un minuto y nunca cotizar de memoria. (Parte 2 de GH-1630: la sirve el **New sale register**, la disposición de New sale para la computadora. Es el primer trabajo de BRIEF, "registrar un pedido en pocos toques con el total calculado", llevado a la computadora, que es secundaria (Phone first): no agrega ninguna capacidad que el teléfono no tenga. Ninguna vendedora lo ve hasta la parte que lo monta).

## Qué es

El **New sale register** es la disposición de New sale para la computadora. A la izquierda va la Tabla de resultados de Products de la computadora y a la derecha el panel de la **Sale in progress**: Customer, líneas, fecha, Shipping charged, Note y la barra con Collect. Es el componente `web/src/screens/ventas/NewSaleRegister.tsx`, con un `NewSaleRegister.css` mínimo de dos columnas simples, que usa solo tokens de diseño. No tiene pulido dedicado y nunca gana una decisión contra el teléfono (Phone first).

Las reglas de la Sale in progress (líneas, sin guardar, cómo se paga, fecha, dinero), de la Tabla de resultados de Products de la computadora, de la fila Date, shipping and note y de la barra de la venta están en sale-in-progress.md. El Re-pricing note está en re-pricing-note.md y la búsqueda de Customer en customer-search.md. Esta capacidad no las repite: dice solo cómo el register las arma en una pantalla.

Antes de esta parte, en la computadora New sale se abre desde el "+ New sale" de la barra lateral y usa el mismo formulario en su propio marco (Sheet). Si no, la vendedora usa el teléfono. Que no haya otro arreglo que valga la pena diseñar (como anotar el pedido y cargarlo después) es un supuesto de la entrevista. Si fuera distinto, esta parte no cambiaría.

## Sin ruta

- Hasta la parte que lo monta, ninguna ruta, entrada de navegación, bandera ni hook `data-*` llega al register. Se prueba solo con tests de componente, con la API falseada a nivel de fetch.
- Figura en `web/scripts/docs/front-exclude.json` como `^src/screens/ventas/NewSaleRegister\.tsx$` (D-62e6dc23), junto a la entrada de CustomerTypeahead.
- La guarda `web/src/architecture/newSaleRegisterUnrouted.test.ts` tiene un solo checker, `importersOf(moduleName, files)`. Sus reglas, y cada una afirma primero que el archivo del módulo existe:
  1. El único importador que no es de test de ProductResultsTable es NewSaleRegister.
  2. El único importador que no es de test de CustomerTypeahead es NewSaleRegister.
  3. Ningún módulo que no es de test, salvo NewSaleSheetHost, importa NewSaleRegister.
  4. NewSaleSheetHost no tiene ningún importador que no sea de test.
- El checker cuenta un import estático (con o sin .tsx), `export * [as x] from`, un `import()` dinámico y un `import.meta.glob` que nombra el módulo, siempre con un separador de path antes del nombre. No cuentan un import de CSS, los módulos de test (`\.test\.tsx?$` o que empiezan con `src/test/`) ni el módulo puro `sales/customerTypeahead`. Su autotest tiene un caso por cada forma.
- Esta guarda reemplaza a `productResultsUnrouted.test.ts` y a `customerTypeaheadUnrouted.test.ts`, que se eliminan en el mismo cambio. La parte que monta el register saca las dos entradas de front-exclude y la guarda.
- No tiene entrada en WalkState ni en `scripts/design/screens.json`, así que todavía no tiene Design capture ni Screen image. Para la vendedora no cambia nada en pantalla.

## Reglas

### Props

- `draft`, `customer`, `reads`, `pricing`, `repricingNote`, `lineRead`, `nameOf`, `recentCustomerIds`, `onChosen(customer|null)`, `onCreate(prefill: CustomerPrefill)`, `onOpenLine(productId)`, `onCollect(sale)`, `onClose` e `inert`. Usan los mismos tipos que NewSaleSheetHost y NuevaVentaSheet.
- El componente no tiene `useState`, `useReducer` ni `useEffect`, y no calcula ningún precio, total, aviso ni rechazo. Toda cifra sale de `pricing` y de las funciones puras existentes (`saleBarState`, `saleLineStateOf`, `collectStateOf`, `shippingRefusalOf`).

### Marco

- La Sheet compartida con `computer`, `computerDialog={false}`, frame main, `computerClass="pantalla nv-register"`, `touched={isDirty(draft.state)}` (la única regla de "sin guardar"), `onClose` e `inert`. `inert` llega al frame main.
- No tiene `role=dialog`.

### Izquierda: Products

- `div.nv-register__products` con la Tabla de resultados de Products de la computadora (`ProductResultsTable`) sin cambios. Va rotulada "Products" (`tableName`) y recibe `customerTypeId={customerTypeIdOf(customer)}`, `lineRead` y `nameOf`.
- La tabla recibe el borrador con su `addProduct` reemplazado por `addOrRaise(draft, id, productUnitOf(<el Product de reads>))`:
  - Agregar un Product que ya está en la venta sube su cantidad un paso en la Unit de ese Product y nunca crea una segunda línea.
  - Dos Add seguidos suben dos pasos.
  - Una cantidad rechazada ("abc") deja la venta igual.
  - Un Product que falta en las lecturas no cambia nada y no lanza ningún error.
- El register nunca lee `.unit` ni usa `stepQuantity` o `parseQuantityInput`.
- El foco queda en el campo de búsqueda después de Enter.

### Derecha: panel de la Sale in progress

`<section aria-label="Sale in progress" className="nv-register__panel">` tiene exactamente tres hijos:

1. **Cabecera** (`div.nv-register__head`): el título "Sale" (`panelTitle`) y el botón redondo de ícono Close (`common:close`), que llama a `onClose`. La pregunta antes de tirar las líneas es del anfitrión, nunca del register.
2. **Área con scroll** (`div.nv-register__scroll`), en este orden:
   - el CustomerTypeahead, con `onChosen`, `onCreate` y `recentCustomerIds`;
   - `<p className="nv-cliente__aviso" role="status">` con "Prices for {type} applied" o "List prices applied", según `repricingNote`. Si se muestra lo decide el anfitrión (re-pricing-note.md);
   - una SaleLineRow por línea, con el precio de `saleLineStateOf(...).price`, `stock={null}` y `nameRange={null}`. Un clic llama a `onOpenLine` con el id de su Product. No hay Quantity field ni oración de rechazo: la línea se corrige en el detalle de línea;
   - "Products you add show up here." (`linesEmpty`) mientras no hay líneas;
   - la fila Date, shipping and note, con el título "Date, shipping and note" (`moreDetails`) y sin repriceNote. Su `noteLoading` sale de `collectStateOf(pricing, nameOf).kind === 'loading'` y su `shippingRefusal` de `shippingRefusalOf(draft.state.shipping, money.format)`. El resto de las props se le pasan igual que en CollectSheet.tsx. Arranca cerrada y, cerrada, muestra "Shipping {amount}" cuando hay envío.
3. **Barra** (`div.nv-register__bar`), fuera del área con scroll: SaleBar con el estado de `saleBarState`. Collect se dibuja solo en el estado total y llama a `onCollect(sale)`. En cualquier otro estado no hay ningún botón Collect, de ningún tipo:
   - vacío: "Add a product to collect";
   - una línea sin precio;
   - un Shipping charged rechazado (p. ej. "1,x");
   - mientras cargan los precios de una fecha nueva.

   Mientras cargan esos precios no se muestra ningún total viejo. Cuando cargan, se muestra el total nuevo sin ninguna oración de "prices changed".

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
