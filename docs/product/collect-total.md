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
- Mientras se guarda, el botón dice "Saving…" y nunca lleva `aria-disabled`.

### Cómo se ve

- El aspecto de no disponible sale solo del estilo compartido del botón; Collect no tiene ninguno propio.
- El botón conserva su ancho, su alto y su lugar dentro de las acciones de la Sheet en los tres estados. En el teléfono conserva además su posición en la pantalla.

## Pendiente

Decidido, todavía no construido:

- **Pendiente:** una cantidad rechazada muestra su propia oración.
- **Pendiente:** fix se muestra antes de que lleguen todas las lecturas. Hoy solo lo hace un Shipping charged inválido.

## Límites conocidos

- Una lectura fallida sin nada para corregir sigue mostrando "Getting total…"; nada dice que falló.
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
