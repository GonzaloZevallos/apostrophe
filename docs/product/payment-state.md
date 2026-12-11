## Jobs

- Cuando miro la lista de Sales, quiero ver en cada tarjeta si la Sale está pagada, pagada en parte o sin pagar y cuánto se debe todavía, para saber a quién cobrarle sin abrir cada una.
- Cuando tengo abierta en el teléfono una Sale que registré, quiero leer de un vistazo si está pagada, pagada en parte o sin pagar, cuánto se debe todavía, cuánto ya está cubierto y, si está pagada, el Payment method con que se pagó, para decirle al Customer el monto correcto sin hacer ninguna cuenta. (GH-1279; el detalle lo muestra desde la parte 2, sale-detail.md)

## Qué es

El Payment state dice cómo está pagada una Sale: pagada (`paid`), pagada en parte (`part_paid`) o sin pagar (`unpaid`), junto con lo que todavía se debe de ella (`still_owed`) y, solo si está pagada en parte, lo que el Settlement ya cubrió de ella (`paid`, el total menos `still_owed`). `paid` nunca es lo que el Customer entregó por esa Sale. Lo calcula una sola regla de dominio, `payment_state`, a partir del Settlement, y nunca se guarda. Una Sale cuyos hechos de pago no se pueden conciliar no tiene Payment state, y entonces `paid` es null, nunca $0.

El front nunca vuelve a calcular el Payment state ni resta: muestra las cifras de la API tal como llegan. `web/src/screens/ventas/salePayment.ts` es la única fuente de una oración sobre el Payment state.

Se muestra de dos formas, sin volver a calcularse nunca: el chip de la tarjeta de la lista de Sales y el bloque de pago del detalle de una Sale.

## El chip de la lista de Sales

Cada tarjeta de la lista de Sales muestra un chip de pago desde #1020, armado con `paymentView` y `paymentText` y las claves `sales:card.payment.*`:

- Paid
- Unpaid
- Part-paid · {amount} owed
- Payment can't be shown, cuando falta el Payment state o cuando una pagada en parte no tiene un monto adeudado mayor que 0.

`paymentView` es estricto solo con `part_paid`: `paid` y `unpaid` pasan sin mirar `total` ni `still_owed`. El chip no muestra `paid`. Desde GH-1279 parte 2 el chip está solo en la lista: el detalle de la Sale muestra el bloque de pago y el chip nunca vuelve ahí.

## El bloque de pago del detalle de la Sale (GH-1279)

La parte 1 de GH-1279 agregó en `salePayment.ts`, junto a las funciones del chip y sin tocarlas, tres funciones. Desde la parte 2 las usa `SaleCustomerCard` en `/sales/:id` (sale-detail.md, "El bloque de pago"), y ya no están en `web/scripts/docs/front-exclude.json`.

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

Devuelve la oración del bloque con las claves de `BLOCK_KEYS`, que están en `web/src/copy/sales.ts` y registradas en `web/src/copy/limits.ts`:

| Clave | Texto |
|---|---|
| `detail.payment.unpaid` | owed · nothing covered yet |
| `detail.payment.partPaid` | still owed · {paid} covered |
| `detail.payment.paidMethod` | Paid · {method} |
| `detail.payment.paid` | Paid |
| `detail.payment.unknown` | Payment can't be shown |
| `detail.customer.none` | No customer |

- La oración nunca lleva la cifra adeudada; esa cifra la lleva la vista para el número grande del bloque.
- El medio es el `payment_method` de la Sale tal como lo da la API, recortado; el front nunca deduce qué Payment cubrió qué.
- Solo `paid` nombra el medio: usa la clave con medio cuando hay uno, y la clave sin medio cuando está en blanco, sin separador colgando.
- `part_paid` siempre usa `detail.payment.partPaid` y nunca nombra el medio, porque `paid` es lo que cubrió el Settlement (primero la deuda más antigua) y puede no haber llegado por ese medio (decisión del dueño en GH-1279 parte 2). La clave `detail.payment.partPaidMethod` ya no está en `BLOCK_KEYS` y `paymentBlockText` nunca la lee, aunque su texto ("still owed · {paid} covered with {method}") sigue en `web/src/copy/sales.ts` y en los catálogos `en` y `en-XA` sin ningún lector.
- `unpaid` y `unknown` nunca muestran un medio.
- `detail.payment.unknown` dice lo mismo que el chip de la lista; los dos cambian juntos en el barrido de contracciones.
- `detail.customer.none` es el nombre de una Sale without a customer en el detalle.
- Las funciones nuevas nunca llaman a `paymentView` ni a `paymentText` y no usan ninguna clave `sales:card.payment.*`.

### `paymentBarStyle(view)`

Devuelve `{ '--paid': n, '--total': n }` con el `paid` y el `total` crudos de la vista, sin inventar ninguno: no hay `paid = total` para una pagada ni `paid = 0` para una sin pagar. Un valor null o no finito pasa a 0, así que la barra se dibuja vacía y nunca recibe `NaN`. No calcula ninguna proporción, porcentaje ni resta. `--paid` y `--total` se declaran una sola vez con un aumento `declare module 'react'` de `CSSProperties`, como en `OwedSummary.tsx`, sin cast. La barra es `aria-hidden` y sin texto. Como la API da `paid` solo para la pagada en parte, el detalle dibuja la barra solo en esa variante.

### Reglas para las partes que dibujan el bloque

- El orden de lectura del bloque lo da el orden del DOM por variante, nunca `order` de CSS.
- El `clamp()` de la cifra adeudada grande toma su cantidad de caracteres solo de `figureChOf(format)` mediante `--figure-ch`; nada la mide después de dibujarla.
- Ningún selector nuevo usa un nombre `.payment-chip` ni le da a un estado fondo o forma de píldora.
- Cada estado nuevo del detalle tiene su WalkState en el mismo diff, con un único builder tipado verificado con `satisfies readonly SaleDetail[]`, sin entradas de infractores para VentaDetalle ni Ventas.

## Pendiente

- Borrar el texto sin lector `sales:detail.payment.partPaidMethod` de `web/src/copy/sales.ts`, de `limits.ts` si está registrado, y de los catálogos `en` y `en-XA`.
- El barrido de contracciones, que cambia juntos `detail.payment.unknown` y el "Payment can't be shown" del chip.

## Métricas

- Fidelidad al Settlement: en los tests, cada variante del bloque muestra exactamente `still_owed` y `paid` de la API, y `paid + still_owed === total` se cumple en las fixtures de pagada en parte con Money scale 0 y 2. Meta: 100 %.
- Nada inventado: ninguna Sale que no se puede conciliar muestra $0, una cifra inventada ni una oración de pagada en parte con deuda cero; todos los bordes de `unknown` tienen su test. Meta: 0 casos.
- Chip intacto: las funciones, los textos, el CSS, las entradas de colorCensus, los tests y los locators e2e del chip no cambian. Meta: 0 diferencias.
- Lectura de un vistazo en el teléfono: en el detalle de una Sale sin pagar o pagada en parte, la cifra de lo que falta es lo primero de la tarjeta del Customer, y la vendedora dice el monto correcto sin abrir la cuenta del Customer (sale-detail.md, Métricas).
