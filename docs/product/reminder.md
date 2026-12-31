## Jobs

- Cuando un Customer todavía me debe, quiero mandarle un mensaje corto con lo que debe y cuáles Sales siguen sin pagar, listo para enviar, para que me pague sin que yo tenga que escribirlo ni sacar las cuentas. Es el segundo job del brief ("so I know who owes me what and since when") visto desde el lado del Customer.
- Cuando abro Customers en el celular y veo quién me debe y desde cuándo, quiero deslizar la fila de un deudor y recordarle con un toque, con un mensaje que ya dice su Balance y cada Sale que todavía debe, o cobrarle desde esa misma fila, para que me paguen antes sin escribir el mensaje ni hacer las cuentas yo. (GH-832, GH-498 parte 5: lo va a servir la fila de deudor `DebtorRow` de la vista "Owed to you" del celular, con su `ReminderControl` y Collect, cuando #1374 la envuelva en la Sliding row y la monte. Extiende el segundo job del brief: de saber quién debe qué a actuar sobre eso.)

# Reminder

## Qué es

Un Reminder es el texto que un User le manda a un Customer con Balance mayor que $0. Lleva su Balance y cada una de sus Sales still owing después del Settlement, con su Sale number, su fecha y lo que falta pagar de ella. El texto no calcula ninguna cifra: escribe las que manda el servidor, tal como llegan.

Estado:

- **Construido sin conectar.** Desde la parte 3 de GH-832 (GH-1318) existen la fila de deudor `DebtorRow`, su `ReminderControl` y el mapa de antigüedad `debtorAge`, con sus tests de fila. Ninguna pantalla los importa todavía: Customers en el celular muestra su propia fila de deudor (`ClienteFila`), que desde GH-2455 se desliza para revelar "Collect" ([sliding-row.md](sliding-row.md)), y todavía ninguna pantalla muestra el Reminder.
- **Excluidos de la documentación del front.** `web/scripts/docs/front-exclude/` tiene un archivo por cada uno de los seis módulos (`reminderAction`, `renderReminder`, `whatsappLink`, `DebtorRow`, `ReminderControl` y `debtorAge`) (D-62e6dc23).
- **Lo que falta, en #1374.** Esa parte:
  - monta la fila en TeDeben, con la única instancia de `useShareText` y los avisos;
  - suma el estado del aviso de copiado al recorrido y a `scripts/design/screens.json`;
  - corre e2e y la comparación con el dibujo;
  - saca las seis entradas de `web/scripts/docs/front-exclude/`.
- **Fuera de alcance.** La computadora y la lista A-Z con su búsqueda (ClienteFila) no lo muestran (Phone first).

Antes de esta capacidad, el vendedor leía la lista de deudores, escribía el mensaje a mano en WhatsApp o Telegram y sacaba los montos de la ficha del Customer.

## Texto

Los textos viven en el Copy module (`web/src/copy/customers.ts`) y están en inglés (Product language):

- **Nombre accesible de la acción:** "Remind {name}".
- **Antigüedad de la deuda** (`CUSTOMERS_TEXT.debtorAge`): "Today" con 0 días, "1 day ago" con 1 día y "{n} days ago" con cualquier otro número.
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

## La fila de deudor en el celular: `DebtorRow`

El componente `DebtorRow` (`web/src/screens/clientes/DebtorRow.tsx`) es la fila de deudor de la vista "Owed to you" de Customers en el celular. Hoy no lo monta ninguna pantalla; #1374 lo conecta en TeDeben, que va a ser su único usuario.

Su contrato es `DebtorRowProps`: `debtor`, `businessName`, `moneyFormat`, `fetching`, `share(text)` y `onUnbuilt()`. No tiene prop de copia, y la fila no lee ni `me` ni la lista de deudores: se los pasa la pantalla.

La fila tiene tres objetivos hermanos, nunca anidados:

1. **Un link a la ficha del Customer**, que abarca:
   - el avatar con las iniciales;
   - el nombre;
   - el nombre del Customer type;
   - la antigüedad de la deuda;
   - el Balance, con el componente de dinero y Tabular figures.
2. **`ReminderControl`**, el control del Reminder.
3. **"Collect"**, el BotonLink que ya existía a Record payment de ese Customer, con su ícono y su texto. Ningún monto viaja en la URL, en el estado de la ruta ni en el almacenamiento.

Tal como está construida hoy, es una grilla que muestra los tres a la vez, con 8 px entre ellos.

**Lo que cambia con #1374.** Esa parte envuelve `DebtorRow` en la Sliding row (docs/product/sliding-row.md):

- El link a la ficha es el contenido de la fila, y es lo único que se ve con la fila cerrada.
- El Reminder y "Collect" son sus acciones: ninguno de los dos se ve con la fila cerrada, y al deslizarla hacia la izquierda aparecen juntos, con "Collect" en el extremo derecho.
- Recordar o cobrar pasa a ser un deslizamiento y un toque. Con un teclado o un lector de pantalla se llega a los dos sin deslizar.
- Hoy, mientras "Collect" es la única acción de la fila de deudor de Customers en el celular (`ClienteFila`), un deslizamiento entero también abre Record payment, sin registrar nada ([sliding-row.md](sliding-row.md), "El deslizamiento entero"). Esa opción solo se acepta en una fila con exactamente una acción, así que #1374 tiene que decidir qué hace un deslizamiento entero cuando la fila tenga dos.
- Los tres siguen siendo hermanos, nunca anidados.

Disposición construida:

- El nombre y el tipo van en la primera línea.
- La antigüedad va sola en la segunda.
- El Balance va en su propia columna a la derecha del link, más grande que el nombre.

El dibujo (`Clientes.dc.html` / `ClientesOscuro.dc.html`) pone en cambio la antigüedad y el Balance juntos en la segunda línea ("34 days ago · $21,500"). Es una diferencia que cambia cómo se lee la fila, y se le eleva al dueño antes de que #1374 la ponga en pantalla.

Reglas de la fila:

- **Customer type:**
  - Es texto atenuado junto al nombre, más chico que el nombre. No lleva ícono y nunca es una pill ni un chip. Es la diferencia con el dibujo que aceptó el dueño (Drawing 1, 2026-12-08); el encabezado de la ficha del Customer usa el mismo tratamiento (customers.md).
  - Se muestra solo mientras Customer types está encendido y el Customer tiene uno.
  - Se resuelve con `useCustomerTypeName`, el mismo hook que el encabezado de la ficha y el único lugar que lee el nombre de un tipo (customers.md). La fila lo llama con `listWhenUntyped`: con el interruptor encendido pide la lista de tipos aunque el Customer no tenga tipo, como siempre hizo; con el interruptor apagado no se pide nada. Lo que ve el vendedor no cambia.
- **Antigüedad:**
  - Sale del `age_days` del servidor, con los textos de arriba (`ageWording` en `debtorAge.ts`).
  - Su color sale del mapa fijo `AGE_TONE`, que lleva el tramo del servidor (`bucket`) a un token:
    - neutro → `--tinta2`;
    - ámbar → `--deuda`;
    - rojo → `--negativo`.
  - Cada token llega como mínimo a 4,5:1 contra `--superficie` y `--papel` en claro y oscuro, y la palabra siempre acompaña al color.
  - Cuando #1374 la conecte, reemplaza al "since dd/mm" en la fila del celular; la computadora conserva lo de hoy.
- **Recorte del texto:** primero se recorta el tipo y después el nombre, con puntos suspensivos. La antigüedad y el Balance nunca pasan a otra línea ni se achican. Solo se usan tokens.
- **Cifras:** la fila nunca calcula un monto; todas las cifras salen del servidor.

Lo que decide la pantalla, y entra con #1374:

- **Orden:** las filas conservan el orden de la API.
- **Lectura fallida:** si falla la lectura de deudores, se muestra el aviso `DebtorsUnavailable` que ya existía (customers.md).
- **Cuándo se vuelve a leer:**
  - La lectura de deudores del celular se vuelve a pedir:
    - al abrir Customers, ya sea tocando la pestaña o volviendo desde la ficha de un Customer o desde Record payment;
    - después de cualquier Payment o cambio en una Sale hecho desde este dispositivo.
  - No se vuelve a pedir solo por volver a la app, por ejemplo desde WhatsApp. Así el Reminder no pasa a estar no listo en medio de una tanda de recordatorios. Es el mismo comportamiento que Home.
  - Un Payment que otro User registra desde otro dispositivo aparece la próxima vez que se abre Customers. Hasta entonces, la fila y su Reminder pueden mostrar el Balance anterior.
  - Es una decisión del PM, del 2026-12-09, a pedido del Tech Lead.

## El control del Reminder: `ReminderControl`

Es un solo lugar fijo de 44x44 (el token táctil de 44 px), redondo, con borde de línea, fondo de superficie y solo ícono. Tiene la misma clase (`debtor-row__reminder`) en cada estado, y su nombre es "Remind {name}" en todos los estados (D-8ecb8c1d).

- Usa un único ícono para cualquier camino, sin logo de WhatsApp, así que el vendedor ve una sola acción.
  - El construido es el ícono de compartir (`action="share"`, el glifo `compartir` de tres nodos unidos).
  - El dibujo y el diseño validado piden un globo de chat neutro de "enviar un mensaje".
  - Es una diferencia que cambia lo que el ícono significa, y se le eleva al dueño antes de que #1374 lo ponga en pantalla.
- Solo el estado ocupado se ve distinto (atenuado), y la fila no se mueve cuando llegan los datos.
- El nombre del Business y el Money format los recibe como props; la pantalla los toma de `me.business_name`.
- El control no lee ninguna consulta. El teléfono y el texto van solo al href o a la llamada a `share`.

El estado se decide en este orden:

| Estado | Qué ve el vendedor y qué hace un toque |
|---|---|
| No listo: una lectura en curso (`fetching`), o todavía faltan el nombre del Business o el Money format | Botón desactivado con `aria-busy=true`. Un toque no hace nada. |
| No se puede armar: `renderReminder` devuelve null (líneas null o vacías) | Un botón activo, igual al de listo. Un toque llama a `onUnbuilt()`, con el que la pantalla muestra la advertencia "The reminder could not be prepared. Try again.". Nunca abre WhatsApp, ni comparte, ni copia. "Try again" es solo la redacción y no fuerza otra lectura: la próxima lectura de deudores vuelve a armar el texto. Collect y el link a la ficha siguen funcionando. |
| Listo, con un teléfono del que sale un link de WhatsApp | Un enlace a `whatsappLink(phone, renderReminder(...))`, con `target=_blank` y `rel="noopener noreferrer"`. Con un Money format de 2 decimales, el href lleva los decimales. |
| Listo, sin teléfono o con un teléfono sin dígitos | Un botón activo que arma el texto y llama a `share(text)` en el momento, sin esperar nada. La pantalla lo comparte con su único `useShareText`, o lo copia donde el dispositivo no puede compartir. |

## Avisos (los conecta #1374)

Los va a mostrar TeDeben, que tiene la única instancia de `useShareText`. Todavía ninguna pantalla los muestra.

- **Dónde:** flotan justo arriba de la barra de pestañas del celular, en el mismo lugar flotante que usan los otros avisos pasajeros de la app, así que se ven en cualquier punto del scroll de la lista. Reutilizan sin cambios los componentes de aviso que ya existen. Lo decidió el humano (Design 1: B, GH-832 parte 3).
- **Uno a la vez:** hay un solo aviso en pantalla, y uno más nuevo reemplaza al anterior.
- **"Reminder copied"** (AvisoExito, `aria-live`): se muestra solo después de una copia real y dura lo mismo que el aviso del Sale bill.
- **La advertencia** (AvisoAmbar, `role=alert`): se muestra solo después de una falla real al compartir o al copiar, o después de un toque en un Reminder que no se puede armar. Cuando falla la copia, incluye la zona para copiar el texto a mano.
- **Hoja de compartir cerrada:** no muestra nada ni copia, y la fila vuelve a quedar lista. Es una elección del vendedor, no una falla.
- **Share pendiente:** mientras el share de una fila está pendiente, un toque en otra fila se ignora, sin aviso.
- **Después de una falla al compartir:** después de una falla real al compartir, un toque en otra fila copia.

## Fuera de esta capacidad

- Enviar un Reminder desde la app, o registrar que se envió: no hay fecha de "reminded on", historial ni métrica de uso. Se decidió así porque agregarlo sumaría alcance sin valor para el job.
- La fila de deudor de la computadora, y la lista A-Z con su búsqueda.
- Ordenar o filtrar los deudores.
- Cambiar Collect o Record payment.
- Volver a leer los deudores al volver a la app.
- Decidir quién es deudor.
- El año en la fecha.

## Métricas

Criterios de éxito, y cómo se verifica cada uno. Los que dependen de la pantalla montada se verifican en #1374:

1. **Listo para enviar, sin nada que completar.**
   - Un test con un teléfono con espacios y guiones verifica que `whatsappLink` deja solo los dígitos.
   - Otro test verifica que el texto con &, #, ?, +, saltos de línea y · vuelve idéntico con `decodeURIComponent`.
   - Un teléfono en blanco o sin dígitos da null.
   - En `ReminderControl`, el estado listo con teléfono tiene el href exacto, `target` y `rel`.
2. **Cada monto y cada fecha son los que muestra la app.** Los tests comparan contra el texto esperado escrito a mano, con un Money format con su propio símbolo y 2 decimales, y varias líneas en orden, sin que falte ninguna.
3. **Nunca hay un mensaje parcial.**
   - Tanto con líneas null como con una lista vacía, `renderReminder` devuelve null.
   - En `ReminderControl`, ese caso llama a `onUnbuilt` y nunca a `share`. En la pantalla (#1374), muestra la advertencia y nunca abre WhatsApp, ni comparte, ni copia.
4. **Los nombres salen tal cual y nada se filtra.**
   - Un test usa un nombre de Business con *, & y # y un nombre de Customer con *.
   - Ni el teléfono ni el texto se escriben en la consola, en el almacenamiento ni en los reportes de error.
   - El mensaje lleva solo el nombre de este Business y las cifras de este Customer.
5. **Deudor con teléfono, un deslizamiento y un toque (#1374).** Desde "Owed to you" en el celular, deslizar la fila muestra el Reminder y "Collect" juntos, y un toque en el Reminder abre WhatsApp con ese Customer como destinatario y el texto completo ya escrito. El vendedor no tipea nada.
6. **Deudor sin teléfono, un deslizamiento y un toque (#1374).**
   - Con la fila deslizada, un toque comparte el texto, o lo copia y muestra "Reminder copied" arriba de la barra de pestañas.
   - Una falla real siempre se muestra, y cuando falla la copia, el texto se ofrece para copiarlo a mano.
   - Cerrar la hoja de compartir no es una falla.
   - Se verifica con `navigator.share` definido, sin definir y rechazando.
7. **Siempre al día (#1374).**
   - Después de registrar un Payment y después de eliminar una Sale desde este dispositivo, el Balance de la fila y el href de wa.me cambian sin recargar.
   - Los cambios de otro dispositivo se ven al abrir Customers otra vez.
8. **Nunca un toque muerto.**
   - Mientras carga, el Reminder se ve no listo (desactivado y ocupado) en el mismo lugar y con la misma clase. Los cuatro estados de `ReminderControl` tienen la misma clase y el mismo nombre, y solo el no listo está desactivado con `aria-busy`.
   - En la pantalla (#1374):
     - volver a la app desde WhatsApp no lo vuelve no listo;
     - un toque en otra fila mientras un share está pendiente se ignora;
     - después de una falla real al compartir, otra fila copia.
9. **Legible en todo caso.**
   - La fila tiene exactamente tres objetivos interactivos, y ninguno está dentro de otro. Con #1374, la fila cerrada muestra solo el link a la ficha, y deslizada muestra también el Reminder y "Collect", con "Collect" en el extremo derecho.
   - El tipo se muestra solo con el interruptor encendido y cuando el Customer tiene uno, y con el interruptor apagado no se pide nada a Customer types. Desde la parte 2 de GH-833 la fila lo resuelve con `useCustomerTypeName`, y `DebtorRow.test.tsx` pasa sin cambiar ninguna aserción.
   - La antigüedad se lee bien con 0, 1 y 34 días, con el modificador de cada tramo, y cada token de antigüedad llega a 4,5:1 en claro y oscuro.
   - Con un nombre de 60 caracteres y cifras de nueve dígitos, el tipo se recorta primero y después el nombre, y la antigüedad y el Balance nunca pasan a otra línea. Hoy se verifica leyendo el CSS; la captura de 360 px y el Mobile check del aviso de copiado en claro y oscuro llegan con #1374.
   - Toda diferencia con `Clientes.dc.html` / `ClientesOscuro.dc.html` que cambie lo que el dueño lee o hace se le eleva al dueño. Hoy están abiertas dos: el Balance en su propia columna y el ícono de compartir en lugar del globo de chat.
