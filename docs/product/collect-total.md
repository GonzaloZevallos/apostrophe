## Jobs

**Cuando** estoy por cerrar una venta en Collect y su total no está, **quiero** ver enseguida si solo tengo que esperar o si tengo que corregir algo, y qué, **para** terminar la venta sin ir a arreglar lo que no es ni tocar un botón que no hace nada. (Parte 2 de GH-2226; la parte 2 de GH-2179 completa el "enseguida" y el "qué". Es parte del trabajo que ya tiene la Collect Sheet en `sale-in-progress.md`, no un trabajo nuevo.)

## Qué es

Qué muestra y qué hace el botón Collect de la **Collect Sheet** de New sale según haya o no un total, y qué avisos explican lo que hay que corregir. Vale en el teléfono y en la computadora; si chocan, gana el teléfono (Phone first).

Este archivo gobierna la etiqueta de Collect sin total, cuándo está disponible, qué pasa al tocarlo y qué problemas de las líneas se avisan debajo de Total. El resto de la Collect Sheet sigue en [sale-in-progress.md](sale-in-progress.md), el lugar que ocupa el botón en [collect-button.md](collect-button.md) y su aspecto en [unavailable-button.md](unavailable-button.md).

Antes, Collect parecía disponible sin total y un toque no hacía nada ni explicaba nada. Que la vendedora volviera a tocar, o esperara y buscara el motivo por su cuenta, es un supuesto de la entrevista, no verificado; otro no cambiaría lo que se construye.

Antes de la parte 2 de GH-2179, una cantidad rechazada se avisaba como una línea sin precio en la fecha, y un problema ya conocido podía verse como waiting mientras se leían los Pricing settings, el Stock, las sugerencias o el Customer type. Que la vendedora perdiera tiempo mirando la fecha o el precio, o esperando un total que no iba a llegar, es también un supuesto que nadie observó.

## Los tres estados

| Estado | Cuándo | Botón | Explicación |
|---|---|---|---|
| waiting | no hay total y no hay nada que ya se sepa que hay que corregir | se ve no disponible (`aria-disabled`) y anuncia que está ocupado (`aria-busy`); dice "Getting total…" | la etiqueta y la marca de carga de la fila Total |
| fix | la vendedora tiene que corregir algo | se ve no disponible (`aria-disabled`), sin anunciarse ocupado; dice "Collect" | los avisos debajo de Total, o el rechazo del envío en su fila; sin marca de carga en la fila Total ni en el lugar del aviso de precios actualizados |
| ready | hay un total | como siempre | el total |

El estado lo decide un solo lugar, `collectStateOf` (`web/src/sales/newSalePricing.ts`): primero fix, después ready y, si no, waiting. De ese único resultado salen la etiqueta, la disponibilidad, los avisos, la marca de carga y si la venta se puede mandar, así que lo que se ve y lo que se manda no pueden discrepar. Los problemas de las líneas se los da `lineProblemsOf`, del mismo archivo.

## Reglas

### Qué estado corresponde

- Fix le gana a waiting y se muestra apenas el problema se puede juzgar, sin esperar a las lecturas que no hacen falta para juzgarlo.
- Un Shipping charged inválido es fix aunque una lectura esté pendiente o haya fallado.
- Una cantidad rechazada se juzga con los últimos Products conocidos: es fix aunque los Products de la fecha nueva estén pendientes o hayan fallado.
- Una línea sin precio en la fecha, o un Product que ya no está, se juzga solo con los Products de la fecha elegida, nunca con la lista de la fecha anterior. Una vez que llegaron, es fix hagan lo que hagan las lecturas de Pricing settings, Stock, sugerencias y Customer type.
- Si lo único que falta es el Customer type, es waiting.
- Una lectura fallida sin nada para corregir es waiting, y se vuelve a leer como siempre.
- Un total que ya no vale nunca se muestra como vigente.

Cada fila supone que no hay otro problema conocido; si lo hay, es fix. "Products" son los de la fecha elegida.

| Caso | Estado |
|---|---|
| Cantidad rechazada, con los Products de la fecha nueva pendientes o fallidos | fix |
| Cantidad rechazada, sin haber leído nunca los Products | waiting |
| Product que ya no está, con los Products pendientes o fallidos | waiting |
| Product que ya no está, con los Products leídos, con o sin Gift o Special price | fix |
| Línea sin precio, con los Products pendientes o fallidos | waiting |
| Línea sin precio, con los Products leídos | fix |

### Qué se explica

