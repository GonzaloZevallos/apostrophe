## Jobs

**Cuando** aparece una confirmación sobre algo que estoy haciendo (salir de una venta en curso, descartar un cambio), **quiero** que Escape y el foco del teclado den la respuesta segura, "No, stay", y no toquen nada detrás de la confirmación, **para** nunca perder por accidente lo que estaba haciendo y seguir donde estaba. (GH-1158, parte 2 de GH-1065: lo sirven el Escape y el foco de `ConfirmDialog`. "No" es la respuesta segura porque conserva el trabajo de quien vende. Escape ayuda sobre todo en la computadora, que es secundaria; el foco en "No" también sirve en el teléfono, porque ahí empieza a leer un lector de pantalla).

## Qué es

La confirmación es la pregunta de sí o no que la app hace antes de una acción que no se puede deshacer o que tira trabajo: "Discard the sale?", eliminar una Sale o una Price entry, descartar un Customer tipeado, y otras. Casi todas usan un solo componente compartido, `web/src/components/ConfirmDialog.tsx`. Hay dos excepciones conocidas, que se dibujan como paneles superpuestos a la lista y no como diálogos: la eliminación de una Expense en Expenses y la de una Expense category en el editor de Expense categories (ver Hueco conocido). No es un término del glosario: es un componente, no un concepto del negocio.

En el teléfono, toda confirmación de `ConfirmDialog` se dibuja en una sola capa, `ConfirmLayer`, por encima de la barra, el +, las Sheets y su aviso (ADR-20261126-on-the-phone-every-confirmation-is-drawn-in-one-layer-above-the-bar-and-sheets, parte 1 de GH-1065). `ConfirmLayer` es el único dueño de `inert` y `aria-hidden` sobre la app y de la clase `html--confirmando`. En la computadora, o sin proveedor, la confirmación se dibuja en su lugar.

Antes de GH-1158, una confirmación se contestaba solo tocando o haciendo clic, y el foco del teclado quedaba donde estaba. En la computadora, dentro de los modales de precio y de cobro (ADR-0044), Escape podía llegar al modal de atrás en vez de a la confirmación. Esto es un supuesto sobre el comportamiento anterior, no verificado; las reglas de abajo valen igual. La confirmación de salir de New sale en el teléfono tenía además su propio envoltorio, `.nueva-venta__aviso`, con otra posición y otro espaciado.

## Reglas

Estas reglas valen para toda confirmación de `ConfirmDialog`.

### Escape

- Escape sin ningún modificador llama a la cancelación propia de la confirmación, igual que tocar su respuesta segura. Vale para toda confirmación, las destructivas incluidas (eliminar una Sale o una Price entry) y las que dicen su respuesta segura con otras palabras. Escape nunca confirma, y con una confirmación abierta nunca se ignora. Escape con un modificador no es de la confirmación.
- Con dos confirmaciones apiladas, Escape contesta solo la de arriba, una sola vez. En el teléfono es la que `ConfirmLayer` marca como la de arriba (`isTop(id)`). Sin proveedor, contesta la confirmación montada.
- El Escape que contesta la confirmación no le llega a nadie más. No reaccionan el formulario, la Sheet, un modal de la computadora (el formulario de precio de ADR-0044 incluido) ni ningún otro listener de Escape de la pantalla, en `window` o en `document`. Mientras está montada, la confirmación escucha `keydown` en `window`, en la fase de captura, en los dos viewports. En orden: `preventDefault`, `stopPropagation` y después su cancelación.
- Contestar "No" con Escape es lo mismo que tocar "No". Al salir de una venta en curso, Escape restablece el bloqueador de salida una sola vez y deja la Sale in progress exactamente como estaba. El Escape propio del Anfitrión de New sale ya se ignora mientras su pregunta está en pantalla (sale-in-progress.md), y eso no cambia.

### Foco

- Al abrirse, "No" recibe el foco, siempre y en los dos viewports. Un lector de pantalla empieza por "No".
- El anillo de foco en "No" se ve solo cuando quien vende usa el teclado, según el comportamiento habitual de focus-visible del navegador. Después de un toque en el teléfono no aparece ningún anillo, así que nada parece una respuesta ya elegida.
- Al cerrarse, el foco vuelve al elemento que lo tenía, si sigue en pantalla (conectado al documento), y solo después de que el `release` de `ConfirmLayer` sacó `inert` y `aria-hidden`. El foco nunca cae en algo que sigue bloqueado.
- Si ese elemento ya no está (por ejemplo, la fila que eliminó la acción confirmada con "Yes"), el foco no va a ningún lugar en particular. No hay ningún destino de respaldo por pantalla: la regla es la misma para toda confirmación.

### Aspecto

- Hay una sola confirmación compartida, con un solo aspecto en el teléfono. Desde GH-1158, la confirmación de salir de New sale (`NuevaVenta.tsx`) se dibuja sin el envoltorio `.nueva-venta__aviso` y sin ninguna posición ni espaciado propios de New sale. Las reglas de teléfono de esa clase se eliminaron. Ningún e2e la usa como referencia, y nunca se vuelve a poner, ni visible ni oculta, para que funcione un locator (D-69509906).
- En la computadora, el aspecto de las confirmaciones dentro de los modales de ADR-0044 (`.precio-modal/.cobro-modal > .confirmacion`) no cambia.
- No se agrega ni se cambia ningún texto de ninguna confirmación.

### Hueco conocido

- Los paneles de eliminación de una Expense (Expenses) y de una Expense category (editor de Expense categories) no usan `ConfirmDialog`: se dibujan superpuestos a la lista. GH-1158 los deja como estaban. Escape sigue yendo a la pantalla de atrás y el foco no pasa a "No". GH-1158 no cambia nada de su comportamiento.
- Una tarea posterior propia los pasa a la confirmación compartida, para que las reglas de arriba valgan para toda confirmación. Cualquier cambio de aspecto se juzga ahí con Drawing as guide.

### Diferencias con el dibujo, sin verificar

El dueño decide, a partir de la Design capture del PR de la confirmación de salir de New sale en el teléfono:

1. Cómo se ve en el teléfono "Leave this sale?" sin su envoltorio propio, si el dibujo aprobado muestra la posición vieja.
2. Que después de un toque no haya anillo de foco en "No", si un dibujo muestra uno.

## Métricas

- Con dos confirmaciones apiladas, Escape llama a la cancelación de la de arriba exactamente una vez y a la de abajo ninguna.
- Con una confirmación abierta, Escape no llama ningún listener de Escape del anfitrión, ni en `window` ni en `document`, en ningún viewport.
- Al abrirse, el elemento con foco es "No" en el 100% de las confirmaciones de `ConfirmDialog` probadas. Al cerrarse, el foco vuelve al elemento que la abrió siempre que siga conectado.
- Al salir de una venta en curso, Escape restablece el bloqueador de salida exactamente una vez y la Sale in progress no cambia.
- No queda ninguna regla de teléfono para `.nueva-venta__aviso`, y ningún e2e usa esa clase.
- Cantidad de confirmaciones fuera de `ConfirmDialog`: 2 después de GH-1158, y 0 cuando se entregue la tarea posterior.

## Fuera de esta capacidad

- Atrapar el Tab dentro de la confirmación y el comportamiento de Enter.
- Destinos de foco de respaldo por pantalla.
- Pulido solo para el teléfono o solo para la computadora.
- Cambios de redacción de una confirmación.
- Pasar a `ConfirmDialog` los paneles de eliminación de una Expense y de una Expense category (tarea posterior).
