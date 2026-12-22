---
status: draft
---
## Goal

Hacer que `sale-new` abra la New sale nueva para quien vende: la Sheet de New sale en el teléfono y el New sale register en la computadora, montados por NewSaleSheetHost. Un guardado lleva al Starting place (Sales cuando no hay ninguno) con el aviso "Sale to {name} saved" y su Undo, y las cifras de esa pantalla ya incluyen la Sale. NuevaVenta queda en el repo, sin forma de llegar a ella. La tarea también migra los tests ruteados, los helpers y specs e2e, los walk states y `front-exclude.json` a la pantalla nueva.

## Acceptance criteria

- En `web/src/router.tsx`, `sale-new` apunta a NewSaleSheetHost y ya no importa NuevaVenta. `web/src/architecture/newSaleRegisterUnrouted.test.ts` está borrado.
- Los casos ruteados pasan por el router real (`router.navigate`, después `<App />`) solo a través de `web/src/test/routedNewSale.tsx`, y `web/src/test/newSaleHost.tsx` no cambia. Cubren el montaje del host, (a) teléfono desde el + de la barra en Home y (b) computadora desde "+ New sale" con Add, cada uno en una variante settled y otra held. En cada variante:
  - el marco de Home no está mientras la venta está abierta;
  - `calls('GET /panel')` es 2 al llegar;
  - lo vendido hoy incluye la Sale;
  - se ve el aviso "Sale to {name} saved".
- El caso (c), guardar desde la ficha de un Customer, llega a esa ficha con el Balance nuevo.
- El caso (d), guardar desde Products con el + de la barra, muestra el Stock nuevo.
- El caso (e), guardar desde Home y después tocar Customers, conserva el aviso y Undo. Undo manda DELETE y muestra el resultado de eliminada.
- La dirección directa `/sales/new` y un guardado llegan a Sales con el aviso.
- Con POST /sales retenido y dos toques en confirm, se manda exactamente 1 POST y se llega una sola vez al liberarlo.
- Con la primera POST fallida por la red:
  - se ve el Offline notice;
  - Collect queda abierto con todas sus líneas;
  - no hay aviso;
  - no se llega a Home.
  Un segundo confirm llega con el aviso y 2 POST contados.
- Ningún test ruteado ni e2e afirma el detalle de la Sale como llegada después de guardar en `sale-new`, ni importa NuevaVenta o su código.
- Los helpers de venta de `web/e2e/helpers` usan `isComputerLayout(page)` con `matchMedia(COMPUTER_QUERY)` solo para elegir cómo se agrega un Product. Además:
  - la cantidad va en 'Quantity of {product} in {unit plural}';
  - Gift y Special price pasan por el detalle de línea;
  - la guarda n de `fillSaleLine` cuenta los campos /^Quantity of / dentro de la Sale in progress;
  - `choosePaymentMethod` usa el Selector 'How they pay' de Collect.
- Los specs sales, onboarding, tapBudget (7 toques como máximo) y leaveWithBack están migrados, igual que todo spec que afirmaba el detalle después de guardar. En onboarding, Volver no regresa a Done. `web/e2e/expenseLeaveOverSale.spec.ts` está borrado. No se saltea ningún spec ni se vuelve a poner ningún elemento viejo (D-69509906).
- Los estados SALE_NEW de `statesSales.ts` y `pending.ts` están reescritos contra la pantalla nueva y conservan cada id viejo. La entrada SALE_NEW de `pending.ts` es el confirm de Collect.
- El diff de los archivos de infractores contiene solo borrados de entradas que la corrida mobile informa como pasadas o vencidas.
- En `front-exclude.json` se sacan las entradas de un solo archivo cuyo módulo ahora se alcanza desde `router.tsx` por imports de producción, y se agregan exactamente los huérfanos que nombra `tests/docs/test_front.py`. `uv run pytest tests/docs/test_front.py` pasa de forma estable.
- No se agrega ninguna clave al Copy module. `useUndoSale`, `web/src/api/keys.ts`, `scripts/design/screens.json` y la línea de removeQueries de CollectSheet no cambian.
- El código de producción cambia solo en `router.tsx`, en comentarios que el flip vuelve falsos y en arreglos mobile de disposición o atributos dentro de NuevaVentaSheet, NewSaleRegister, CollectSheet, LineDetailSheet, CustomerSearchSheet o NewSaleSheetHost, cada uno nombrado en el PR.
- El cuerpo del PR informa:
  - los resultados de las variantes, del doble confirm y del guardado fallido;
  - la salida final de `test_front.py`;
  - cada entrada sacada con su importador del lado del router;
  - los conteos de infractores antes y después (corrida mobile y `COMPARE_MOBILE=1 compare.sh`);
  - cada arreglo mobile;
  - que VentaGuardada y VentaGuardadaOscuro son filas históricas;
  - las diferencias con el dibujo bajo Drawing as guide, con "not compared" donde corresponda;
  - que corrieron pytest, vitest y e2e.

