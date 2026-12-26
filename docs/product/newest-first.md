## Jobs

**Cuando** un cliente me escribe o lo tengo adelante, o acabo de registrar una Sale o un Payment, **quiero** abrir su ficha en el celular y ver lo último que pasó arriba de todo en su cuenta, **para poder** contestarle o confirmarlo en el momento sin recorrer la historia vieja. (Parte 1 de GH-1980.)

Afina el job de saber quién me debe qué y desde cuándo (`payments.md`). "Acabo de registrar" abarca solo lo que el vendedor encuentra arriba cuando mira la cuenta, no en qué lugar queda la página después de guardar.

**Cuando** tengo abierta la ficha de un Customer en el celular, o acabo de eliminar uno de sus Payments, y la app no logra volver a leerla, **quiero** conservar todo lo que estaba viendo y que me digan que la lectura falló, **para poder** seguir atendiendo al Customer sin tomar cifras viejas por actuales. (GH-2043: acá lo sirve la línea del título de la cuenta, "Cuando la cuenta no se puede leer".)

# Lo más nuevo primero

El orden en que la app muestra lo que ya pasó. Antes, la cuenta de un **Customer** iba de lo más viejo a lo más nuevo: el vendedor leía el **Balance** arriba y bajaba hasta el final para encontrar la **Sale** o el **Payment** que lo explicaba. Cuanto más tiempo llevaba comprando el Customer, más había que bajar.

Criterios de éxito, juzgados primero en el celular y válidos también en la computadora:

1. **Exactamente al revés.** La última fila del libro se ve primera y la primera se ve última. Las del medio van en el orden inverso exacto, sin que falte ninguna y sin nada que tocar para ver el resto, por larga que sea la historia.
2. **La primera fila coincide con el Balance.** Con la cuenta cargada y con filas, el saldo corrido de la primera fila es igual al Balance, también cuando es un **Credit**.
3. **Se elimina el Payment que se tocó.** Solo las filas de Payment ofrecen "Delete payment", y elimina el Payment de esa misma fila.

## Comportamiento

### La regla

- **Toda lista de cosas que ya pasaron va de lo más nuevo a lo más viejo.**
- **La única excepción** es una lista cuyo propio job es ocuparse primero de lo más viejo:
  - "Owed to you" en Customers y en Home;
  - la vista previa de Record payment;
  - el **Reminder**, con sus **Sales still owing**.
- **Un gráfico no es una lista**: va siempre de izquierda a derecha.

### Dónde se aplica

Por ahora la regla se aplica solo a la cuenta del Customer. Este documento no afirma nada sobre el orden de ninguna otra lista.

### La cuenta del Customer

![La ficha de un Customer en el teléfono](../assets/screens/ClienteFicha.webp)

- **El orden**: la cuenta se muestra como el libro que da la API, exactamente al revés y sin volver a ordenarlo. Las filas del mismo día, o con el mismo momento de registro, se invierten tal como vinieron.
- **"Lo más nuevo" es lo último del libro.** Una Sale o un Payment registrado tarde, con una fecha anterior, conserva su lugar en el libro, así que puede no ser la primera fila.
- **Las cifras**: cada fila conserva su propio saldo corrido y la pantalla no calcula ninguno. El orden con que se calcula el libro no cambia; está en la adenda "Account order and running balance (GH-829)" de [ADR-0012](../adr/0012-settlement-is-worked-out-on-read-and-the-balance-guard-is-one-statement.md) y resumido en `payments.md`.
- **Todas las filas**: se dibujan todas, sin carga diferida, sin "Show more" y sin una cantidad de filas mostradas.
- **"Delete payment"** depende solo de que la fila sea un Payment posterior, nunca de su posición.
- **El mismo orden en todos lados**, en el celular y en la computadora:
  - en la ficha del Customer (`ClienteFicha`);
  - detrás de Edit customer en el celular, donde la tarjeta de atrás es `CustomerCardBehind`;
  - detrás de Record payment, donde lo que se ve es la ficha real (`ClienteFicha`).
