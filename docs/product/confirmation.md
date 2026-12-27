## Jobs

**Cuando** aparece una confirmación sobre algo que estoy haciendo (salir de una venta en curso, descartar un cambio), **quiero** que Escape y el foco del teclado den la respuesta segura, "No, stay", y no toquen nada detrás de la confirmación, **para** nunca perder por accidente lo que estaba haciendo y seguir donde estaba. (GH-1158, parte 2 de GH-1065: lo sirven el Escape y el foco de `ConfirmDialog`. "No" es la respuesta segura porque conserva el trabajo de quien vende. Escape ayuda sobre todo en la computadora, que es secundaria; el foco en "No" también sirve en el teléfono, porque ahí empieza a leer un lector de pantalla).

## Qué es

La confirmación es la pregunta de sí o no que la app hace antes de una acción que no se puede deshacer o que tira trabajo: "Discard the sale?", eliminar una Sale o una Price entry, descartar un Customer tipeado, y otras. Casi todas usan un solo componente compartido, `web/src/components/ConfirmDialog.tsx`. Hay dos excepciones conocidas, que se dibujan como paneles superpuestos a la lista y no como diálogos: la eliminación de una Expense en Expenses y la de una Expense category en el editor de Expense categories (ver Hueco conocido). No es un término del glosario: es un componente, no un concepto del negocio.

![Confirmación compartida en el teléfono](../assets/screens/EstadosConfirmar.webp)

En el teléfono, toda confirmación de `ConfirmDialog` se dibuja en una sola capa, `ConfirmLayer`, por encima de la barra, el +, las Sheets y su aviso, con un solo velo (ADR-20261126-on-the-phone-every-confirmation-is-drawn-in-one-layer-above-the-bar-and-sheets, parte 1 de GH-1065). `ConfirmLayer` es el único dueño de `inert` y `aria-hidden` sobre la app y de la clase `html--confirmando`; esas escrituras en el DOM pasan solo en el teléfono. Desde GH-1158, con un proveedor montado, `ConfirmDialog` se registra en la capa en los dos viewports, así que la capa sabe cuál es la de arriba también en la computadora; lo único que depende del teléfono es el portal a la capa y esas escrituras. En la computadora, o sin proveedor, la confirmación se dibuja en su lugar.

Antes de GH-1158, una confirmación se contestaba solo tocando o haciendo clic, y el foco del teclado quedaba donde estaba. En la computadora, dentro de los modales de precio y de cobro (ADR-0044), Escape podía llegar al modal de atrás en vez de a la confirmación; en el formulario de precio, un segundo Escape no hacía nada. La confirmación de salir de New sale en el teléfono tenía además su propio envoltorio, `.nueva-venta__aviso`, con otra posición, otro espaciado y un segundo velo, y la pregunta de salida (`useLeaveQuestion`) tenía su propio listener de Escape en `document`.

## Reglas

Estas reglas valen para toda confirmación de `ConfirmDialog`, en el teléfono y en la computadora.

### Escape

- Escape sin ningún modificador llama a la cancelación propia de la confirmación, igual que tocar su respuesta segura. Vale para toda confirmación, las destructivas incluidas (eliminar una Sale o una Price entry) y las que dicen su respuesta segura con otras palabras. Escape nunca confirma, y con una confirmación abierta nunca se ignora. Escape con un modificador (Ctrl, Alt, Meta o Shift), un Escape mientras se compone texto con un método de entrada (`isComposing`) y uno que otro listener ya marcó con `defaultPrevented` no son de la confirmación.
- Con dos confirmaciones apiladas, Escape contesta solo la de arriba, una sola vez: la que `ConfirmLayer` marca como la de arriba (`isTop(id)`), en los dos viewports. Sin proveedor, contesta la confirmación montada.
- El Escape que contesta la confirmación no le llega a nadie más. No reaccionan el formulario, la Sheet, un modal de la computadora (el formulario de precio de ADR-0044 incluido) ni ningún otro listener de Escape de la pantalla, en `window` o en `document`. Mientras está montada, la confirmación escucha `keydown` en `window`, en la fase de captura. En orden: `preventDefault`, `stopPropagation` y después su cancelación. Una confirmación de abajo ve el mismo evento, comprueba que no es la de arriba y no hace nada; no se usa `stopImmediatePropagation`.
- Un Escape que se repite por mantener la tecla apretada (`repeat`) se consume y no contesta nada, así que mantener Escape no cierra varias confirmaciones seguidas.
- Si se renderiza de nuevo con otra cancelación, Escape llama solo a la más nueva.
- Contestar "No" con Escape es lo mismo que tocar "No". Al salir de una venta en curso, Escape restablece el bloqueador de salida una sola vez y deja la Sale in progress exactamente como estaba. Desde GH-1158, `useLeaveQuestion` (`web/src/screens/ventas/leaveQuestion.ts`) no tiene ningún listener de teclado: la pregunta la contesta solo la confirmación, Escape incluido. El Escape propio del Anfitrión de New sale ya se ignora mientras su pregunta está en pantalla (sale-in-progress.md), y eso no cambia.
- En la computadora, dentro de los modales de ADR-0044, Escape contesta primero la confirmación y el modal queda abierto con lo cargado; un segundo Escape cierra el modal como antes. En el formulario de precio (`PriceNew`), el Escape que antes no hacía nada ahora contesta la pregunta como "No".

