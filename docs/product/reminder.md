# Reminder

## Jobs

- Cuando un Customer todavía me debe, quiero mandarle un mensaje corto con lo que debe y cuáles Sales siguen sin pagar, listo para enviar, para que me pague sin que yo tenga que escribirlo ni sacar las cuentas. Es el segundo job del brief ("so I know who owes me what and since when") visto desde el lado del Customer.
- Cuando abro Customers en el celular y veo quién me debe y desde cuándo, quiero recordarle a un deudor en un toque, con un mensaje que ya dice su Balance y cada Sale que todavía debe, y cobrarle desde la misma fila, para que me paguen antes sin escribir el mensaje ni hacer las cuentas yo. (Parte 3 de GH-832, GH-498 parte 5: lo sirve la fila de deudor `DebtorRow` de la vista "Owed to you" del celular, con su `ReminderControl` y Collect. Extiende el segundo job del brief: de saber quién debe qué a actuar sobre eso.)

## Qué es

Un Reminder es el texto que un User le manda a un Customer con Balance mayor que $0. Lleva su Balance y cada una de sus Sales still owing después del Settlement, con su Sale number, su fecha y lo que falta pagar de ella. El texto no calcula ninguna cifra: escribe las que manda el servidor, tal como llegan.

Estado: desde la parte 3 de GH-832, la fila de deudor de Customers en el celular usa los módulos `renderReminder` y `whatsappLink`, y sus entradas ya no están en `web/scripts/docs/front-exclude.json` (D-62e6dc23). La computadora y la lista A-Z con su búsqueda (ClienteFila) no lo muestran (Phone first).

Antes de esta parte, el vendedor leía la lista de deudores, escribía el mensaje a mano en WhatsApp o Telegram y sacaba los montos de la ficha del Customer.

## Texto

Los textos viven en el Copy module (`web/src/copy/customers.ts`) y están en inglés (Product language):

- **Nombre accesible de la acción:** "Remind {name}".
- **Antigüedad de la deuda:** "Today" con 0 días, "1 day ago" con 1 día y "{n} days ago" con cualquier otro número.
- **Mensaje**, en este orden:
  - "Hi {customerName}, this is {businessName}. Your balance is {balance}."
  - "Sales with an amount still to pay:"
  - una línea por Sale still owing: "Sale #{number} · {date} · {remainder}"
  - "Thank you."
- **Aviso al copiar:** "Reminder copied".
- **Aviso cuando no se pudo armar:** "The reminder could not be prepared. Try again."

El texto no lleva ningún símbolo de moneda fijo, ningún número fijo de decimales, ningún Payment method, ninguna palabra de Product ni ningún link. Así sirve para cualquier Business (Assume nothing).

## Armado del mensaje: `renderReminder`

`web/src/reminder/renderReminder.ts` es una función pura.

- **Entradas:** el nombre del Customer, su Balance, las líneas `still_owing` tal como las manda `GET /api/payments/debtors?with_lines=true` (`sale_number`, `date`, `remaining`) o null, el nombre del Business y su Money format.
- **Dinero y fechas:** el dinero pasa por el helper que ya existe del Money format, y las fechas por el formateador dd/mm que ya existe, sin año. El Sale number distingue cada Sale.
- **Nombres:** van tal como están guardados, sin escapar nada, incluidos símbolos como *, & y #.
- **Líneas:** conservan el orden en que llegan y no tienen tope.
- **Sin líneas:** devuelve null cuando las líneas son null o una lista vacía. Nunca arma un mensaje parcial ni un encabezado sin líneas. Un Customer con Balance mayor que $0 siempre tiene al menos una Sale still owing, así que una lista vacía quiere decir que los datos no coinciden.
- **Balance:** no lo controla ni decide quién es deudor. Solo una fila de deudor, con Balance mayor que $0, ofrece un Reminder. Un Credit nunca cuenta como deuda.

## Link de WhatsApp: `whatsappLink`

`whatsappLink(phone, text)`, en `web/src/reminder/whatsappLink.ts`, es el único lugar que arma una URL de wa.me.

- Del Phone number guardado conserva solo los dígitos, sin aplicar ninguna regla de país.
- Devuelve `https://wa.me/<dígitos>?text=<encodeURIComponent(text)>`.
- Devuelve null cuando el teléfono no tiene dígitos, y nunca arma un link sin destinatario.
- El teléfono y el texto nunca van a la consola, al almacenamiento ni a los reportes de error.

WhatsApp no es un supuesto sobre el Business: es el camino solo cuando el Customer tiene un Phone number. Sin número, o con un número del que no sale ningún link, el Reminder se comparte o se copia con lo que ofrezca el dispositivo. Así un Business que trabaja por Telegram u otro canal manda el texto como quiera.