- **Un solo lugar lo decide**: `shownRows`, en `web/src/screens/clientes/accountRows.ts`, devuelve una copia invertida de las filas de la API. Nunca ordena, recorta, filtra ni modifica las filas que recibe.
- **La vista previa de Record payment** sigue con lo más viejo primero, porque su job es saldar primero la deuda más vieja.

Qué dice cada fila está en `payments.md`; el resto de la ficha, en `customers.md`, incluido qué se ve cuando la cuenta no se pudo leer (su criterio 73; la regla completa de la línea del título está abajo, en "Cuando la cuenta no se puede leer").

### Cuando la cuenta no se puede leer

- **Con filas en pantalla**, la ficha queda como está y el aviso ocupa la línea del título de la cuenta: "Account" queda y el mensaje reemplaza a "running balance", a la misma altura, con el Attention icon, hasta que una lectura salga bien, también mientras se vuelve a intentar. Vale si falla la lectura de la cuenta o la del Customer; si fallan las dos, se muestra la de la cuenta. Nunca hay una segunda línea, un aviso flotante ni un hueco, y nada se mueve ni se tapa.
- Sin red dice "You're offline", sin la línea de detalle (offline-notice.md, "Excepciones"). Ante cualquier otra falla dice "Something went wrong. Try again." o, cuando no entra, "Something went wrong.", que es un texto propio y nunca un recorte. Con el tamaño de letra normal, el corto toma el lugar del largo cuando la línea mide 303 px o menos; cuenta el ancho de la línea, no el de la ventana. Si tampoco entra, con letra muy grande o en una pantalla de 246 px, termina en "…".
- **Sin ninguna fila cargada**, el aviso de siempre va debajo del título de la cuenta.
- `CustomerCardBehind`, la tarjeta detrás de Edit customer, nunca muestra el mensaje. La ficha real detrás de Record payment sí puede mostrarlo.

## Métricas

- **Orden exacto (criterio 1)**: los tests de `shownRows` cubren una Sale y un Payment del mismo día en los dos órdenes de registro, un empate de `recorded_at` (el front no recibe ese campo, así que se prueba con filas de la misma fecha: el orden de la API invertido tal como vino), un Credit y que las filas recibidas queden sin modificar. 100% aprobados.
- **Ninguna fila de menos (criterio 1)**: un test de la ficha, con la API simulada en `fetch` y 300 filas, compara la lista entera con el libro al revés: primera la última del libro y última la primera. 0 filas faltantes.
- **La primera fila es el Balance (criterio 2)**: en los tests de la ficha, con un Customer que debe y con uno con Credit, el saldo corrido de la primera fila es igual al Balance, 0 diferencias.
- **El Payment tocado (criterio 3)**: un test de la ficha, con un Payment cuya posición cambia al invertir el libro, muestra que la confirmación nombra ese Payment y que eliminar manda el id del Payment de la fila tocada.
- **El mismo orden atrás**: un test muestra que `CustomerCardBehind` dibuja las filas en el mismo orden que la ficha.
- **De punta a punta**: en `web/e2e/payments.spec.ts`, el Payment recién registrado es la primera fila de la cuenta.
- **Cuando la cuenta no se puede leer (GH-2043)**: 0 elementos perdidos de la ficha, exactamente un mensaje y 0 px de movimiento de la primera fila; el detalle está en offline-notice.md, "Métricas (línea del título de la cuenta, GH-2043)".
- **Diseño**: las comparaciones de `ClienteFicha` y `ClientesCompu` se miran antes de entregar. El orden de las filas es el cambio pedido; cualquier otra diferencia visible con un dibujo aprobado va al dueño.

## Fuera de alcance

- En qué lugar queda la página después de guardar una Sale o un Payment.
- Analysis y las demás listas a las que alcanza la regla.
- Cambiar el orden con que se calcula el libro o el del **Settlement**.
