---
status: draft
---
## Goal
En el detalle de una Sale (`/sales/:id`), `SaleCustomerCard` deja de mostrar el chip de pago y muestra un bloque de pago en texto. Así la vendedora, muchas veces con el Customer esperando, ve de un vistazo:
- si la Sale está saldada;
- si no lo está, cuánto falta de ella (la cifra grande, primero);
- si está pagada en parte, cuánto ya está cubierto según el Settlement.

Puede dar la cifra exacta o cobrar sin abrir la cuenta del Customer ni hacer cuentas. El chip sigue solo en la tarjeta de la lista de Sales.

## Acceptance criteria
- `SaleCustomerCard` recibe una sola prop `payment` (`Pick<Sale,'payment_state'|'still_owed'|'paid'|'total'|'payment_method'>`), que pasa `VentaDetalle.tsx`. Ya no muestra `SalePaymentChip`.
- El bloque sale de `paymentBlockView`, `paymentBlockText` y `paymentBarStyle` de `salePayment.ts`. Ninguna función nueva llama a `paymentView` ni a `paymentText`, ni usa las claves `sales:card.payment.*`.
- Sin pagar: en el orden del DOM, primero va `.sale-payment-block`, con la cifra de lo que falta (elemento propio, sin cortes de línea, `--deuda`) y después la oración (`--tinta2`). Después va la fila del avatar con nombre y fecha.
- Pagada en parte:
  - el mismo bloque, con la cifra cubierta en su propio elemento sin cortes de línea y el medio con `overflow-wrap: anywhere`;
  - después, una barra `aria-hidden` y sin texto, estilada por `paymentBarStyle`;
  - después, la fila del avatar.
- Pagada: primero la fila del avatar; después, un check `aria-hidden` y la oración de pagada en `--tinta2`, con el Payment method cuando lo hay.
- Desconocido (`payment_state: null`): primero la fila del avatar; después, el Attention icon y la oración de que no se puede mostrar. No hay cifra ni barra.
- Sin Customer:
  - el nombre se lee `sales:detail.customer.none`;
  - Assign customer queda debajo del texto de pago y se deshabilita mientras se vuelve a leer el Sale bill;
  - no hay Collect.
- El orden de lectura sale del orden del DOM. Ninguna regla nueva usa `order` de CSS.
- La cifra mostrada como cubierta es el `paid` de la API. Ningún código del front, helper de test ni builder de stubs resta `still_owed` de `total`.
- `--paid` y `--total` se declaran y se fijan solo en `paymentBarStyle`. El relleno de la barra es `min(100%, calc(var(--paid) / var(--total) * 100%))` en `--acento`, sobre una pista fina.
- `.sale-payment-block` tiene `container-type: inline-size` y `--figure-ch` de `figureChOf(format)`, importado tal cual.
- La cifra usa `font-size: clamp(12px, calc(100cqi / (var(--figure-ch) * 0.6)), 38px)`, `white-space: nowrap`, Tabular figures y peso 600. Arriba de la regla, un comentario deriva el tamaño desde `ABCD 999.999.999,99`.
- La cifra del peor caso entra en una línea, a 12 px o más, a 320 px con el texto al 130 %. Nunca se parte ni lleva puntos suspensivos.
- Ningún selector nuevo le da fondo ni forma de pastilla a un texto.
- Cada regla nueva tiene una entrada en `colorCensus.ts`. Las entradas del chip siguen igual.
- Las funciones, los textos, el CSS, las entradas de `colorCensus`, los tests y los locators e2e del chip no cambian.
- Se saca de `web/scripts/docs/front-exclude.json` la entrada de la parte anterior.
- `statesSales.ts` agrega los WalkStates con `offendersAs: 'VentaDetalle'` y sin nuevas entradas de infractores:
  - desde el seed: la Sale pagada en parte y la Sale without a customer;
  - desde un builder local, cuerpos de `ReadStub` para: sin pagar, pagada con medio, pagada en parte con cifras de nueve dígitos y medio de 60 caracteres, pagada sin medio, desconocida, y pagada en parte con el Money format `{symbol:'ABCD', decimals:2}`.
- `states.test.ts` comprueba que:
  - los stubs `satisfies readonly SaleDetail[]`;
  - cada stub cae en su variante según `paymentBlockView`;
  - cada stub pagado en parte cumple `paid + still_owed === total`, `0 < still_owed < total` y `0 < paid`.
