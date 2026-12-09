# Reminder

## Jobs

- Cuando un Customer todavía me debe, quiero mandarle un mensaje corto con lo que debe y cuáles Sales siguen sin pagar, listo para enviar, para que me pague sin que yo tenga que escribirlo ni sacar las cuentas. Es el segundo job del brief ("so I know who owes me what and since when"), visto desde el lado del Customer.

## Qué es

Un Reminder es el texto que un User le manda a un Customer con Balance mayor que $0. Lleva su Balance y cada una de sus Sales still owing después del Settlement, con su Sale number, su fecha y lo que falta pagar de ella. El texto no calcula ninguna cifra: escribe las que manda el servidor, tal cual llegan.

Estado: los módulos existen, pero todavía ninguna pantalla los usa. Están listados en `web/scripts/docs/front-exclude.json` (D-62e6dc23) hasta que la parte de las filas de deudores (GH-498 parte 5, GH-832) los conecte y saque esas entradas.

## Texto

Los textos viven en el Copy module (`web/src/copy/customers.ts`), en inglés (Product language):

- Nombre accesible de la acción: "Remind {name}".
- Antigüedad de la deuda: "Today" con 0 días, "1 day ago" con 1 día y "{n} days ago" con cualquier otro número.
- Mensaje, en este orden:
  - "Hi {customerName}, this is {businessName}. Your balance is {balance}."
  - "Sales with an amount still to pay:"
  - una línea por Sale still owing: "Sale #{number} · {date} · {remainder}"
  - "Thank you."
- Aviso al copiar: "Reminder copied".
- Aviso cuando no se pudo armar: "The reminder could not be prepared. Try again."

El texto no lleva ningún símbolo de moneda fijo, ningún número fijo de decimales, ningún Payment method, ninguna palabra de Product ni ningún link. Así sirve para cualquier Business (Assume nothing).

## Armado del mensaje: `renderReminder`

`web/src/reminder/renderReminder.ts` es una función pura.

- **Entradas:** el nombre del Customer, su Balance, las líneas `still_owing` tal como las manda `GET /api/payments/debtors?with_lines=true` (`sale_number`, `date`, `remaining`) o null, el nombre del Business y su Money format.
- **Dinero y fechas:** el dinero pasa por el helper existente del Money format y las fechas por el formateador dd/mm existente, sin año. El Sale number distingue cada Sale.
- **Nombres:** van tal como están guardados, sin escapar nada, con símbolos como *, & y # incluidos.
- **Líneas:** conservan el orden en que llegan y no tienen tope.
- **Sin líneas:** devuelve null cuando las líneas son null o una lista vacía. Nunca arma un mensaje parcial ni un encabezado sin líneas. Un Customer con Balance mayor que $0 siempre tiene al menos una Sale still owing, así que una lista vacía quiere decir que los datos no coinciden.
- **Balance:** no lo controla ni decide quién es deudor. Solo una fila de deudor, con Balance mayor que $0, ofrece un Reminder. Un Credit nunca cuenta como deuda.

## Link de WhatsApp: `whatsappLink`

`whatsappLink(phone, text)` en `web/src/reminder/whatsappLink.ts` es el único lugar que arma una URL de wa.me.

- Del Phone number guardado conserva solo los dígitos y no aplica ninguna regla de país.
- Devuelve `https://wa.me/<dígitos>?text=<encodeURIComponent(text)>`.
- Devuelve null cuando el teléfono no tiene dígitos, y nunca arma un link sin destinatario.
- El teléfono y el texto nunca van a la consola, al almacenamiento ni a los reportes de error.

Cuando el Customer no tiene Phone number, o el Business trabaja por Telegram u otro canal, el User copia el texto y lo pega en su propio chat. Cómo cae la pantalla en esa copia lo decide la parte que la conecta.

## Fuera de esta parte

- Las pantallas, el botón de Reminder, las filas de deudores y cómo se muestra la antigüedad de la deuda.
- El camino sin teléfono y el comportamiento de "Reminder copied".
- Decidir quién es deudor.
- El año en la fecha.

## Métricas

Criterios de éxito, y cómo se verifica cada uno en esta parte:

1. **Listo para enviar, sin nada que completar.** Un test con un teléfono con espacios y guiones verifica que `whatsappLink` deja solo los dígitos. Otro test verifica que el texto con &, #, ?, +, saltos de línea y · vuelve idéntico con `decodeURIComponent`. Un teléfono en blanco o sin dígitos da null.
2. **Cada monto y cada fecha son los que muestra la app.** Los tests verifican el texto esperado escrito a mano, con un Money format con su propio símbolo y 2 decimales, y varias líneas en orden, sin que falte ninguna.
3. **Nunca hay un mensaje parcial.** Tanto con líneas null como con una lista vacía, `renderReminder` devuelve null.
4. **Los nombres salen tal cual y nada se filtra.** Un test usa un nombre de Business con *, & y # y un nombre de Customer con *. Además, ni el teléfono ni el texto se escriben en la consola, el almacenamiento ni los reportes de error.

La métrica de uso (Reminders enviados y deudas pagadas después) se mide cuando la parte de las filas de deudores lo muestre en pantalla.
