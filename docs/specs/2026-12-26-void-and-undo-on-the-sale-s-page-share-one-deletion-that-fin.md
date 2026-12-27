---
status: draft
---
## Goal
En la pantalla de una Sale, "Void" (después de "Yes, void") y "Undo" pasan a usar un solo borrado, que sigue hasta su respuesta aunque quien vende se vaya a otra cosa. La respuesta nunca se lleva a quien vende de donde está, una lista de Sales a la vista deja de mostrar la Sale borrada, y ninguna pantalla de esa Sale puede mandar un segundo borrado mientras corre uno. Es para quien vende desde el teléfono, con poco tiempo.

"Esa Sale" es siempre el mismo id con el mismo Sale number. "La pantalla que lo empezó" es esa misma apertura, todavía a la vista y en la misma entrada del historial; cualquier otra apertura es una pantalla reabierta.

## Acceptance criteria
- "Void" (después de "Yes, void") y "Undo" borran con una única mutación con la clave `keys.saleDeletion()`, sobre `DELETE /api/sales/{id}`. En `VentaDetalle.tsx` ya no existen `removeSale` ni su estado.
- "Yes, void" cierra la pregunta en el momento. "Undo" sigue siendo un toque sin pregunta y descarta una lectura pendiente o una pregunta abierta.
- Cada confirmación manda un solo `DELETE`, también con dos toques en el mismo instante, con la otra acción o desde una pantalla reabierta.
- Si sale bien, toda pantalla de esa Sale que lo vio correr va a Sales, en lugar de su entrada del historial, con un solo aviso: `common:saleDeleted` después de "Void" y `common:saleDeletedStockBack` después de "Undo". Tampoco se repite bajo `StrictMode`.
- Antes de irse, esa pantalla muestra el estado de carga y espera a que su propia lectura no esté en curso; una lectura en pausa no la retiene. Si esa lectura falló por otro motivo que no sea que la Sale ya no existe, no se va.
- Si la Sale ya no existía, la pantalla que lo empezó va a Sales con el aviso de siempre.
- Sin conexión o ante otra falla, la pantalla que lo empezó queda con los avisos de hoy, debajo del título y solo en su propia Sale. Sin conexión falla en el momento, y no se manda nada cuando la conexión vuelve.
- Si la Session terminó, la pantalla no muestra ni hace nada propio.
- Si quien vende se fue, no hay navegación ni aviso donde esté. Una falla tampoco muestra nada si después vuelve a esa entrada.
- Si sale bien, la lista de Sales a la vista se vuelve a pedir, `keys.sale(id)` no se vuelve a pedir, y `customers` y `stock` quedan invalidados.
- Una pantalla reabierta mientras corre el borrado muestra la Sale con "Void", "Undo" y "Assign customer" atenuados y sin responder; Share y Copy funcionan.
- Ante una falla, sin conexión o si la Sale ya no existía, una pantalla reabierta queda sin aviso y sus dos acciones vuelven a funcionar.
- Otra Sale con el mismo id y otro Sale number se abre normalmente. Pasar de la Sale 10 a la 11 y volver a la 10 no muestra un aviso tardío.
- El borrado de una Sale nunca cancela la lectura de Void de otra.
- El cambio no agrega rutas de escritura, textos en pantalla ni infractores del Mobile check; no edita ni commitea documentos generados, y no toca `useUndoSale`.
- Lo que manda una asignación de Customer y lo que hace su respuesta no cambian; "Assign customer" solo se deshabilita mientras corre un borrado. Las reglas de GH-2143 y lo que esperan sus tests quedan iguales.
- Los casos del pedido están cubiertos en un `describe` propio de `web/src/sales/useVoidSale.test.tsx` y en `web/src/screens/ventas/VentaDetalle.deletion.test.tsx`.
- `docs/product/sale-detail.md` tiene la sección "El borrado compartido" con sus límites, y ya no dice nada que este cambio vuelva falso.
- El check `ci-ok` está en verde.

## Out of scope
- Avisarle a quien se fue y no volvió cómo terminó el borrado, tampoco si falló: es un límite aceptado.
- Una pantalla abierta después de que el borrado salió bien: sigue mostrando la pantalla de siempre de una Sale que ya no existe.
- Una lista cuya primera carga empezó antes del borrado: puede seguir mostrando la Sale.
- Una pantalla reabierta cuya propia lectura descubre que la Sale ya no existe antes de que responda el borrado.
- Que una pantalla reabierta vuelva a leer por su cuenta cuando otra persona ya había borrado la Sale.
- Una asignación que responde que algo ya no existe mientras la pantalla espera su propia lectura: puede navegar con el aviso de siempre. No es un hallazgo y ningún test lo fija.
- Mostrar en la pregunta de Void el Balance resultante o el pago que se borra.
- Trabajo propio para la computadora: se comporta igual.

## Decisions
- Si falta alguno de los dos cambios de GH-2143 en `VentaDetalle.tsx`, la tarea vuelve bloqueada, sin construir nada y sin agregarlos ella misma.
  - Reason: el pedido lo exige, y esas reglas son de GH-2143.
- "Hasta el final" significa seguir hasta su respuesta el borrado enviado, sin prometer que salga bien.
  - Reason: sin conexión falla en el momento y nada se reintenta solo.
- La excepción de la lectura que falló vale para toda pantalla que vio correr el borrado, también la que lo empezó.
  - Reason: el pedido la define sin distinguir pantallas.
- No se agrega ningún aviso en otra pantalla para quien se fue.
  - Reason: el pedido lo deja afuera, y al reabrir la Sale después de una falla las dos acciones están disponibles.
- La tarea va en una sola parte.
  - Reason: el borrado compartido y la pantalla que lo usa solo sirven juntos.

## Risks
Los dos cambios de GH-2143 no están hoy en `VentaDetalle.tsx`: hasta que lleguen a esta rama, la tarea no se puede construir.
El tamaño está cerca del límite. Si el plan lo pasa, se propone dividir la tarea en lugar de recortar comportamiento o tests.
Las respuestas pueden llegar en distinto orden (la del borrado, la de la lectura de la pantalla y la salida de quien vende): un error ahí daría un aviso repetido, perdido o en el lugar equivocado.
Ningún dibujo aprobado muestra los controles atenuados mientras corre un borrado; que "Void" se atenúe es decisión del dueño en GH-2136.

## Screens
Las pantallas salen de la etapa de diseño.

## Slices
### shared-sale-deletion
#### Acceptance criteria
- `keys.saleDeletion()` existe fuera de los prefijos de `Resource`, e `invalidateResource` no cambia.
- `useVoidSale` maneja el borrado de "Yes, void" y el de "Undo" con una sola mutación, y si está corriendo o terminó se lee solo de la caché de mutaciones.
- `VentaDetalle.tsx` usa el hook para las dos acciones y para el estado de los tres controles, sin `removeSale`.
- Cada situación de la definición (salió bien, ya no existía, sin conexión, otra falla, Session terminada, quien vende se fue, pantalla reabierta, mismo id con otro Sale number) termina como está escrita, con su test.
- `docs/product/sale-detail.md` describe el borrado compartido y sus límites.
- `ci-ok` está en verde.
#### Risks
- missing-dependency-gh-2143
- answer-order-races
- size-near-limit