- Fix tiene siempre al menos una explicación a la vista, también con la fila Date, shipping and note cerrada.
- Se ven todos los problemas conocidos a la vez, un aviso por problema, en el orden de las líneas de la venta. Si un mismo Product tiene los dos, va primero el de la cantidad. Un envío rechazado se explica en su propia fila y se ve junto con ellos.
- **Cantidad rechazada:** "{Product}: {oración}", por ejemplo "Rosa: Enter a quantity above 0.". La oración es la misma que da la línea, sin cambios. Usa el mismo recuadro, el mismo Attention icon y el mismo anuncio que el aviso de una línea sin precio. Por sí sola nunca produce un aviso de falta de precio.
- **Línea sin precio en la fecha:** "{Product} has no price on {dd/mm}". Un Gift o un Special price sobre un Product disponible la saca del aviso.
- **Product que ya no está**, o cuya Unit es desconocida: usa la misma oración que una línea sin precio, también con un Gift o un Special price. La oración propia de la línea para ese caso no se muestra en esta Sheet.
- Los rechazos se distinguen por su causa, nunca comparando oraciones.
- En waiting, la etiqueta a la vista y el nombre accesible son los dos "Getting total…". La etiqueta corta de reserva es solo para una etiqueta con cifra.
- Una vez corregido todo, se ve el estado que corresponda y no se pierde nada de lo tipeado.

### Qué hace un toque

- Un toque o Enter sin total no manda nada, ni en ese momento ni cuando llega el total.
- Tampoco mueve el foco ni la pantalla, no agrega ningún mensaje y conserva todo lo tipeado. Si Collect tenía el foco, lo conserva, salvo el caso de los Payment methods que está en "Límites conocidos".
- El mensaje de que falta elegir cómo pagan aparece solo con un toque hecho con total. La línea de "Owes it" sin Customer sigue como la define [owes-it.md](owes-it.md).
- Mientras se guarda, el botón dice "Saving…", anuncia que está ocupado y nunca lleva `aria-disabled`, aunque en ese momento la venta deje de estar en ready.

### Cómo se ve

- El aspecto de no disponible sale solo del estilo compartido del botón; Collect no tiene ninguno propio. En waiting su contraste es de al menos 4,5 en claro y en oscuro.
- El botón conserva su ancho, su alto y su lugar dentro de las acciones de la Sheet en los tres estados. En el teléfono conserva además su posición en la pantalla.
- La fecha es el campo de fecha compartido ([shared-controls.md](shared-controls.md), "Fechas"): una fila con "Date" y el día elegido ("Today dd/mm", `dd/mm` o `dd/mm/aaaa`).
- El borde de foco de los campos y botones de Collect, y de la lista de How they pay, es la línea de acento de la app, nunca la del navegador. Esa línea y el papel de las filas fijas que la tapa al desplazar valen solo para Collect.

## Límites conocidos

- Una lectura fallida sin nada para corregir sigue mostrando "Getting total…", quizá sin fin; nada dice que falló. Dentro de Collect se sale eligiendo otra fecha, o volviendo a la que falló, que se lee de nuevo.
- En el teléfono, Close no destraba una lectura fallida: la fecha se cambia solo dentro de Collect, y la barra de New sale vuelve a ofrecer Collect solo si una nueva lectura sale bien. En la computadora, el New sale register tiene su propia fila Date, shipping and note, y la fecha se puede cambiar ahí.
- En el teléfono, cerrar Collect con un Shipping charged rechazado deja la venta sin campo de envío y sin Collect, y solo se puede descartar. Hay que corregir el envío antes de Close. En la computadora se corrige en el New sale register.
- Un Product que ya no está se explica con la misma oración que una línea sin precio en la fecha.
- Si el total llega antes que la lista de Payment methods, Collect queda deshabilitado (`disabled`) hasta que la lista llegue, y el navegador puede sacarle el foco. No se pierde nada de lo tipeado ni se manda nada.
- Al escribir la fecha con un teclado, la fila muestra el último día aceptado hasta que lo tipeado se acepta, y nada marca si se está editando el día, el mes o el año. Elegir en el calendario no tiene ese límite.
- La fecha se ve distinta en Collect y en el New sale register, que en la misma fila Date, shipping and note conserva el campo de fecha del navegador.
- Waiting y fix no tienen dibujo aprobado: quedan `unverified` hasta que el dueño los vea. Tampoco vio todavía la fila de fecha de Collect, que el dibujo no muestra. Las diferencias visibles con el dibujo `NuevaVentaCobrar` en el aviso de cantidad o en varios avisos a la vez las decide el dueño.

## Mirada en la app

**2026-12-28**, el agente Developer que integró GH-2214 (no el dueño) miró capturas de la Collect Sheet construida, en Chromium, en claro y en oscuro:

