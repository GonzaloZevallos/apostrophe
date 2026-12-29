## Jobs

**Cuando** estoy por cerrar una venta en Collect y su total no está, **quiero** ver enseguida si solo tengo que esperar o si tengo que corregir algo, y qué, **para** terminar la venta sin tocar un botón que no hace nada. (Parte 2 de GH-2226. Es parte del trabajo que ya tiene la Collect Sheet en `sale-in-progress.md`, no un trabajo nuevo.)

## Qué es

Qué muestra y qué hace el botón Collect de la **Collect Sheet** de New sale según haya o no un total. Vale en el teléfono y en la computadora; si chocan, gana el teléfono (Phone first).

Este archivo gobierna la etiqueta de Collect sin total, cuándo está disponible y qué pasa al tocarlo. El resto de la Collect Sheet sigue en [sale-in-progress.md](sale-in-progress.md), el lugar que ocupa el botón en [collect-button.md](collect-button.md) y su aspecto en [unavailable-button.md](unavailable-button.md).

Antes, Collect parecía disponible sin total y un toque no hacía nada ni explicaba nada. Que la vendedora volviera a tocar, o esperara y buscara el motivo por su cuenta, es un supuesto de la entrevista, no verificado; otro no cambiaría lo que se construye.

## Los tres estados

| Estado | Cuándo | Botón | Explicación |
|---|---|---|---|
| waiting | no hay total y no hay nada para corregir | se ve no disponible (`aria-disabled`) y anuncia que está ocupado (`aria-busy`); dice "Getting total…" | la etiqueta y la marca de carga de la fila Total |
| fix | la vendedora tiene que corregir algo | se ve no disponible (`aria-disabled`), sin anunciarse ocupado; dice "Collect" | los avisos debajo de Total, o el rechazo del envío en su fila; sin marca de carga en la fila Total ni en el lugar del aviso de precios actualizados |
| ready | hay un total | como siempre | el total |

El estado lo decide un solo lugar, `collectStateOf` (`web/src/sales/newSalePricing.ts`): primero fix, después ready y, si no, waiting. De ese único resultado salen la etiqueta, la disponibilidad, los avisos, la marca de carga y si la venta se puede mandar, así que lo que se ve y lo que se manda no pueden discrepar.

## Reglas

### Qué estado corresponde

- Fix le gana a waiting. Un Shipping charged inválido es fix aunque una lectura esté pendiente o haya fallado.
- Si lo único que falta es el Customer type, es waiting. Si además una línea no tiene precio en la fecha, es fix.
- Una lectura fallida sin nada para corregir es waiting, y se vuelve a leer como siempre.
- Una línea sin precio en la fecha, o un Product que ya no está, nunca se juzga con la lista de la fecha anterior.
- Un total que ya no vale nunca se muestra como vigente.

### Qué se explica

- Fix tiene siempre al menos una explicación a la vista, también con la fila Date, shipping and note cerrada.
- Con varias causas conocidas, se ven todas. Que una línea no tiene precio se sabe recién cuando llegaron las lecturas de la fecha: hasta entonces, un envío rechazado se explica solo.
- En waiting, la etiqueta a la vista y el nombre accesible son los dos "Getting total…". La etiqueta corta de reserva es solo para una etiqueta con cifra.

### Qué hace un toque

- Un toque o Enter sin total no manda nada, ni en ese momento ni cuando llega el total.
- Tampoco mueve el foco ni la pantalla, no agrega ningún mensaje y conserva todo lo tipeado. Si Collect tenía el foco, lo conserva, salvo el caso de los Payment methods que está en "Límites conocidos".
- El mensaje de que falta elegir cómo pagan aparece solo con un toque hecho con total. La línea de "Owes it" sin Customer sigue como la define [owes-it.md](owes-it.md).
- Mientras se guarda, el botón dice "Saving…", anuncia que está ocupado y nunca lleva `aria-disabled`, aunque en ese momento la venta deje de estar en ready.

### Cómo se ve

- El aspecto de no disponible sale solo del estilo compartido del botón; Collect no tiene ninguno propio. En waiting su contraste es de al menos 4,5 en claro y en oscuro.
- El botón conserva su ancho, su alto y su lugar dentro de las acciones de la Sheet en los tres estados. En el teléfono conserva además su posición en la pantalla.

## Pendiente

Decidido, todavía no construido:

- **Pendiente:** una cantidad rechazada muestra su propia oración.
- **Pendiente:** fix se muestra antes de que lleguen todas las lecturas. Hoy solo lo hace un Shipping charged inválido.

## Límites conocidos

- Una lectura fallida sin nada para corregir sigue mostrando "Getting total…", quizá sin fin; nada dice que falló. Dentro de Collect se sale eligiendo otra fecha, o volviendo a la que falló, que se lee de nuevo.
- En el teléfono, Close no destraba una lectura fallida: la fecha se cambia solo dentro de Collect, y la barra de New sale vuelve a ofrecer Collect solo si una nueva lectura sale bien. En la computadora, el New sale register tiene su propia fila Date, shipping and note, y la fecha se puede cambiar ahí.
- En el teléfono, cerrar Collect con un Shipping charged rechazado deja la venta sin campo de envío y sin Collect, y solo se puede descartar. Hay que corregir el envío antes de Close. En la computadora se corrige en el New sale register.
- Una línea rechazada, como la de un Product que ya no está, se explica con la misma oración que una línea sin precio en la fecha.
- Si el total llega antes que la lista de Payment methods, Collect queda deshabilitado (`disabled`) hasta que la lista llegue, y el navegador puede sacarle el foco. No se pierde nada de lo tipeado ni se manda nada.
- Waiting y fix no tienen dibujo aprobado: quedan `unverified` hasta que el dueño los vea.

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

Los tests de componente comprueban los estados, los toques, el foco y los pedidos. `web/e2e/collectStates.spec.ts` mide en un navegador, a 390 y a 1280 px de ancho, el tamaño del botón y su lugar en las acciones en los tres estados y el contraste de waiting en los dos temas. La posición en la pantalla la compara solo en el teléfono, de ready a waiting y de vuelta a ready; en fix la mide el test de [collect-button.md](collect-button.md).

`web/e2e/collectGettingTotal.spec.ts` retiene la lectura de los Products de la fecha nueva y comprueba, en los dos temas y a 246, 320, 390 y 1280 px de ancho, que "Getting total…" entra en una sola línea sin cortarse, con `aria-disabled` y `aria-busy`, y que al llegar la lectura el botón dice el total. Sus capturas están en `docs/evidence/GH-2179/`. El Mobile check recorre el estado `new-sale/collect-getting-total` y lo juzga con la lectura todavía retenida y otra vez al soltarla.
