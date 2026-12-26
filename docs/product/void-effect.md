## Jobs

- Cuando estoy por anular una Sale, porque la cargué por error o porque se cayó, quiero saber qué me va a deber su Customer, o qué le va a quedar a favor, una vez que ya no esté, para confirmar o echarme atrás sin sorpresas. (GH-2059 y parte 2 de GH-2133. Sirve al trabajo del Brief "so I know who owes me what and since when". La confirmación de Void del detalle de la Sale lo dice en la línea del Balance. Una Sale without a customer no tiene Balance).
- Cuando estoy por anular una Sale que se pagó en el momento, entera o en parte, quiero ver qué pago se borra con ella, con su monto y su medio, para decidir si la anulo sabiendo qué registro de plata estoy borrando. (Parte 1 de GH-2133. Vale con o sin Customer).

# Void effect

El Void effect dice qué pasaría con la plata si se anulara una Sale en este momento: qué On-the-spot payment se borra con ella y cómo queda el Balance de su Customer. Lo responde `GET /sales/{id}` en el campo `void_effect`, que está siempre presente. Leerlo no anula ni guarda nada.

## Dónde se ve

- **La confirmación de Void del detalle de la Sale** muestra las dos cifras, cada una en su línea. Cuándo aparece cada una y en qué orden se define en `sale-detail.md`, en "La línea del pago" y "La línea del Balance".
  - El pago de `on_the_spot`: "Its payment of {monto} ({medio}) is deleted too." (parte 1 de GH-2133).
  - El Balance de `balance_after`, con una oración según `standing` (parte 2 de GH-2133): "{customer} will owe you {monto}.", "{customer} will have a credit of {monto}." o "{customer} will owe you nothing."
- **La cuenta del Customer** todavía no muestra ninguna de estas cifras.

La pantalla no confía en la forma del campo: si `void_effect` falta o una de las dos cifras no se puede leer, no muestra la línea de esa cifra, la otra línea no depende de ella, y la Sale se puede anular igual.

Antes de la línea del Balance, la vendedora anulaba primero y miraba después la cuenta del Customer, o abría antes la cuenta y sacaba el resultado de memoria. Lo segundo falla fácil: el On-the-spot payment se va con la Sale, mientras que los Payments posteriores quedan y saldan otra deuda o dejan un Credit. Es una suposición a partir de cómo funciona el producto, no algo observado.

## Qué responde

- `on_the_spot`: `{amount, method}`, lo que se pagó en el momento y el nombre actual de su Payment method, o null.
- `balance_after`: `{balance, standing}`, el Balance del Customer sin esta Sale, con su signo, y su situación (`owes`, `credit` o `settled`), o null.

Los montos usan el mismo tipo de dinero que el resto de la respuesta.

## Tabla de casos

Primero se decide el 404; después, la fila de los datos de pago que no se pueden conciliar les gana a las demás.

| Caso | `on_the_spot` | `balance_after` |
|---|---|---|
| Sale de otro Business | 404, como siempre | 404, como siempre |
| Los datos de pago no se pueden conciliar | null | null |
| Sale con Customer y con On-the-spot payment | monto y medio | Balance y situación |
| Sale con Customer y sin On-the-spot payment | null | Balance y situación |
| Sale without a customer | el On-the-spot payment, si lo hay | null, sin leer el libro de ningún Customer |
| Sale que no está en el libro del Customer, con datos de pago que sí se concilian | según las filas de arriba | null |

## Reglas

- **Lo pagado, nunca el total**: `on_the_spot.amount` es lo que se pagó en el momento. Con un pago parcial es el monto parcial, nunca el total de la Sale.
- **Los Payments posteriores no se borran**: nunca aparecen en `on_the_spot`. Una Sale que quedó debiendo responde null ahí, aunque Payments posteriores la hayan cubierto.
- **Null no es cero**: una cifra que no se puede dar es null, nunca 0. Un Balance que de verdad queda en cero es 0 con `settled`.
- **Mismos datos de pago**: el Void effect depende de los mismos datos de pago que el Payment state. Si no se pueden conciliar, las dos cifras son null.
- **Sale pagada por completo en el momento**: anularla no cambia el Balance, y `balance_after` lo responde igual.
- **Un solo cálculo**: el Balance sin la Sale sale del Settlement (ADR-0012), sobre el mismo libro ya leído, sin esa Sale y con los Payments intactos. Hay como máximo una lectura del libro por pedido. Ni las ventas ni el navegador calculan un Balance ni miran su signo: para eso está `standing`.
- **Es una foto**: vale para los registros tal como están al leer la Sale. Lo que se registre o cambie antes de confirmar puede cambiar el resultado real.
- **Solo en el detalle**: la lista de Sales y las respuestas de escritura no llevan `void_effect`.

## Fuera de esta definición

- Estas cifras en la cuenta del Customer, en una tarea posterior.
- Cómo se reparten los Payments posteriores entre las demás Sales: solo se responde el Balance que queda.
- Cómo se borra una Sale, que no cambia.

## Métricas

Las tres primeras se juzgan sobre la respuesta de la API; las dos últimas, sobre la confirmación de Void del detalle.

- **Lo anunciado es lo que pasa**: en toda Sale con Customer y datos de pago que se concilian, `balance` y `standing` coinciden con los de la cuenta del Customer después de borrar de verdad la Sale, sin nada registrado en el medio. Se comprueba con un Customer que queda debiendo, uno en cero, uno con Credit y uno cuyo Balance no cambia.
- **El pago es el que se hizo**: `on_the_spot` da siempre lo pagado en el momento, con su Payment method, también cuando fue parcial. Ningún Payment posterior se anuncia como borrado.
- **Ninguna cifra inventada**: toda cifra que no se puede dar es null, nunca 0, y un cero real es 0 con `settled`.
- **El pago llega a la pregunta** (parte 1 de GH-2133): todo `on_the_spot` legible se lee, con su monto y su medio, antes de "Yes, void"; uno nulo o ilegible no muestra ninguna línea ni impide anular.
- **El Balance llega a la pregunta** (parte 2 de GH-2133): todo `balance_after` legible de una Sale con Customer se lee antes de "Yes, void", con la oración de su `standing`, también cuando el Balance no cambia; uno nulo o ilegible no muestra ninguna línea ni impide anular.