## La fila de deudor en el celular

El componente `DebtorRow` (`web/src/screens/clientes/DebtorRow.tsx`) lo usa solo TeDeben, la vista "Owed to you" de Customers en el celular. La fila es una grilla de tres objetivos hermanos, nunca anidados, con 8 px entre ellos.

1. **Un link a la ficha del Customer**, que abarca:
   - el avatar con las iniciales;
   - el nombre;
   - el nombre del Customer type;
   - la antigüedad de la deuda;
   - el Balance, con el componente de dinero.
2. **`ReminderControl`**, el control del Reminder.
3. **"Collect"**, el BotonLink que ya existía a Record payment de ese Customer. Ningún monto viaja en la URL, en el estado de la ruta ni en el almacenamiento.

Reglas de la fila:

- **Customer type:**
  - Es texto atenuado junto al nombre, más chico que el nombre. No lleva ícono y nunca es una pill ni un chip. Es la diferencia con el dibujo que aceptó el dueño (Drawing 1, 2026-12-08).
  - Se muestra solo mientras Customer types está encendido y el Customer tiene uno.
  - Se resuelve igual que en CustomerTypeLine (`useIsVipCustomers` y `useCustomerTypes` habilitado solo con el interruptor encendido), así que no se pide nada mientras está apagado.
- **Antigüedad:**
  - Sale del `age_days` del servidor, con los textos de arriba.
  - Su color sale de un mapa fijo del tramo del servidor (`bucket`) a un token: neutro, ámbar o rojo.
  - En la fila del celular reemplaza al "since dd/mm"; la computadora conserva lo de hoy.
- **Recorte del texto:** primero se recorta el tipo y después el nombre, con puntos suspensivos. La antigüedad y el Balance nunca pasan a otra línea. Solo se usan tokens.
- **Orden:** las filas conservan el orden de la API.
- **Cifras:** la fila nunca calcula un monto; todas las cifras salen del servidor.
- **Lectura fallida:** si falla la lectura de deudores, se muestra el aviso `DebtorsUnavailable` que ya existía (customers.md).
- **Cuándo se vuelve a leer:**
  - La lectura de deudores del celular se vuelve a pedir:
    - al abrir Customers, ya sea tocando la pestaña o volviendo desde la ficha de un Customer o desde Record payment;
    - después de cualquier Payment o cambio en una Sale hecho desde este dispositivo.
  - No se vuelve a pedir solo por volver a la app, por ejemplo desde WhatsApp. Así el Reminder no pasa a estar no listo en medio de una tanda de recordatorios. Es el mismo comportamiento que Home.
  - Un Payment que otro User registra desde otro dispositivo aparece la próxima vez que se abre Customers. Hasta entonces, la fila y su Reminder pueden mostrar el Balance anterior.
  - Es una decisión del PM, del 2026-12-09, a pedido del Tech Lead.

## El control del Reminder: `ReminderControl`

Es un solo lugar fijo de 44x44, redondo y solo ícono, con la misma clase en cada estado, y su nombre es "Remind {name}" en todos los estados (D-8ecb8c1d).

- Usa un único ícono neutro de "enviar un mensaje" para cualquier camino, sin logo de WhatsApp. El vendedor ve una sola acción.
- Solo el estado ocupado se ve distinto (atenuado), y la fila no se mueve cuando llegan los datos.
- El nombre del Business sale de `me.business_name`.

| Estado | Qué ve el vendedor y qué hace un toque |
|---|---|
| No listo: una lectura en curso (la de deudores sin responder o volviendo a leer, o `me` sin responder) | Botón desactivado con `aria-busy=true`. Un toque no hace nada. |
| Listo, con un teléfono del que sale un link de WhatsApp | Un enlace a `whatsappLink(phone, renderReminder(...))`, con `target=_blank` y `rel="noopener noreferrer"`. |
| Listo, sin teléfono o con un teléfono sin dígitos | Un botón activo que comparte el texto con el único `useShareText` de la pantalla, o lo copia donde el dispositivo no puede compartir. |
| Lecturas respondidas, pero el texto no se puede armar (líneas null o vacías) | Un toque muestra la advertencia "The reminder could not be prepared. Try again.". Nunca abre WhatsApp, ni comparte, ni copia. "Try again" es solo la redacción y no fuerza otra lectura: la próxima lectura de deudores vuelve a armar el texto. Collect y el link a la ficha siguen funcionando. |

## Avisos

Los muestra TeDeben, que tiene la única instancia de `useShareText`.