### Foco

- Al abrirse, "No" recibe el foco, siempre y en los dos viewports, sin desplazar la pantalla (`preventScroll`). Un lector de pantalla empieza por "No". Si la capa termina de montarse después o se cruzan los 900 px con la confirmación abierta, el foco sigue en "No".
- El anillo de foco en "No" se ve solo cuando quien vende usa el teclado, según el comportamiento habitual de focus-visible del navegador. Después de un toque en el teléfono no aparece ningún anillo, así que nada parece una respuesta ya elegida.
- El elemento que la abrió es el que tenía el foco cuando se dibujó por primera vez. Una confirmación que se abre después de una espera (la de Void, que primero lee la Sale) lo nombra con `returnFocusTo`, porque el foco pudo haberse movido. Al cerrarse, el foco vuelve a ese elemento solo si sigue conectado al documento y no está dentro de nada `inert`, y solo después de que el `release` de `ConfirmLayer` sacó `inert` y `aria-hidden`. El foco nunca cae en algo que sigue bloqueado.
- Con dos apiladas, al cerrarse la de arriba el foco va al "No" de la de abajo; si se desmonta primero la de abajo, el foco queda en el "No" de la de arriba.
- Si ese elemento ya no está (por ejemplo, la fila que eliminó la acción confirmada con "Yes"), el foco no va a ningún lugar en particular y nada falla. No hay ningún destino de respaldo en la confirmación: la regla es la misma para toda confirmación. El formulario de precio ya no devuelve el foco por su cuenta; solo cuando no queda nada con foco posible lo lleva a su título, como antes.

### Aspecto

- Hay una sola confirmación compartida, con un solo aspecto en el teléfono. Desde GH-1158, la confirmación de salir de New sale (`NuevaVenta.tsx`) se dibuja sin el envoltorio `.nueva-venta__aviso` y sin ninguna posición, espaciado ni velo propios de New sale: es la tarjeta compartida que dibuja `Estados.dc.html` ("Cambios sin guardar · Nueva venta (referencia)"), con un solo velo en vez de dos. Las reglas de teléfono de esa clase se eliminaron. El e2e `web/e2e/confirmLayer.spec.ts` se migró y ya no la usa, y la clase nunca se vuelve a poner, ni visible ni oculta, para que funcione un locator (D-69509906).
- En la computadora, el aspecto de las confirmaciones dentro de los modales de ADR-0044 (`.precio-modal/.cobro-modal > .confirmacion`) no cambia.
- No se agrega ni se cambia ningún texto de ninguna confirmación, ni el orden de sus respuestas (la segura primero).

### Riesgos conocidos

- En la computadora, dentro de los modales de ADR-0044, Escape ahora contesta primero la confirmación.
- En Android, devolver el foco a un campo puede volver a abrir el teclado.
- Un Escape mantenido todavía puede llegar a la pantalla de atrás una vez que se cerró la última confirmación.

### Hueco conocido

- Los paneles de eliminación de una Expense (Expenses) y de una Expense category (editor de Expense categories) no usan `ConfirmDialog`: se dibujan superpuestos a la lista. GH-1158 los deja como estaban. Escape sigue yendo a la pantalla de atrás y el foco no pasa a "No". GH-1158 no cambia nada de su comportamiento.
- Una tarea posterior propia los pasa a la confirmación compartida, para que las reglas de arriba valgan para toda confirmación. Cualquier cambio de aspecto se juzga ahí con Drawing as guide.

### Frente al dibujo

- "Leave this sale?" sin su envoltorio coincide con la tarjeta compartida dibujada, así que no es una desviación.
- Ningún dibujo muestra un anillo de foco en la respuesta segura, lo que concuerda con "anillo solo con el teclado"; el estado con teclado no tiene dibujo y lo puede juzgar el dueño.
- La evidencia visual es la Design capture del PR de la confirmación de salir de New sale en el teléfono.

## Métricas

- Con dos confirmaciones apiladas, Escape llama a la cancelación de la de arriba exactamente una vez y a la de abajo ninguna, en el teléfono y en la computadora.
- Un Escape repetido no llama ninguna cancelación.
- Con una confirmación abierta, Escape no llama ningún listener de Escape del anfitrión, ni en `document` ni en burbuja en `window`, en ningún viewport.
- Al abrirse, el elemento con foco es "No" en el 100% de las confirmaciones de `ConfirmDialog` probadas. Al cerrarse, el foco vuelve al elemento que la abrió siempre que siga conectado, y en ese momento la app ya no tiene `inert`.
- Al salir de una venta en curso, Escape restablece el bloqueador de salida exactamente una vez y la Sale in progress no cambia (los gramos siguen iguales y la página se desplaza 2 px o menos).
- No queda ninguna regla de teléfono para `.nueva-venta__aviso`, y ningún e2e usa esa clase.
- Cantidad de confirmaciones fuera de `ConfirmDialog`: 2 después de GH-1158, y 0 cuando se entregue la tarea posterior.

## Fuera de esta capacidad

- Atrapar el Tab dentro de la confirmación y el comportamiento de Enter.
- Destinos de foco de respaldo por pantalla.
- Pulido solo para el teléfono o solo para la computadora.
- Cambios de redacción de una confirmación.
- Pasar a `ConfirmDialog` los paneles de eliminación de una Expense y de una Expense category (tarea posterior).