- A 320×568 con cuatro avisos (cantidad y sin precio) y un nombre de Product de 60 caracteres sin espacios: el nombre se parte en varias líneas sin cortarse, y la última fila se desplaza entera hasta quedar arriba de Collect.
- A 320×568 y a 1280×900, con dos avisos de falta de precio: la recuperación después de una lectura fallida de los Products (de "Getting total…" a los avisos al volver a elegir la fecha, y de ahí al total). En la computadora la Sheet es más alta que la pantalla y se desplaza.
- A 320×568, mirado otra vez el 2026-12-29: con el campo Date enfocado y desplazado por debajo de Collect o del título, no asoma nada a los costados, arriba ni abajo del pie o del título; fuera de ellos, su borde de foco se ve entero. El papel de las dos filas fijas de Collect en el teléfono ahora llega más allá de sus costados, sin mover ni agrandar nada.
- El 2026-12-29, además, a 320, 390, 1024, 1280 y 1440 de ancho, en claro y en oscuro (lista, cargando y con avisos), no se vio texto cortado; en la computadora, donde la Sheet es más alta que la pantalla, se desplaza.
- El 2026-12-29, a 320, 390, 1024, 1280 y 1440, en claro y en oscuro: el borde de foco de los campos, de How they pay y de los botones de la Sheet es la línea de acento de la app, no la del navegador. Se vio entera en Date, Shipping, How they pay, la fila plegable y Collect; en Close, Note y Received la comprueba la spec, no el ojo. La fecha de Collect es la fila de fecha de la app: su texto y su línea de foco los dibuja la app, y ninguna de sus partes (día, mes, año, botón del calendario) se pinta como el navegador. Mirada otra vez a 320, 390, 1024, 1280 y 1440, en claro y en oscuro, ya con los cambios de la rama principal: la fila de fecha enfocada, separada de la línea de la fila plegable, y la lista de How they pay abierta con el teclado, que lleva la misma línea en la fila enfocada en el teléfono y alrededor de la lista en la computadora. La línea de foco y el papel de las filas fijas llegan solo a Collect: las demás pantallas quedan como estaban.

`web/e2e/collectStates.spec.ts` comprueba en cada corrida el primer punto y que nada del campo enfocado asome alrededor de Collect ni del título.

## Fuera de esta capacidad

- Un mensaje para una lectura fallida y "Try again".
- Que la venta se mande sola cuando llega el total.
- El botón Collect de la barra de New sale y la marca de carga propia del New sale register.
- El texto del rechazo de Shipping charged.

## Métricas

Se comprueban con los tests del Gate; no hay medición de uso en la app. La vara de fondo sigue siendo la venta registrada desde el teléfono en menos de un minuto.

1. Veces que Collect parece disponible sin un total: 0.
2. Estados fix sin una explicación a la vista, también con la fila Date, shipping and note cerrada: 0.
3. `POST /sales` por un toque o Enter sin total, en ese momento o después: 0. Con un total y un pago válido: exactamente 1.
4. Avisos de falta de precio causados solo por una cantidad rechazada: 0.
5. Problemas conocidos de las líneas sin su aviso a la vista, o fuera del orden de las líneas: 0.
6. Problemas que ya se pueden juzgar y se ven como waiting porque los Pricing settings, el Stock, las sugerencias o el Customer type están pendientes o fallaron: 0.
7. Estados fix por una línea sin precio o un Product que ya no está, juzgados con la lista de la fecha anterior: 0.

Los tests de componente comprueban los estados, los toques, el foco y los pedidos. Los avisos y cada fila de la tabla de casos se comprueban en las funciones puras (`readLinesOf`, `lineProblemsOf`, `collectStateOf`), en `useNewSalePricing` y en la Sheet dibujada. `web/e2e/collectStates.spec.ts` mide en un navegador, a 390 y a 1280 px de ancho, el tamaño del botón y su lugar en las acciones en los tres estados y el contraste de waiting en los dos temas. La posición en la pantalla la compara solo en el teléfono, de ready a waiting y de vuelta a ready; en fix la mide el test de [collect-button.md](collect-button.md). A 320 px comprueba además que varios avisos, con un nombre largo sin espacios, no se corten y que la última fila quede arriba de Collect.

`web/e2e/collectGettingTotal.spec.ts` retiene la lectura de los Products de la fecha nueva y comprueba, en los dos temas y a 246, 320, 390 y 1280 px de ancho, que "Getting total…" entra en una sola línea sin cortarse, con `aria-disabled` y `aria-busy`, y que al llegar la lectura el botón dice el total. Sus capturas están en `docs/evidence/GH-2179/`; son del 2026-12-28, anteriores a la fila de fecha de Collect, así que no muestran cómo se ve hoy la fecha. El Mobile check recorre el estado `new-sale/collect-getting-total` y lo juzga con la lectura todavía retenida y otra vez al soltarla.
