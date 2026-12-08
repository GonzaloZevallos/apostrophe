## Jobs

- Cuando miro la lista de Sales, quiero ver en cada tarjeta si la Sale está pagada, pagada en parte o sin pagar y cuánto se debe todavía, para saber a quién cobrarle sin abrir cada una.
- Cuando tengo abierta en el teléfono una Sale que registré, quiero leer de un vistazo si está pagada, pagada en parte o sin pagar, cuánto se debe todavía, cuánto ya está cubierto y, cuando lo hay, el Payment method con que se pagó, para decirle al Customer el monto correcto sin hacer ninguna cuenta. (GH-1279; la pantalla la conecta una parte posterior)

## Qué es

El Payment state dice cómo está pagada una Sale: pagada (`paid`), pagada en parte (`part_paid`) o sin pagar (`unpaid`), junto con lo que todavía se debe de ella (`still_owed`) y, solo si está pagada en parte, lo que el Settlement ya cubrió de ella (`paid`, el total menos `still_owed`). `paid` nunca es lo que el Customer entregó por esa Sale. Lo calcula una sola regla de dominio, `payment_state`, a partir del Settlement, y nunca se guarda. Una Sale cuyos hechos de pago no se pueden conciliar no tiene Payment state, y entonces `paid` es null, nunca $0.

El front nunca vuelve a calcular el Payment state ni resta: muestra las cifras de la API tal como llegan. `web/src/screens/ventas/salePayment.ts` es la única fuente de una oración sobre el Payment state.

## El chip de la lista de Sales

Cada tarjeta de la lista de Sales muestra un chip de pago desde #1020, armado con `paymentView` y `paymentText` y las claves `sales:card.payment.*`:

- Paid
- Unpaid
- Part-paid · {amount} owed
- Payment can't be shown, cuando falta el Payment state o cuando una pagada en parte no tiene un monto adeudado mayor que 0.

`paymentView` es estricto solo con `part_paid`: `paid` y `unpaid` pasan sin mirar `total` ni `still_owed`. El chip no muestra `paid`.

## El bloque de pago del detalle de la Sale (GH-1279, todavía sin pantalla)

La parte 1 de GH-1279 agrega en `salePayment.ts`, junto a las funciones del chip y sin tocarlas, tres funciones que todavía ninguna pantalla importa. Están listadas en `web/scripts/docs/front-exclude.json` (D-62e6dc23) hasta que la parte que conecta el detalle las use.

### `paymentBlockView(payment, money)`

Recibe `Pick<Sale,'payment_state'|'still_owed'|'paid'|'total'|'payment_method'>` y el Money format del Business, y devuelve:

- la variante: `paid`, `unpaid`, `part_paid` o `unknown`;
- la cifra adeudada formateada, para `unpaid` y `part_paid`;
- la cifra cubierta formateada (el `paid` de la API), para `part_paid`;
- el nombre del medio recortado, o null si está en blanco;
- `paid` y `total` crudos.

Nunca resta.

| Estado y datos | Variante |
|---|---|
| `payment_state` null o un valor que no sea `paid`, `part_paid` ni `unpaid` | `unknown` |
| `paid` | `paid`, diga lo que diga `total` o un `still_owed` sobrante; no lleva cifra adeudada ni cubierta. Igual que el chip. |
| `unpaid` con `still_owed` null, no finito, 0 o menos, o que se formatea como cero | `unknown`; más estricto que el chip a propósito |
| `unpaid`, cualquier otro `still_owed` | `unpaid`, con la cifra adeudada |
| `part_paid` con `paid`, `still_owed` o `total` null o no finito | `unknown` |
| `part_paid` con `total` 0 o menos | `unknown` |
| `part_paid` con `paid` o `still_owed` fuera de (0, total) | `unknown` |
| `part_paid` con la cifra adeudada que se formatea como cero | `unknown` |
| `part_paid`, en otro caso | `part_paid`, con cifras adeudada y cubierta |

### `paymentBlockText(t, view)`

Devuelve la oración del bloque con las claves de `web/src/copy/sales.ts`, registradas en `web/src/copy/limits.ts`:

| Clave | Texto |
|---|---|
| `detail.payment.unpaid` | owed · nothing covered yet |
| `detail.payment.partPaid` | still owed · {paid} covered |
| `detail.payment.partPaidMethod` | still owed · {paid} covered with {method} |
| `detail.payment.paidMethod` | Paid · {method} |
| `detail.payment.paid` | Paid |
| `detail.payment.unknown` | Payment can't be shown |
| `detail.customer.none` | No customer |

- La oración nunca lleva la cifra adeudada; esa cifra la lleva la vista para el número grande del bloque.
- El medio es el `payment_method` de la Sale tal como lo da la API, recortado; el front nunca deduce qué Payment cubrió qué.
- `paid` y `part_paid` usan la clave con medio cuando hay uno, y la clave sin medio cuando está en blanco, sin separador colgando.
- `unpaid` y `unknown` nunca muestran un medio.
- `detail.customer.none` solo queda registrada: la usa la parte que conecta el detalle para una Sale without a customer.
- Las funciones nuevas nunca llaman a `paymentView` ni a `paymentText` y no usan ninguna clave `sales:card.payment.*`.

### `paymentBarStyle(view)`

Devuelve `{ '--paid': n, '--total': n }` con el `paid` y el `total` crudos de la vista, sin inventar ninguno: no hay `paid = total` para una pagada ni `paid = 0` para una sin pagar. Un valor null o no finito pasa a 0, así que la barra se dibuja vacía y nunca recibe `NaN`. No calcula ninguna proporción, porcentaje ni resta. `--paid` y `--total` se declaran una sola vez con un aumento `declare module 'react'` de `CSSProperties`, como en `OwedSummary.tsx`, sin cast. La barra es `aria-hidden` y sin texto. Como la API da `paid` solo para la pagada en parte, la barra solo tiene un relleno con sentido en esa variante; si se muestra en las demás lo decide la parte que conecta la pantalla, contra el dibujo.

### Reglas para las partes que dibujan el bloque

- El orden de lectura del bloque lo da el orden del DOM por variante, nunca `order` de CSS.
- El `clamp()` de la cifra adeudada grande toma su cantidad de caracteres solo de `figureChOf(format)` mediante `--figure-ch`; nada la mide después de dibujarla.
- Ningún selector nuevo usa un nombre `.payment-chip` ni le da a un estado fondo o forma de píldora.
- Cada estado nuevo del detalle tiene su WalkState en el mismo diff, con un único builder tipado verificado con `satisfies readonly SaleDetail[]`, sin entradas de infractores para VentaDetalle ni Ventas.

## Métricas

- Fidelidad al Settlement: en los tests, cada variante del bloque muestra exactamente `still_owed` y `paid` de la API, y `paid + still_owed === total` se cumple en las fixtures de pagada en parte con Money scale 0 y 2. Meta: 100 %.
- Nada inventado: ninguna Sale que no se puede conciliar muestra $0, una cifra inventada ni una oración de pagada en parte con deuda cero; todos los bordes de `unknown` tienen su test. Meta: 0 casos.
- Chip intacto: las funciones, los textos, el CSS, las entradas de colorCensus, los tests y los locators e2e del chip no cambian. Meta: 0 diferencias.
- Lectura de un vistazo en el teléfono: se juzga cuando la parte que conecta el detalle muestra el bloque; el vendedor dice el monto correcto de una Sale sin abrir la cuenta del Customer.
