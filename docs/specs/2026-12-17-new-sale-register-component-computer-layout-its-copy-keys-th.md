---
status: draft
---
## Goal

Construir la disposición de New sale para la computadora como un componente sin ruta, `NewSaleRegister`, para la vendedora que en la computadora recibe pedidos por chat. Tiene Products a la izquierda y el panel de la Sale in progress a la derecha, con la barra y Collect fijas abajo. La parte incluye cinco claves de copy, una guarda de arquitectura que mantiene el register sin ruta y su entrada en front-exclude. Ningún usuario ve un cambio hasta la parte que lo monta.

## Acceptance criteria

- `web/src/screens/ventas/NewSaleRegister.tsx` y un `NewSaleRegister.css` mínimo existen. El CSS usa solo tokens de diseño y dos columnas simples.
- El register no usa useState, useReducer ni useEffect, y no calcula ningún precio, total, aviso ni rechazo.
- El marco es la Sheet con computer, computerDialog={false}, frame main, computerClass="pantalla nv-register", touched={isDirty(draft.state)}, onClose e inert. No hay role=dialog e inert llega al frame main.
- La izquierda monta ProductResultsTable sin cambios, rotulada 'Products', con un addProduct que llama a addOrRaise con productUnitOf del Product de reads. Nunca lee .unit ni usa stepQuantity o parseQuantityInput.
- La región 'Sale in progress' tiene exactamente tres hijos: cabecera, .nv-register__scroll y la barra. La barra queda fuera del área con scroll.
- Agregar un Product que ya está deja una línea un paso más arriba, para gram y para una Unit de 2 decimales. Dos Add seguidos dejan dos pasos más arriba con una línea. 'abc' rechazado deja la venta igual. Un Product que falta en las lecturas no cambia nada y no lanza ningún error.
- El foco queda en el campo de búsqueda después de Enter.
- Un clic en una línea llama a onOpenLine con el id de su Product.
- El panel vacío muestra 'Products you add show up here.' y 'Add a product to collect', sin ningún botón Collect.
- En el estado total, Collect llama a onCollect. Con una línea sin precio o con el envío '1,x' no hay botón Collect ni llamada.
- La fila cerrada se titula 'Date, shipping and note' y muestra 'Shipping {amount}' cuando hay envío.
- Al cambiar la fecha, mientras la lectura de precios está retenida, no hay total viejo ni botón Collect. Después aparece el total nuevo sin ninguna oración de 'prices changed'.
- NEW_SALE_REGISTER_TEXT tiene panelTitle, panelName, tableName, linesEmpty y moreDetails con los textos del pedido. El baseline está regenerado con el script y copyImports.json tiene la entrada de NewSaleRegister.tsx.
- newSaleRegisterUnrouted.test.ts aplica las cuatro reglas, con su autotest completo. productResultsUnrouted.test.ts y customerTypeaheadUnrouted.test.ts están eliminados.
- front-exclude.json incluye ^src/screens/ventas/NewSaleRegister\.tsx$.
- La cabecera de DateShippingNoteRow.tsx dice que la montan CollectSheet en el teléfono y NewSaleRegister en la computadora, ninguna con ruta todavía.
- vitest, tsc y oxlint pasan sin silenciar nada y ci-ok está en verde. No se edita ningún test existente bajo web/src/screens/ventas/ ni ningún spec de web/e2e/, y no se toca ningún doc generado.

## Out of scope

- Montar o darle ruta al register.
- Sacar las entradas de front-exclude de CustomerTypeahead y de NewSaleRegister, y la guarda.
- Cualquier cambio en precios, totales, avisos o rechazos.
- El comportamiento en el teléfono.
- Pulido de la computadora más allá de dos columnas simples.

## Decisions

- El criterio de éxito de menos de un minuto se mide en la parte que monta el register. En esta parte se cumple por estructura: no se calcula ninguna cifra y se registra en una sola pantalla.
  - Reason: un componente sin ruta no se puede cronometrar en la app en marcha.
- El register se documenta en su propia capacidad, new-sale-register.md, que remite a sale-in-progress.md en lugar de repetir sus reglas.
  - Reason: sale-in-progress.md ya define la Sale in progress, la tabla de la computadora y la fila Date, shipping and note, y el register solo las combina.

## Risks

Que la guarda deje pasar una forma de importar no prevista y el register termine montado antes de tiempo. El autotest cubre cada forma enumerada.
Que la regeneración del baseline de i18n arrastre cambios ajenos si otra rama tocó el copy.

## Screens

Las pantallas salen de la etapa de diseño. Esta parte no está montada, así que todavía no tiene Design capture ni Screen image.

## Slices

### new-sale-register-unrouted

#### Acceptance criteria

- El componente NewSaleRegister, su CSS, sus cinco claves de copy, la guarda newSaleRegisterUnrouted.test.ts (que reemplaza las dos viejas), la entrada de front-exclude y el comentario de DateShippingNoteRow se entregan juntos, con NewSaleRegister.test.tsx cubriendo cada comportamiento listado.
- vitest, tsc y oxlint pasan sin silenciar nada, ci-ok está en verde y no se edita ningún test existente de ventas ni de e2e.

#### Risks

- guard-misses-import-form
- i18n-baseline-drift