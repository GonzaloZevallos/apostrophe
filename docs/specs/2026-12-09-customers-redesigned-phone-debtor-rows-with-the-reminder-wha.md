---
status: draft
---
## Goal
En el celular, la vista "Owed to you" de Customers pasa a mostrar una fila de deudor rediseñada. Desde esa misma fila, el vendedor le recuerda a un deudor lo que debe con un toque y le cobra. Si el Customer tiene teléfono, el Reminder abre WhatsApp con el texto armado por `renderReminder`; si no, lo comparte o lo copia. La fila también muestra el tipo, la antigüedad de la deuda y el Balance del Customer, todo tal como lo manda el servidor. La computadora y la lista A-Z no cambian.

## Acceptance criteria
- `DebtorRow` es una grilla de tres objetivos hermanos, nunca anidados, con 8 px entre ellos:
  - un link a la ficha del Customer, que abarca el avatar, el nombre, el tipo, la antigüedad y el Balance;
  - `ReminderControl`;
  - Collect, que lleva a Record payment.
- El nombre del Customer type se muestra como texto atenuado, sin ícono, solo mientras Customer types está encendido y el Customer tiene uno. Con el interruptor apagado, no se pide ningún tipo.
- La antigüedad se lee "Today", "1 day ago" y "34 days ago" para 0, 1 y 34 días. Su color sale de un mapa fijo del tramo del servidor a un token: neutro, ámbar o rojo.
- `ReminderControl` es un solo lugar de 44x44, con la misma clase y el nombre "Remind {name}" en todos sus estados:
  - mientras una lectura está en curso, está desactivado y con `aria-busy=true`;
  - con un teléfono que tiene dígitos, es un enlace al href exacto de `whatsappLink`, con `target=_blank` y `rel="noopener noreferrer"`;
  - sin teléfono, o con un teléfono sin dígitos, comparte o copia el texto.
- Cuando las lecturas ya respondieron y el texto no se puede armar, un toque muestra "The reminder could not be prepared. Try again." como `role=alert`. Nunca abre WhatsApp, ni comparte, ni copia.
- Sin teléfono, los avisos funcionan así:
  - con `navigator.share` sin definir, el toque copia y muestra "Reminder copied" (`aria-live`) por lo que dura el aviso del Sale bill;
  - si `navigator.share` rechaza, se muestra la advertencia;
  - si falla la copia, la advertencia incluye la zona para copiar el texto a mano;
  - cerrar la hoja de compartir no muestra nada.
- Mientras el share de una fila está pendiente, un toque en otra fila se ignora. Después de una falla real al compartir, otra fila copia. Nunca hay más de un aviso en pantalla.
- Después de registrar un Payment, y después de eliminar una Sale, el Balance de la fila y el href de wa.me cambian sin recargar.
- Collect no lleva ningún monto en la URL, en el estado de la ruta ni en el almacenamiento.
- Las filas conservan el orden de la API. Si falla la lectura de deudores, se muestra `DebtorsUnavailable`.
- Con un nombre de 60 caracteres y cifras de nueve dígitos, primero se recorta el tipo y después el nombre. La antigüedad y el Balance nunca pasan a otra línea.
- Se sacan de `web/scripts/docs/front-exclude.json` las entradas de la parte 2 de los módulos del Reminder.
- WalkState tiene el estado del aviso de copiado en Customers, y `scripts/design/screens.json` tiene su fila.
- El fixture de deudores tiene un deudor con tipo y teléfono, uno sin teléfono y el nombre de 60 caracteres con cifras de nueve dígitos.
- Todo cambio en la cantidad de infractores está en `web/src/mobile-standard/offenders/*.json` en este diff. Toda clase o locator de e2e que se movió está migrado en todos sus usos.
- La computadora y ClienteFila no cambian.

## Out of scope
- Enviar un Reminder desde la app, o registrar que se envió: no hay historial ni métrica de uso.
- Un reintento propio detrás de "Try again".
- La fila de deudor de la computadora, y la lista A-Z con su búsqueda.
- Ordenar o filtrar los deudores.
- Cambiar Collect o Record payment.

## Decisions
- Un teléfono del que no sale ningún link de WhatsApp se trata como un Customer sin teléfono.
  - Reason: un link sin destinatario rompería el "listo para enviar", y compartir o copiar igual cumple el job.
- El Reminder usa un único ícono neutro, sin logo de WhatsApp, en un botón redondo solo ícono.
  - Reason: es una sola acción para el vendedor, cumple Assume nothing y aplica D-8ecb8c1d.
- "No listo" depende solo de lecturas en curso. Si las lecturas ya respondieron y el texto no se puede armar, el toque muestra la advertencia que define `reminder.md`.
  - Reason: esperar no arregla un texto que no se puede armar, y nunca se manda un mensaje parcial.
- Cerrar la hoja de compartir no es una falla: no muestra aviso ni copia.
  - Reason: es una elección del vendedor, y un aviso ahí mentiría.
- En la fila de deudor del celular, la antigüedad reemplaza al "since dd/mm".
  - Reason: el pedido y el dibujo la definen, y responde "desde cuándo".
- "Try again" no fuerza otra lectura.
  - Reason: la próxima lectura de deudores vuelve a armar el texto, y un reintento propio sumaría alcance sin valor.

## Risks
Los dibujos `Clientes.dc.html` / `ClientesOscuro.dc.html` no se compararon durante la entrevista: el ícono del Reminder, los avisos y la ubicación del tipo pueden diferir. Toda diferencia que cambie lo que el dueño lee o hace se le eleva al dueño.
`customers.md` (criterio 10) todavía dice "since dd/mm" para la fila de deudor, y queda por alinear.
Mover clases de la fila puede romper locators de e2e (D-69509906).

## Screens
Las pantallas salen de la etapa de diseño.

## Slices
### phone-debtor-row-reminder
#### Acceptance criteria
- `DebtorRow` con el link a la ficha, `ReminderControl` y Collect como objetivos hermanos, y el tipo, la antigüedad y el Balance según las reglas.
- `ReminderControl` con sus estados (no listo, WhatsApp, compartir o copiar, y sin poder armarse) en un solo lugar de 44x44 con la misma clase.
- TeDeben con un único `useShareText`, un solo aviso a la vez, y el Balance y el href al día después de un Payment o de eliminar una Sale.
- `front-exclude.json` limpio, el recorrido y el registro actualizados, el fixture ampliado, los infractores y los locators de e2e en este diff.
- La evidencia del proyecto mobile de e2e y de la comparación del celular en claro y oscuro, anotada en el reporte.
#### Risks
- drawing-unverified
- e2e-locator-migration