## Out of scope

- Borrar NuevaVenta del repo.
- Editar `scripts/design/screens.json` o reescribir las filas VentaGuardada y VentaGuardadaOscuro.
- El comportamiento de `save_key` (GH-1688).
- Claves nuevas en el Copy module o cambios de texto.
- Pulido dedicado de la computadora.
- Cambios en `useUndoSale`, `web/src/api/keys.ts` o la línea de removeQueries de CollectSheet.
- Construir un estado ocupado o un aviso de rechazo nuevos en Collect.

## Decisions

- Guardar lleva al Starting place con el aviso y su Undo, nunca al detalle de la Sale; sin Starting place, a Sales.
  - Reason: ver la Sale contada donde se empezó sirve mejor al trabajo de registrar un pedido. El detalle sigue a un toque desde la lista de Sales.
- Después de guardar, volver nunca reabre la Sale in progress terminada: el Starting place toma su lugar en el historial.
  - Reason: aplica la regla de una sola acción del Starting place y la del Onboarding (Volver no regresa a Done), y cierra un camino a un segundo guardado.
- Con un guardado en curso, confirm usa el estado ocupado que Collect ya tiene e ignora los toques que siguen.
  - Reason: quien vende con una conexión lenta sabe que el toque contó, sin ningún elemento nuevo. Si el estado no existe, se avisa al Tech Lead.
- Un rechazo del servidor tiene la misma forma que la falla de red: Collect abierto con todas sus líneas, sin aviso, y el rechazo con las palabras que ya existen.
  - Reason: un guardado fallido nunca registra nada ni pierde lo cargado, y la invariante 6 no deja agregar texto.
- VentaGuardada y VentaGuardadaOscuro se tratan como filas históricas del formulario retirado, no como dibujos aprobados.
  - Reason: el diseño no tiene un dibujo de venta guardada, así que la llegada con el aviso sigue las definiciones escritas de Starting place y Undo.
- En la computadora, solo bloquea el flip una capacidad que deja de andar. Las diferencias de disposición se informan y no se arreglan.
  - Reason: Phone first: la computadora conserva cada capacidad, sin pulido dedicado.

## Risks

- Un hallazgo mobile que necesite un componente compartido, una clave del Copy module o un hook de test frena la tarea según las reglas de corte del pedido.
- Puede que Collect no tenga un estado ocupado visible, o palabras para algún rechazo del servidor. Eso es un hallazgo para el Tech Lead que podría dejar parte del comportamiento sin cumplir en esta parte.
- Specs e2e que dependen de localizadores del formulario viejo pueden romperse fuera de los nombrados. Hay que migrarlos todos, sin volver a poner elementos (D-69509906).
- `test_front.py` puede tardar en estabilizarse mientras cambian los huérfanos de NuevaVenta.
- `sale-in-progress.md`, `sales.md` y `navigation.md` conservan pasajes de "sin ruta / hasta el flip" que quedan vencidos y necesitan un barrido aparte.

## Screens

Las pantallas vienen de la etapa de diseño.

## Slices

### flip-sale-new-to-host

#### Acceptance criteria

- `sale-new` monta NewSaleSheetHost: la Sheet en el teléfono y el New sale register en la computadora. NuevaVenta queda sin forma de llegar a ella.
- Los casos ruteados cubren el montaje, (a) y (b) en las variantes settled y held, (c), (d), (e), la dirección directa, el doble confirm y el guardado fallido, todo a través de `routedNewSale.tsx`, y pasan.
- Un guardado lleva al Starting place (Sales sin él) con "Sale to {name} saved". Nunca lleva al detalle de la Sale.
- Los helpers y specs e2e están migrados, `expenseLeaveOverSale.spec.ts` está borrado y no se saltea ningún spec.
- Los walk states SALE_NEW conservan sus ids. Los archivos de infractores solo tienen borrados, y `front-exclude.json` refleja lo que alcanza el router más los huérfanos que nombra `test_front.py`.
- El Gate (pytest, vitest, e2e) está en verde y el PR informa lo que pide el pedido.

#### Risks

- mobile-finding-needs-shared-component
- collect-busy-or-refusal-wording-missing
- e2e-old-form-locators
- front-exclude-orphan-churn