- Los valores de los stubs son literales, sin cambios en el seed ni en `stretch()`.
- `SaleCustomerCard.test.tsx`, `VentaDetalle.test.tsx` y `VentaDetalle.bill.test.tsx` se reescriben. Para cada variante, y para la Sale sin Customer, comprueban lo que se lee y el orden entre la cifra, la oración y el nombre (`compareDocumentPosition`). Para la barra, comprueban `--paid` y `--total`.
- `SalePaymentChip.test.tsx`, `SaleCard.test.tsx`, `Ventas.test.tsx`, `Inicio.test.tsx` y `e2e/payments.spec.ts` no cambian. Toda spec e2e que lea las palabras del chip en `/sales/:id` se migra en el mismo diff.
- El proyecto `mobile` pasa a 320, 375 y 430 px, con el texto al 130 %, en claro y en oscuro, con un nombre de 60 caracteres.
- El mensaje del último commit lleva el resumen de mobile y los conteos de `scripts/design/compare.sh` con `COMPARE_MOBILE=1`.
- `docs/product/sale-detail.md` describe el bloque de pago y su orden por variante, en español. Dice que muestra el mismo Payment state y las mismas cifras que la tarjeta de la lista, de otra forma y nunca recalculados, y que lo cubierto es lo que cubrió el Settlement.
- La entrada Payment state de `CONTEXT.md` dice que el detalle muestra `paid`.

## Out of scope
- Cambiar el chip de la tarjeta de la lista de Sales o sus tests.
- Cambiar las oraciones o la regla de variantes de `salePayment.ts`, hechas en la parte 1.
- Ofrecer Collect o Record payment desde el detalle.
- Un plan alternativo si la cifra del peor caso no entra: un mínimo menor o una segunda línea.
- Pulido dedicado para la computadora.
- Cambios en el seed, en `stretch()` o en las listas de infractores.
- GH-1279 parte 3.

## Decisions
- `paid` se muestra como lo que el Settlement cubrió de esta Sale, nunca como lo que el Customer entregó.
  - Reason: el glosario define así Payment state, y la cuenta del Customer no muestra el Settlement.
- El texto del pedido es el diseño de esta parte. Una diferencia con un dibujo aprobado que aparezca en la Design capture se registra como diferencia y la decide el dueño.
  - Reason: Drawing as guide da prioridad a la definición escrita, y no se confirmó si existe un dibujo aprobado.
- La línea de pagada lleva un check decorativo `aria-hidden`, que no es el Attention icon.
  - Reason: lo pide el pedido, la oración lleva el significado y una Sale pagada no pide ninguna acción.
- La computadora muestra el mismo bloque en el mismo orden, sin pulido.
  - Reason: Phone first; la computadora conserva la capacidad sin diseño propio.
- Que la cifra del peor caso entre a 12 px es una regla dura: si no entra, el trabajo se detiene y se informa.
  - Reason: un plan alternativo que nadie pidió es alcance sin valor, y el dueño decide con la medición en la mano.
- `sale-detail.md` y el glosario se actualizan en este diff.
  - Reason: si no, la página contradiría la pantalla desde el merge.

## Risks
- El ancho interno real de la tarjeta o el coeficiente 0,6 pueden no alcanzar para el peor caso a 12 px. Eso detiene el trabajo hasta que decida el dueño.
- Alguna spec e2e puede leer las palabras del chip en `/sales/:id` y obliga a migrarla en este diff.
- Puede haber un dibujo aprobado que difiera del bloque construido, lo que abriría una diferencia para el dueño.

## Screens
Las pantallas salen de la etapa de diseño.

## Slices
### sale-detail-payment-block
#### Acceptance criteria
- `SaleCustomerCard` muestra el bloque de pago con el orden del DOM de cada variante (sin pagar, pagada en parte, pagada, desconocida, sin Customer) y ya no muestra el chip.
- La cifra cubierta es el `paid` de la API, y la barra toma `--paid` y `--total` solo de `paymentBarStyle`.
- La cifra del peor caso (`ABCD 999.999.999,99`) entra en una línea, a 12 px o más, a 320 px con el texto al 130 %, sin partirse ni llevar puntos suspensivos.
- Los WalkStates, `states.test.ts` y los tests de Testing Library reescritos cubren cada variante, el orden de lectura y los valores de la barra.
- Los tests y los locators e2e del chip no cambian, y toda spec e2e que lea el chip en el detalle se migra.
- El proyecto `mobile` pasa a 320, 375 y 430 px, con el texto al 130 %, en claro y en oscuro. El último commit lleva los conteos de compare.
- `sale-detail.md` y la entrada Payment state del glosario quedan al día, y se saca la entrada de `front-exclude.json`.
#### Risks
- figure-fit-at-12px
- e2e-chip-locator-migration
- undeclared-drawing-difference