- **Dónde:** flotan justo arriba de la barra de pestañas del celular, en el mismo lugar flotante que usan los otros avisos pasajeros de la app, así que se ven en cualquier punto del scroll de la lista. Reutilizan sin cambios los componentes de aviso que ya existen. Lo decidió el humano (Design 1: B, GH-832 parte 3).
- **Uno a la vez:** hay un solo aviso en pantalla, y uno más nuevo reemplaza al anterior.
- **"Reminder copied"** (AvisoExito, `aria-live`): se muestra solo después de una copia real y dura lo mismo que el aviso del Sale bill.
- **La advertencia** (AvisoAmbar, `role=alert`): se muestra solo después de una falla real al compartir o al copiar. Cuando falla la copia, incluye la zona para copiar el texto a mano.
- **Hoja de compartir cerrada:** no muestra nada ni copia, y la fila vuelve a quedar lista. Es una elección del vendedor, no una falla.
- **Share pendiente:** mientras el share de una fila está pendiente, un toque en otra fila se ignora, sin aviso.
- **Después de una falla al compartir:** después de una falla real al compartir, un toque en otra fila copia.

## Fuera de esta capacidad

- Enviar un Reminder desde la app, o registrar que se envió: no hay fecha de "reminded on", historial ni métrica de uso. Esta parte lo decidió así porque agregarlo sumaría alcance sin valor para el job.
- La fila de deudor de la computadora, y la lista A-Z con su búsqueda.
- Ordenar o filtrar los deudores.
- Cambiar Collect o Record payment.
- Volver a leer los deudores al volver a la app.
- Decidir quién es deudor.
- El año en la fecha.

## Métricas

Criterios de éxito, y cómo se verifica cada uno:

1. **Listo para enviar, sin nada que completar.**
   - Un test con un teléfono con espacios y guiones verifica que `whatsappLink` deja solo los dígitos.
   - Otro test verifica que el texto con &, #, ?, +, saltos de línea y · vuelve idéntico con `decodeURIComponent`.
   - Un teléfono en blanco o sin dígitos da null.
   - En la fila, el estado listo con teléfono tiene el href exacto.
2. **Cada monto y cada fecha son los que muestra la app.** Los tests comparan contra el texto esperado escrito a mano, con un Money format con su propio símbolo y 2 decimales, y varias líneas en orden, sin que falte ninguna.
3. **Nunca hay un mensaje parcial.**
   - Tanto con líneas null como con una lista vacía, `renderReminder` devuelve null.
   - En la fila, ese caso muestra la advertencia y nunca abre WhatsApp, ni comparte, ni copia.
4. **Los nombres salen tal cual y nada se filtra.**
   - Un test usa un nombre de Business con *, & y # y un nombre de Customer con *.
   - Ni el teléfono ni el texto se escriben en la consola, en el almacenamiento ni en los reportes de error.
   - El mensaje lleva solo el nombre de este Business y las cifras de este Customer.
5. **Deudor con teléfono, un toque.** Desde "Owed to you" en el celular, un toque abre WhatsApp con ese Customer como destinatario y el texto completo ya escrito. El vendedor no tipea nada.
6. **Deudor sin teléfono, un toque.**
   - Un toque comparte el texto, o lo copia y muestra "Reminder copied" arriba de la barra de pestañas.
   - Una falla real siempre se muestra, y cuando falla la copia, el texto se ofrece para copiarlo a mano.
   - Cerrar la hoja de compartir no es una falla.
   - Se verifica con `navigator.share` definido, sin definir y rechazando.
7. **Siempre al día.**
   - Después de registrar un Payment y después de eliminar una Sale desde este dispositivo, el Balance de la fila y el href de wa.me cambian sin recargar.
   - Los cambios de otro dispositivo se ven al abrir Customers otra vez.
8. **Nunca un toque muerto.**
   - Mientras carga, el Reminder se ve no listo (desactivado y ocupado) en el mismo lugar y con la misma clase.
   - Volver a la app desde WhatsApp no lo vuelve no listo.
   - Un toque en otra fila mientras un share está pendiente se ignora.
   - Después de una falla real al compartir, otra fila copia.
9. **Legible en todo caso.**
   - Con un nombre de 60 caracteres y cifras de nueve dígitos, el tipo se recorta primero y después el nombre, y la antigüedad y el Balance nunca pasan a otra línea.
   - El Mobile check recorre el estado del aviso de copiado en claro y oscuro.
   - Toda diferencia con `Clientes.dc.html` / `ClientesOscuro.dc.html` que cambie lo que el dueño lee o hace se le eleva al dueño.
